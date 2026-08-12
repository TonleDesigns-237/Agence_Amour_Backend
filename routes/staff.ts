import express, { Response, Router } from "express";
import User from "../models/User";
import {
  authenticateJWT,
  requireClearance,
  AuthenticatedRequest,
} from "../middleware/auth";

const staffRouter: Router = express.Router();

// All staff routes require Level 1 clearance
staffRouter.use(authenticateJWT);
staffRouter.use(requireClearance(1));

// List all staff members
staffRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    const staff = await User.find().select("-password");
    res.json(staff);
  },
);

// Create a new staff member
staffRouter.post(
  "/",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { username, email, password, clearanceLevel, permissions } = req.body;

    if (!username || !email || !password) {
      res
        .status(400)
        .json({ error: "Username, email, and password are required." });
      return;
    }

    const newUser = new User({
      username,
      email,
      password,
      clearanceLevel,
      permissions,
    });
    const saved = await newUser.save();

    // 🟢 FIX: Turn it into a plain object and destructure 'password' out of it.
    // TypeScript is perfectly happy with this syntax and automatically types the rest.
    const result = saved.toObject();
    const { password: _removedPassword, ...safeResult } = result;

    res.status(201).json(safeResult as any);
  },
);

// Update a staff member (no password change here)
staffRouter.put(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { username, email, clearanceLevel, permissions } = req.body;

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { username, email, clearanceLevel, permissions },
      { new: true, select: "-password" },
    );

    if (!updated) {
      res.status(404).json({ error: "Staff member not found." });
      return;
    }
    res.json(updated);
  },
);

// Delete a staff member (protected accounts cannot be deleted)
staffRouter.delete(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ error: "Staff member not found." });
      return;
    }

    if (user.isProtected) {
      res
        .status(403)
        .json({ error: "This account is protected and cannot be deleted." });
      return;
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "Staff member deleted." });
  },
);

export default staffRouter;
