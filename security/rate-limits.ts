import { rateLimit } from "express-rate-limit";

// Build consistent policies with standard headers and IPv6 subnet grouping.
function createLimiter(
  windowMs: number,
  limit: number,
  identifier: string,
  postOnly = false,
) {
  return rateLimit({
    windowMs,
    limit,
    identifier,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ipv6Subnet: 56,
    skip: (req) => postOnly && req.method !== "POST",
    message: { error: "Too many requests. Try again later." },
  });
}

// Bound total API traffic before applying tighter limits to high-risk writes.
export const apiLimiter = createLimiter(60_000, 60, "api");
export const authLimiter = createLimiter(600_000, 10, "auth", true);
export const publicSubmissionLimiter = createLimiter(
  3_600_000,
  5,
  "public-submission",
  true,
);