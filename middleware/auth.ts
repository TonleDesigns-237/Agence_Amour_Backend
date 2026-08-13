import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// Extend Express Request interface to hold decrypted user metadata safely
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    clearanceLevel: number;
  };
  body: any;
  params: any;
  headers: any;
  cookies: any;
  file?: any;
  files?: any;
}

// Guard 1: Verify the user has a valid login token (JWT)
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
        req.user = decoded as { id: string; clearanceLevel: number };
        next(); // Pass control to the next handler
      },
    );
  } else {
    res
      .status(401)
      .json({ error: "Authentication token required. Staff only." });
  }
};

// Guard 2: Verify user clearance is high enough (Level 1 or 2)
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

    // Clearance logic: 1 is Admin, 2 is Specialized Staff, 3 is Read-Only
    if (req.user.clearanceLevel <= minimumClearanceRequired) {
      next(); // Passed verification!
    } else {
      res.status(403).json({
        error: `Access Denied. This operation requires clearance level ${minimumClearanceRequired} or higher.`,
      });
    }
  };
};
