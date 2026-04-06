const express = require("express");
const { getDb } = require("../db");
const { validate, z } = require("../middlewares/validation");
const { HttpError } = require("../utils/httpError");

const router = express.Router();

const recordTypeEnum = z.enum(["income", "expense"]);

const listRecordsSchema = z.object({
  query: z.object({
    type: recordTypeEnum.optional(),
    category: z.string().trim().min(1).optional(),
    dateFrom: z.string().date().optional(),
    dateTo: z.string().date().optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(10),
  }),
  params: z.object({}).optional(),
  body: z.object({}).optional(),
});

const createRecordSchema = z.object({
  body: z.object({
    amount: z.coerce.number().positive(),
    type: recordTypeEnum,
    category: z.string().trim().min(1).max(60),
    date: z.string().date(),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const updateRecordSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      amount: z.coerce.number().positive().optional(),
      type: recordTypeEnum.optional(),
      category: z.string().trim().min(1).max(60).optional(),
      date: z.string().date().optional(),
      notes: z.string().trim().max(300).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, "No fields provided for update"),
  query: z.object({}).optional(),
});

const recordIdSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional(),
  body: z.object({}).optional(),
});

router.get("/", validate(listRecordsSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { type, category, dateFrom, dateTo, search, page, limit } = req.validated.query;

    const where = ["deleted_at IS NULL"];
    const params = [];

    if (type) {
      where.push("type = ?");
      params.push(type);
    }
    if (category) {
      where.push("category = ?");
      params.push(category);
    }
    if (dateFrom) {
      where.push("record_date >= ?");
      params.push(dateFrom);
    }
    if (dateTo) {
      where.push("record_date <= ?");
      params.push(dateTo);
    }
    if (search) {
      where.push("(category LIKE ? OR notes LIKE ?)");
      const query = `%${search}%`;
      params.push(query, query);
    }

    const whereSql = `WHERE ${where.join(" AND ")}`;
    const offset = (page - 1) * limit;

    const totalResult = await db.get(
      `SELECT COUNT(*) AS total FROM financial_records ${whereSql}`,
      params
    );

    const records = await db.all(
      `
      SELECT id, amount, type, category, record_date, notes, created_by, created_at, updated_at
      FROM financial_records
      ${whereSql}
      ORDER BY record_date DESC, id DESC
      LIMIT ? OFFSET ?
    `,
      [...params, limit, offset]
    );

    return res.json({
      data: records,
      pagination: {
        total: totalResult.total,
        page,
        limit,
        pages: Math.ceil(totalResult.total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/", validate(createRecordSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { amount, type, category, date, notes } = req.validated.body;

    const created = await db.run(
      `
      INSERT INTO financial_records (amount, type, category, record_date, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
      [amount, type, category, date, notes || null, req.user.id]
    );

    const record = await db.get(
      `
      SELECT id, amount, type, category, record_date, notes, created_by, created_at, updated_at
      FROM financial_records
      WHERE id = ?
    `,
      [created.lastID]
    );

    return res.status(201).json(record);
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", validate(updateRecordSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { id } = req.validated.params;
    const { amount, type, category, date, notes } = req.validated.body;

    const existing = await db.get(
      "SELECT id FROM financial_records WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    if (!existing) {
      throw new HttpError(404, "Record not found");
    }

    const updates = [];
    const params = [];

    if (amount !== undefined) {
      updates.push("amount = ?");
      params.push(amount);
    }
    if (type !== undefined) {
      updates.push("type = ?");
      params.push(type);
    }
    if (category !== undefined) {
      updates.push("category = ?");
      params.push(category);
    }
    if (date !== undefined) {
      updates.push("record_date = ?");
      params.push(date);
    }
    if (notes !== undefined) {
      updates.push("notes = ?");
      params.push(notes);
    }

    updates.push("updated_at = CURRENT_TIMESTAMP");
    params.push(id);

    await db.run(`UPDATE financial_records SET ${updates.join(", ")} WHERE id = ?`, params);

    const updated = await db.get(
      `
      SELECT id, amount, type, category, record_date, notes, created_by, created_at, updated_at
      FROM financial_records
      WHERE id = ?
    `,
      [id]
    );

    return res.json(updated);
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", validate(recordIdSchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { id } = req.validated.params;

    const existing = await db.get(
      "SELECT id FROM financial_records WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    if (!existing) {
      throw new HttpError(404, "Record not found");
    }

    await db.run(
      "UPDATE financial_records SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [id]
    );

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
