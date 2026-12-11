import express, { Response, Router } from "express";
import User from "../models/User";
import { env } from "../config/env";
import { authenticateJWT, AuthenticatedRequest } from "../middleware/auth";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../security/tokens";

const authRouter: Router = express.Router();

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

    const userId = user._id.toString();
    const accessToken = signAccessToken({
      id: userId,
      clearanceLevel: user.clearanceLevel,
      permissions: user.permissions || [],
    });
    const refreshToken = signRefreshToken(userId);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: env.isProduction,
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

authRouter.post(
  "/refresh",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      res.status(401).json({ error: "Refresh token required." });
      return;
    }

    try {
      const decoded = verifyRefreshToken(refreshToken);
      const user = await User.findById(decoded.id);
      if (!user) {
        res.status(401).json({ error: "User not found." });
        return;
      }

      const accessToken = signAccessToken({
        id: user._id.toString(),
        clearanceLevel: user.clearanceLevel,
        permissions: user.permissions || [],
      });

      res.json({ accessToken });
    } catch {
      res.status(401).json({ error: "Invalid or expired refresh token." });
    }
  },
);

authRouter.post(
  "/logout",
  (_req: AuthenticatedRequest, res: Response): void => {
    res.clearCookie("refreshToken", { path: "/" });
    res.json({ message: "Logged out successfully." });
  },
);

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