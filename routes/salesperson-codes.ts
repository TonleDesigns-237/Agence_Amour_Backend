import express, { Response, Router } from "express";
import SalespersonCode from "../models/SalespersonCode";
import Registration from "../models/Registration";
import { nextSalespersonCode } from "../services/codes";
import { AuthenticatedRequest } from "../middleware/auth";

const salespersonCodesRouter: Router = express.Router();

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

salespersonCodesRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    const codes = await SalespersonCode.find().sort({ createdAt: -1 });
    res.json(codes);
  },
);

salespersonCodesRouter.post(
  "/",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const salespersonName = String(req.body.salespersonName ?? "").trim();
    if (!salespersonName || salespersonName.length > 120) {
      res.status(400).json({
        error: "Salesperson name is required and must not exceed 120 characters.",
      });
      return;
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const created = await SalespersonCode.create({
          code: await nextSalespersonCode(),
          salespersonName,
          active: true,
        });
        res.status(201).json(created);
        return;
      } catch (error) {
        if (!isDuplicateKey(error)) {
          console.error("Salesperson code creation failed:", error);
          res.status(500).json({ error: "Failed to create salesperson code." });
          return;
        }
      }
    }

    res.status(503).json({ error: "Could not allocate a unique code. Try again." });
  },
);

salespersonCodesRouter.delete(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const item = await SalespersonCode.findById(req.params.id);
      if (!item) {
        res.status(404).json({ error: "Salesperson code not found." });
        return;
      }
      const customers = await Registration.countDocuments({ salespersonCode: item.code });
      if (customers > 0) {
        item.active = false;
        await item.save();
        res.json({ action: "deactivated", customers, code: item });
        return;
      }
      await item.deleteOne();
      res.json({ action: "deleted", customers: 0, code: item.code });
    } catch (error) {
      if (error instanceof Error && error.name === "CastError") {
        res.status(404).json({ error: "Salesperson code not found." });
        return;
      }
      console.error("Salesperson code deletion failed:", error);
      res.status(500).json({ error: "Failed to delete salesperson code." });
    }
  },
);

export default salespersonCodesRouter;
