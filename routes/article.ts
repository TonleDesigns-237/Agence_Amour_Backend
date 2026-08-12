import express, { Response, Router } from "express";
import multer from "multer";
import Article from "../models/Article";
import { authenticateJWT, AuthenticatedRequest } from "../middleware/auth";

const articlesRouter: Router = express.Router();

// Configure local disk storage for uploaded thumbnails
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, "uploads/"),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

// Set allowed image/video MIME types and size boundaries (10MB limit)
const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    // Added support for video/webm explicitly
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
    ];
    cb(null, allowed.includes(file.mimetype));
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

// All backend administrative article routes require token authentication
articlesRouter.use(authenticateJWT);

// 1. GET ALL: List all articles (newest first) - Served by the new Index!
articlesRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const articles = await Article.find()
        .sort({ createdAt: -1 })
        .populate("author", "username");
      res.json(articles);
    } catch (err: unknown) {
      console.error("Error fetching articles:", err);
      res.status(500).json({ error: "Failed to retrieve articles." });
    }
  },
);

// 2. GET BY ID: Fetch a single article's full fields
articlesRouter.get(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const article = await Article.findById(req.params.id).populate(
        "author",
        "username",
      );
      if (!article) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      res.json(article);
    } catch (err: unknown) {
      console.error("Error fetching article:", err);
      res.status(500).json({ error: "Failed to retrieve the article." });
    }
  },
);

// 3. POST: Create a new article with support for scheduling and media!
articlesRouter.post(
  "/",
  upload.single("thumbnail"),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const {
        title,
        body,
        summary,
        metaTitle,
        metaDescription,
        status,
        category,
        tags,
        scheduledAt, // <--- NEW: Receive the schedule time
        media, // <--- NEW: Receive media array (for video/webm uploads handled elsewhere)
      } = req.body;

      if (!title || !body) {
        res.status(400).json({ error: "Title and body are required." });
        return;
      }

      const article = new Article({
        title,
        body,
        summary: summary || body.substring(0, 150),
        metaTitle: metaTitle || "",
        metaDescription: metaDescription || "",
        status: status || "draft",
        category: category || "Uncategorized",
        tags: tags || [],
        scheduledAt: scheduledAt || null, // <--- Save the schedule
        media: media || [], // <--- Save existing media
        thumbnail: req.file ? `/uploads/${req.file.filename}` : "",
        author: req.user?.id,
      });

      const saved = await article.save();
      res.status(201).json(saved);
    } catch (err: unknown) {
      console.error("Error creating article:", err);
      res.status(400).json({
        error: "Failed to create article.",
        details: err instanceof Error ? err.message : String(err),
      });
    }
  },
);

// 4. PUT: Update an existing article
articlesRouter.put(
  "/:id",
  upload.single("thumbnail"),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const {
        title,
        body,
        summary,
        metaTitle,
        metaDescription,
        status,
        category,
        tags,
        scheduledAt,
        media,
      } = req.body;

      const updateData: Record<string, any> = {
        title,
        body,
        summary,
        metaTitle,
        metaDescription,
        status,
        category,
        tags,
        scheduledAt: scheduledAt || null,
        media: media || [],
      };

      if (req.file) {
        updateData.thumbnail = `/uploads/${req.file.filename}`;
      }

      const updated = await Article.findByIdAndUpdate(
        req.params.id,
        updateData,
        { new: true },
      );
      if (!updated) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      res.json(updated);
    } catch (err: unknown) {
      console.error("Error updating article:", err);
      res.status(500).json({ error: "Failed to update article." });
    }
  },
);

// 5. DELETE: Remove an article completely
articlesRouter.delete(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deleted = await Article.findByIdAndDelete(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      res.json({ message: "Article successfully deleted." });
    } catch (err: unknown) {
      console.error("Error deleting article:", err);
      res.status(500).json({ error: "Failed to delete article." });
    }
  },
);

export default articlesRouter;
