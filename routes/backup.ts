import express, { Response, Router } from "express";
import Article from "../models/Article";
import Contact from "../models/Contact";
import { authenticateJWT, AuthenticatedRequest } from "../middleware/auth";

const backupRouter: Router = express.Router();

// Require active authentication to trigger backups
backupRouter.use(authenticateJWT);

// 1. GET /api/backup/export - Compiles all database models into a single JSON download
backupRouter.get(
  "/export",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const articles = await Article.find().sort({ createdAt: -1 });
      const contacts = await Contact.find().sort({ createdAt: -1 });

      const backupPayload = {
        exportedAt: new Date().toISOString(),
        articles,
        contacts,
      };

      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=agence-amour-backup-${Date.now()}.json`,
      );
      res.status(200).send(JSON.stringify(backupPayload, null, 2));
    } catch (err: unknown) {
      console.error("Database backup compilation failed:", err);
      res.status(500).json({ error: "Failed to compile database backup." });
    }
  },
);

// 2. POST /api/backup/import - Receives a backup payload and appends records directly into MongoDB
backupRouter.post(
  "/import",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { articles, contacts } = req.body;

      if (!Array.isArray(articles) && !Array.isArray(contacts)) {
        res
          .status(400)
          .json({ error: "Invalid backup format. Missing collections." });
        return;
      }

      let articlesAppended = 0;
      let contactsAppended = 0;

      // Append Articles (Preventing duplicate unique slug collisions)
      if (Array.isArray(articles)) {
        for (const art of articles) {
          const exists = await Article.findOne({ slug: art.slug });
          if (!exists) {
            // Strip original _id to let MongoDB generate fresh object identifiers
            const { _id, ...cleanArticle } = art;
            await Article.create(cleanArticle);
            articlesAppended++;
          }
        }
      }

      // Append Contact Messages / Rendez-vous
      if (Array.isArray(contacts)) {
        for (const con of contacts) {
          // Strip original _id to append cleanly as a fresh record
          const { _id, ...cleanContact } = con;
          await Contact.create(cleanContact);
          contactsAppended++;
        }
      }

      res.status(200).json({
        message: "Data successfully restored and appended!",
        articlesImported: articlesAppended,
        contactsImported: contactsAppended,
      });
    } catch (err: unknown) {
      console.error("Backup import error:", err);
      res.status(500).json({
        error: "Failed to import and restore backup data.",
        details: err instanceof Error ? err.message : String(err),
      });
    }
  },
);

export default backupRouter;
