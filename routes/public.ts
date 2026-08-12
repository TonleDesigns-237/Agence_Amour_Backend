import express, { Request, Response, Router } from "express";
import path from "path";
import multer from "multer";
import Article from "../models/Article";
import Contact from "../models/Contact";
import Registration from "../models/Registration";
import {
  sendConfirmationEmail,
  sendStaffNotification,
} from "../services/mailer";

const publicRouter: Router = express.Router();

// 1. Configure Multer Disk Storage for pre-registration uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    // Save uploads directly inside your root uploads folder
    cb(null, path.join(__dirname, "..", "uploads"));
  },
  filename: (_req, file, cb) => {
    // Generate a unique name using a timestamp to prevent file name collisions
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

// 2. Initialize the upload middleware instance with a 500MB size limit
const upload = multer({
  storage: storage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

// 3. GET: Return only published articles, newest first
publicRouter.get(
  "/articles",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const articles = await Article.find({ status: "published" })
        .sort({ createdAt: -1 })
        .select("title slug thumbnail metaDescription createdAt")
        .populate("author", "username");
      res.json(articles);
    } catch (err: unknown) {
      console.error("Error fetching public articles:", err);
      res.status(500).json({ error: "Failed to retrieve public articles." });
    }
  },
);

// 4. GET: Return a single published article by its slug
publicRouter.get(
  "/articles/:slug",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const article = await Article.findOne({
        slug: req.params.slug,
        status: "published",
      }).populate("author", "username");
      if (!article) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      res.json(article);
    } catch (err: unknown) {
      console.error("Error fetching article by slug:", err);
      res.status(500).json({ error: "Failed to retrieve article details." });
    }
  },
);

// 5. POST: Handle public contact form submissions
publicRouter.post(
  "/contact",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, phone, title, message } = req.body;
      if (!name || !email || !title || !message) {
        res
          .status(400)
          .json({ error: "Name, email, title, and message are required." });
        return;
      }

      // Save the incoming inquiry to MongoDB
      const contact = await Contact.create({
        name,
        email,
        phone: phone || "",
        title,
        message,
        status: "unread",
      });

      // ===============================
      // SEND THE EMAILS HERE
      // ===============================
      try {
        // 1. Send confirmation to the user
        await sendConfirmationEmail(email, name);

        // 2. Send notification to the staff (contact@love-agency.com)
        await sendStaffNotification(
          `New Contact Form Inquiry from ${name}`,
          `Name: ${name}\nEmail: ${email}\nPhone: ${phone || "N/A"}\nSubject: ${title}\nMessage:\n${message}`,
        );
        console.log(
          "✅ Both confirmation and staff emails dispatched successfully.",
        );
      } catch (err) {
        // Log the error, but don't break the API response. The DB save is what matters most.
        console.error(
          "❌ Failed to send emails, but contact was saved to DB:",
          err,
        );
      }
      // ===============================

      res.status(201).json(contact);
    } catch (err: unknown) {
      console.error("Error submitting contact inquiry:", err);
      res.status(500).json({
        error: "Failed to submit contact message.",
        details: err instanceof Error ? err.message : String(err),
      });
    }
  },
);

// 6. Public pre-registration with file uploads
publicRouter.post(
  "/registrations",
  upload.fields([
    { name: "passportPhoto", maxCount: 1 },
    { name: "bodyPhoto", maxCount: 1 },
    { name: "cv", maxCount: 1 },
  ]),
  async (req: Request, res: Response): Promise<void> => {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };

    // Validate all three files are present
    if (!files || !files.passportPhoto || !files.bodyPhoto || !files.cv) {
      res.status(400).json({ error: "All three documents are required." });
      return;
    }

    // Safe parsing for Height and Weight
    // If they are empty strings, we pass 0, which the Schema will accept
    const parsedChildren = parseInt(req.body.children, 10) || 0;
    const parsedHeight = parseFloat(req.body.height) || 0;
    const parsedWeight = parseFloat(req.body.weight) || 0;

    const registrationPayload = {
      name: req.body.name || "",
      phone: req.body.phone || "",
      dob: req.body.dob || "",
      address: req.body.address || "",
      email: req.body.email || "",
      profession: req.body.profession || "",
      matrimonialSituation: req.body.matrimonialSituation || "",
      children: parsedChildren,
      height: parsedHeight,
      weight: parsedWeight,
      city: req.body.city || "",
      religion: req.body.religion || "",
      personalSummary: req.body.personalSummary || "",
      paymentStatus: req.body.paymentStatus || "postponed",
      passportPhoto: "/uploads/" + files.passportPhoto[0].filename,
      bodyPhoto: "/uploads/" + files.bodyPhoto[0].filename,
      cv: "/uploads/" + files.cv[0].filename,
    };

    try {
      const registration = new Registration(registrationPayload);
      await registration.save();
      res.status(201).json(registration);
    } catch (err: unknown) {
      console.error("Error saving registration to database:", err);
      res.status(500).json({
        error: "Failed to save registration.",
        details: err instanceof Error ? err.message : String(err),
      });
    }
  },
);

export default publicRouter;
