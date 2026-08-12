import express, { Response, Router } from "express";
import Registration from "../models/Registration";
import {
  authenticateJWT,
  requireClearance,
  AuthenticatedRequest,
} from "../middleware/auth";
import { sendRegistrationNotification } from "../services/mailer"; // Direct import

const registrationsRouter: Router = express.Router();

// All routes require Level 2 or 1 clearance
registrationsRouter.use(authenticateJWT);
registrationsRouter.use(requireClearance(2));

// ==========================================
// 1. GET ALL: List all registrations (newest first)
// ==========================================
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

// ==========================================
// 2. GET BY ID: Fetch a single registration
// ==========================================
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

// ==========================================
// 3. PUT (UPDATE): Update a registration & Send email (Not Blocking)
// ==========================================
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

      // =============================================
      // FIRE-AND-FORGET EMAIL (Non-blocking)
      // We do NOT 'await' this function. The backend
      // sends the 200 OK response instantly to the user.
      // =============================================
      try {
        sendRegistrationNotification(updated.name, updated.email, updated.phone)
          .then(() => console.log(`📨 Email sent for ${updated.name}`))
          .catch((err) =>
            console.error(`❌ Failed to send email for ${updated.name}:`, err),
          );
      } catch (err) {
        // Catch synchronous errors only
        console.error("Failed to initiate email sending", err);
      }
      // =============================================

      res.json(updated);
    } catch (err: unknown) {
      console.error("Error updating registration:", err);
      res.status(500).json({ error: "Failed to update registration." });
    }
  },
);

// ==========================================
// 4. DELETE: Remove a registration completely
// ==========================================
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
