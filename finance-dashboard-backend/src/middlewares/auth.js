const jwt = require("jsonwebtoken");
const { getDb } = require("../db");
const { HttpError } = require("../utils/httpError");

function getTokenFromHeader(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.slice(7).trim();
}

async function authenticate(req, res, next) {
  try {
    const token = getTokenFromHeader(req);
    if (!token) {
      throw new HttpError(401, "Missing Bearer token");
    }

    const secret = process.env.JWT_SECRET || "dev-secret-change-me";
    const decoded = jwt.verify(token, secret);
    const db = getDb();
    const user = await db.get(
      "SELECT id, username, full_name, role, is_active, created_at, updated_at FROM users WHERE id = ?",
      [decoded.sub]
    );

    if (!user || !user.is_active) {
      throw new HttpError(401, "Invalid token or inactive user");
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return next(new HttpError(401, "Invalid or expired token"));
    }
    return next(error);
  }
}

module.exports = { authenticate };
