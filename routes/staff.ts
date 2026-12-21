import express, { Response, Router } from "express";
import User, { IUser, PermissionKey } from "../models/User";
import { AuthenticatedRequest } from "../middleware/auth";
import { ClearanceLevel } from "../security/tokens";

const staffRouter: Router = express.Router();

const VALID_PERMISSIONS: readonly PermissionKey[] = [
  "home",
  "articles",
  "inbox",
  "registrations",
  "appointments",
];

class StaffInputError extends Error {}

function parseClearanceLevel(value: unknown): ClearanceLevel {
  const level = Number(value);
  if (level === 1 || level === 2 || level === 3) {
    return level;
  }
  throw new StaffInputError("Clearance level must be 1, 2, or 3.");
}

function normalizePermissions(
  level: ClearanceLevel,
  raw: unknown,
): PermissionKey[] {
  if (level === 1) return [];

  if (!Array.isArray(raw)) {
    throw new StaffInputError("Permissions must be an array of dashboard tabs.");
  }

  const invalid = raw.some(
    (value) =>
      typeof value !== "string" ||
      !VALID_PERMISSIONS.includes(value as PermissionKey),
  );
  if (invalid) {
    throw new StaffInputError("One or more dashboard tabs are invalid.");
  }

  const permissions = [...new Set(raw as PermissionKey[])];

  if (level === 2 && permissions.length < 2) {
    throw new StaffInputError(
      "Clearance level 2 requires at least two dashboard tabs.",
    );
  }

  if (level === 3 && permissions.length !== 1) {
    throw new StaffInputError(
      "Clearance level 3 requires exactly one dashboard tab.",
    );
  }

  return permissions;
}

function safeUser(user: IUser): Record<string, unknown> {
  const result = user.toObject() as Record<string, unknown>;
  delete result.password;
  return result;
}

function sendWriteError(error: unknown, res: Response): void {
  if (error instanceof StaffInputError) {
    res.status(400).json({ error: error.message });
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    res.status(409).json({ error: "Username or email is already assigned." });
    return;
  }

  console.error("Staff write failed:", error);
  res.status(500).json({ error: "Staff operation failed." });
}

staffRouter.get(
  "/",
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    const staff = await User.find().select("-password");
    res.json(staff);
  },
);

staffRouter.post(
  "/",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { username, email, password, clearanceLevel, permissions } =
        req.body;

      if (!username || !email || !password) {
        throw new StaffInputError(
          "Username, email, and password are required.",
        );
      }

      const level = parseClearanceLevel(clearanceLevel);
      const safePermissions = normalizePermissions(level, permissions);

      const newUser = new User({
        username: String(username).trim(),
        email: String(email).trim().toLowerCase(),
        password,
        clearanceLevel: level,
        permissions: safePermissions,
        isProtected: false,
      });
      const saved = await newUser.save();

      res.status(201).json(safeUser(saved));
    } catch (error) {
      sendWriteError(error, res);
    }
  },
);

staffRouter.put(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const target = await User.findById(req.params.id);
      if (!target) {
        res.status(404).json({ error: "Staff member not found." });
        return;
      }

      if (target.isProtected) {
        res.status(403).json({
          error: "The protected owner cannot be modified through the API.",
        });
        return;
      }

      const { username, email, clearanceLevel, permissions } = req.body;
      const level =
        clearanceLevel === undefined
          ? target.clearanceLevel
          : parseClearanceLevel(clearanceLevel);
      const rawPermissions =
        permissions === undefined ? target.permissions : permissions;

      target.username =
        username === undefined ? target.username : String(username).trim();
      target.email =
        email === undefined
          ? target.email
          : String(email).trim().toLowerCase();
      target.clearanceLevel = level;
      target.permissions = normalizePermissions(level, rawPermissions);

      const saved = await target.save();
      res.json(safeUser(saved));
    } catch (error) {
      sendWriteError(error, res);
    }
  },
);

staffRouter.delete(
  "/:id",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ error: "Staff member not found." });
      return;
    }

    if (user.isProtected) {
      res.status(403).json({
        error: "The protected owner cannot be deleted through the API.",
      });
      return;
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "Staff member deleted." });
  },
);

export default staffRouter;