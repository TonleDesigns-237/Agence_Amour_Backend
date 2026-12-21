import express, { NextFunction, Request, Response, Router } from "express";
import path from "node:path";
import Registration from "../models/Registration";
import { sendRegistrationReviewedEmail } from "../services/mailer";

const registrationsRouter: Router = express.Router();

registrationsRouter.get(
  "/",
  async (_req: Request, res: Response): Promise<void> => {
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
  "/:id/payment-proof",
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const registration = await Registration.findById(req.params.id);
    if (!registration?.paymentProof) {
      res.status(404).json({ error: "Payment proof not found." });
      return;
    }
    res.sendFile(
      path.basename(registration.paymentProof),
      { root: path.join(process.cwd(), "uploads"), dotfiles: "deny", cacheControl: false },
      (error) => { if (error) next(error); },
    );
  },
);

registrationsRouter.get(
  "/:id",
  async (req: Request, res: Response): Promise<void> => {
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
  async (req: Request, res: Response): Promise<void> => {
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

      sendRegistrationReviewedEmail(
        updated.email,
        updated.name,
        updated.phone,
      ).catch((err: unknown) =>
        console.error(`Failed to send email for ${updated.name}:`, err),
      );

      res.json(updated);
    } catch (err: unknown) {
      console.error("Error updating registration:", err);
      res.status(500).json({ error: "Failed to update registration." });
    }
  },
);

registrationsRouter.delete(
  "/:id",
  async (req: Request, res: Response): Promise<void> => {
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