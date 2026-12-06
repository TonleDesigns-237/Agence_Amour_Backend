import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    clearanceLevel: number;
    permissions: string[];
  };
  body: any;
  params: any;
  headers: any;
  cookies: any;
  file?: any;
  files?: any;
}

export const authenticateJWT = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];

    jwt.verify(
      token,
      process.env.JWT_SECRET || "fallback_secret",
      (
        err: jwt.VerifyErrors | null,
        decoded: string | jwt.JwtPayload | undefined,
      ) => {
        if (err) {
          res.status(403).json({ error: "Invalid or expired security token." });
          return;
        }
        req.user = decoded as {
          id: string;
          clearanceLevel: number;
          permissions: string[];
        };
        next();
      },
    );
  } else {
    res
      .status(401)
      .json({ error: "Authentication token required. Staff only." });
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

// ✅ NEW: Gate a route by page permission.
// Level 1 (Admin) bypasses this check entirely.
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

    const perms = req.user.permissions || [];
    if (perms.includes(permissionKey)) {
      next();
    } else {
      res.status(403).json({
        error: `Access Denied. You do not have permission for "${permissionKey}".`,
      });
    }
  };
};
