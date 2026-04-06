const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getDb } = require("../db");
const { validate, z } = require("../middlewares/validation");
const { HttpError } = require("../utils/httpError");

const router = express.Router();

const loginSchema = z.object({
  body: z.object({
    username: z.string().trim().min(1),
    password: z.string().min(6),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { username, password } = req.validated.body;
    const db = getDb();

    const user = await db.get(
      `
      SELECT id, username, full_name, password_hash, role, is_active
      FROM users
      WHERE username = ?
    `,
      [username]
    );

    if (!user || !user.is_active) {
      throw new HttpError(401, "Invalid credentials");
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      throw new HttpError(401, "Invalid credentials");
    }

    const secret = process.env.JWT_SECRET || "dev-secret-change-me";
    const expiresIn = process.env.JWT_EXPIRES_IN || "8h";
    const token = jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn });

    return res.json({
      token,
      expiresIn,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
