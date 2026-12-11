import { Request, Response, NextFunction } from "express";
import {
  AccessTokenClaims,
  verifyAccessToken,
} from "../security/tokens";

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenClaims;
}

export const authenticateJWT = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void => {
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

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    res.status(403).json({ error: "Invalid or expired security token." });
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

    if (req.user.permissions.includes(permissionKey)) {
      next();
    } else {
      res.status(403).json({
        error: `Access Denied. You do not have permission for "${permissionKey}".`,
      });
    }
  };
};