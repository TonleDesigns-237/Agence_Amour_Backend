import express, { Response, Router } from "express";
import Contact from "../models/Contact";
import {
  authenticateJWT,
  requireClearance,
  AuthenticatedRequest,
} from "../middleware/auth";

const contactsRouter: Router = express.Router();

// Only Level 2+ staff (Admin and Specialist) can view and manage contact messages
contactsRouter.use(authenticateJWT);
contactsRouter.use(requireClearance(2));

// 1. GET /api/contacts - Retrieve all messages sorted newest first
contactsRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const contacts = await Contact.find().sort({ createdAt: -1 });
      res.json(contacts);
    } catch (err: unknown) {
      console.error("Error fetching contacts:", err);
      res.status(500).json({ error: "Failed to retrieve contact messages." });
    }
  },
);

// 2. PUT /api/contacts/:id/read - Mark a message as read when clicked by staff
contactsRouter.put(
  "/:id/read",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
