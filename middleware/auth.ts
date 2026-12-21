import { Request, Response, NextFunction } from "express";
import User from "../models/User";
import {
  AccessTokenClaims,
  verifyAccessToken,
} from "../security/tokens";

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenClaims;
}

export const authenticateJWT = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    res
      .status(401)
      .json({ error: "Authentication token required. Staff only." });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res
      .status(401)
      .json({ error: "Authentication token required. Staff only." });
    return;
  }

  let claims: AccessTokenClaims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    res.status(403).json({ error: "Invalid or expired security token." });
    return;
  }

  try {
    const currentUser = await User.findById(claims.id);
    if (!currentUser) {
      res.status(403).json({ error: "Staff credential is no longer active." });
      return;
    }

    req.user = {
      id: currentUser._id.toString(),
      clearanceLevel: currentUser.clearanceLevel,
      permissions: currentUser.permissions || [],
    };
    next();
  } catch (error) {
    next(error);
  }
};

export const requireClearance = (minimumClearanceRequired: number) => {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    if (req.user.clearanceLevel <= minimumClearanceRequired) {
      next();
    } else {
      res.status(403).json({
        error: `Access Denied. This operation requires clearance level ${minimumClearanceRequired} or higher.`,
      });
    }
  };
};

const LEVEL_ONE_ONLY_TABS = new Set(["staff", "backups"]);
const READ_METHODS = new Set(["GET", "HEAD"]);

export const requirePermission = (permissionKey: string) => {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    if (req.user.clearanceLevel === 1) {
      next();
      return;
    }

    if (LEVEL_ONE_ONLY_TABS.has(permissionKey)) {
      res.status(403).json({ error: "This tab requires clearance level 1." });
      return;
    }

    if (!req.user.permissions.includes(permissionKey)) {
      res.status(403).json({
        error: `Access Denied. You do not have permission for "${permissionKey}".`,
      });
      return;
    }

    if (
      req.user.clearanceLevel === 3 &&
      !READ_METHODS.has(req.method.toUpperCase())
    ) {
      res.status(403).json({
        error: "Clearance level 3 has read-only access to its assigned tab.",
      });
      return;
    }

    next();
  };
};