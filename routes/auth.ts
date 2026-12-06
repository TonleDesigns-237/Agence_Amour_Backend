import express, { Response, Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User";
import { authenticateJWT, AuthenticatedRequest } from "../middleware/auth";

const authRouter: Router = express.Router();

// POST /login - verify credentials and issue tokens
authRouter.post(
  "/login",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required." });
      return;
    }

    const user = await User.findOne({ username }).select("+password");
    if (!user) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    // ✅ Include permissions in the token so guards can check them.
    const accessToken = jwt.sign(
      {
        id: user._id,
        clearanceLevel: user.clearanceLevel,
        permissions: user.permissions || [],
      },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "15m" },
    );

    const refreshToken = jwt.sign(
      { id: user._id },
      process.env.JWT_REFRESH_SECRET || "fallback_refresh_secret",
      { expiresIn: "7d" },
    );

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    res.json({
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        clearanceLevel: user.clearanceLevel,
        permissions: user.permissions,
        isProtected: user.isProtected,
      },
    });
  },
);

// POST /refresh - silently renew an expired access token
authRouter.post(
  "/refresh",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      res.status(401).json({ error: "Refresh token required." });
      return;
    }

    try {
      const decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET || "fallback_refresh_secret",
      ) as { id: string };

      const user = await User.findById(decoded.id);
      if (!user) {
        res.status(401).json({ error: "User not found." });
        return;
      }

      // ✅ Refresh tokens must also carry permissions.
      const accessToken = jwt.sign(
        {
          id: user._id,
          clearanceLevel: user.clearanceLevel,
          permissions: user.permissions || [],
        },
        process.env.JWT_SECRET || "fallback_secret",
        { expiresIn: "15m" },
      );

      res.json({ accessToken });
    } catch {
      res.status(401).json({ error: "Invalid or expired refresh token." });
    }
  },
);

// POST /logout - clear the refresh token cookie
authRouter.post(
  "/logout",
  (_req: AuthenticatedRequest, res: Response): void => {
    res.clearCookie("refreshToken", { path: "/" });
    res.json({ message: "Logged out successfully." });
  },
);

// GET /me - return the current authenticated staff member's info
authRouter.get(
  "/me",
  authenticateJWT,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    res.json({
      id: user._id,
      username: user.username,
      email: user.email,
      clearanceLevel: user.clearanceLevel,
      permissions: user.permissions,
      isProtected: user.isProtected,
    });
  },
);

export default authRouter;
