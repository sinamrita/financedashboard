const express = require("express");
const bcrypt = require("bcryptjs");
const { getDb } = require("../db");
const { validate, z } = require("../middlewares/validation");
const { HttpError } = require("../utils/httpError");
const { ROLES } = require("../constants/roles");

const router = express.Router();

const roleEnum = z.enum([ROLES.VIEWER, ROLES.ANALYST, ROLES.ADMIN]);

const createUserSchema = z.object({
  body: z.object({
    username: z.string().trim().min(3).max(30),
    fullName: z.string().trim().min(2).max(80),
    password: z.string().min(6).max(128),
    role: roleEnum,
    isActive: z.boolean().optional().default(true),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const listUsersSchema = z.object({
  query: z.object({
    role: roleEnum.optional(),
    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === "true")),
  }),
  params: z.object({}).optional(),
  body: z.object({}).optional(),
});

const updateUserSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z.object({
    fullName: z.string().trim().min(2).max(80).optional(),
    role: roleEnum.optional(),
    isActive: z.boolean().optional(),
  }),
  query: z.object({}).optional(),
});

router.get("/", validate(listUsersSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { role, isActive } = req.validated.query;

    const where = [];
    const params = [];

    if (role) {
      where.push("role = ?");
      params.push(role);
    }
    if (typeof isActive === "boolean") {
      where.push("is_active = ?");
      params.push(isActive ? 1 : 0);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const users = await db.all(
      `
      SELECT id, username, full_name, role, is_active, created_at, updated_at
      FROM users
      ${whereSql}
      ORDER BY id DESC
    `,
      params
    );

    return res.json({ data: users });
  } catch (error) {
    return next(error);
  }
});

router.post("/", validate(createUserSchema), async (req, res, next) => {
  try {
    const { username, fullName, password, role, isActive } = req.validated.body;
    const db = getDb();

    const existing = await db.get("SELECT id FROM users WHERE username = ?", [username]);
    if (existing) {
      throw new HttpError(409, "Username already exists");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const inserted = await db.run(
      `
      INSERT INTO users (username, full_name, password_hash, role, is_active)
      VALUES (?, ?, ?, ?, ?)
    `,
      [username, fullName, passwordHash, role, isActive ? 1 : 0]
    );

    const user = await db.get(
      `
      SELECT id, username, full_name, role, is_active, created_at, updated_at
      FROM users
      WHERE id = ?
    `,
      [inserted.lastID]
    );

    return res.status(201).json(user);
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", validate(updateUserSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { id } = req.validated.params;
    const { fullName, role, isActive } = req.validated.body;

    const user = await db.get("SELECT id FROM users WHERE id = ?", [id]);
    if (!user) {
      throw new HttpError(404, "User not found");
    }

    const updates = [];
    const params = [];

    if (fullName !== undefined) {
      updates.push("full_name = ?");
      params.push(fullName);
    }
    if (role !== undefined) {
      updates.push("role = ?");
      params.push(role);
    }
    if (isActive !== undefined) {
      updates.push("is_active = ?");
      params.push(isActive ? 1 : 0);
    }

    if (updates.length === 0) {
      throw new HttpError(400, "No fields provided for update");
    }

    updates.push("updated_at = CURRENT_TIMESTAMP");
    params.push(id);

    await db.run(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);

    const updated = await db.get(
      `
      SELECT id, username, full_name, role, is_active, created_at, updated_at
      FROM users
      WHERE id = ?
    `,
      [id]
    );

    return res.json(updated);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
