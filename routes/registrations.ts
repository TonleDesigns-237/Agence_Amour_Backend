import express, { Response, Router } from "express";
import Registration from "../models/Registration";
import {
  authenticateJWT,
  requireClearance,
  AuthenticatedRequest,
} from "../middleware/auth";
import { sendRegistrationReviewedEmail } from "../services/mailer";

const registrationsRouter: Router = express.Router();

registrationsRouter.use(authenticateJWT);
registrationsRouter.use(requireClearance(2));

registrationsRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const registrations = await Registration.find().sort({ createdAt: -1 });
      res.json(registrations);
    } catch (err: unknown) {
      console.error("Error fetching registrations:", err);
      res.status(500).json({ error: "Failed to retrieve registrations." });
    }
  },
);

registrationsRouter.get(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const registration = await Registration.findById(req.params.id);
      if (!registration) {
        res.status(404).json({ error: "Registration not found." });
        return;
      }
      res.json(registration);
    } catch (err: unknown) {
      console.error("Error fetching registration:", err);
      res.status(500).json({ error: "Failed to retrieve registration." });
    }
  },
);

registrationsRouter.put(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const updated = await Registration.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true },
      );

      if (!updated) {
        res.status(404).json({ error: "Registration not found." });
        return;
      }

      // Fire-and-forget: notify the CLIENT that their registration
      // has been reviewed. This is a client-facing email, not a staff one.
      try {
        sendRegistrationReviewedEmail(
          updated.email,
          updated.name,
          updated.phone,
        )
          .then(() => console.log(`📨 Email sent for ${updated.name}`))
          .catch((err: unknown) =>
            console.error(`❌ Failed to send email for ${updated.name}:`, err),
          );
      } catch (err) {
        console.error("Failed to initiate email sending", err);
      }

      res.json(updated);
    } catch (err: unknown) {
      console.error("Error updating registration:", err);
      res.status(500).json({ error: "Failed to update registration." });
    }
  },
);

registrationsRouter.delete(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deleted = await Registration.findByIdAndDelete(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: "Registration not found." });
        return;
      }
      res.json({ message: "Registration successfully deleted." });
    } catch (err: unknown) {
      console.error("Error deleting registration:", err);
      res.status(500).json({ error: "Failed to delete registration." });
    }
  },
);

export default registrationsRouter;
