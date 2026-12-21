import express, { Request, Response, Router } from "express";
import Contact from "../models/Contact";

const contactsRouter: Router = express.Router();

contactsRouter.get(
  "/",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const contacts = await Contact.find().sort({ createdAt: -1 });
      res.json(contacts);
    } catch (err: unknown) {
      console.error("Error fetching contacts:", err);
      res.status(500).json({ error: "Failed to retrieve contact messages." });
    }
  },
);

contactsRouter.put(
  "/:id/read",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const updated = await Contact.findByIdAndUpdate(
        req.params.id,
        { status: "read" },
        { new: true },
      );

      if (!updated) {
        res.status(404).json({ error: "Contact not found." });
        return;
      }
      res.json(updated);
    } catch (err: unknown) {
      console.error("Error updating contact status:", err);
      res
        .status(500)
        .json({ error: "Failed to update contact message status." });
    }
  },
);

export default contactsRouter;