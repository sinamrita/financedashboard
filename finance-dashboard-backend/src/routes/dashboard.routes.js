const express = require("express");
const { getDb } = require("../db");
const { validate, z } = require("../middlewares/validation");

const router = express.Router();

const summarySchema = z.object({
  query: z.object({
    dateFrom: z.string().date().optional(),
    dateTo: z.string().date().optional(),
    trend: z.enum(["weekly", "monthly"]).optional().default("monthly"),
  }),
  params: z.object({}).optional(),
  body: z.object({}).optional(),
});

function buildDateFilter(dateFrom, dateTo) {
  const where = ["deleted_at IS NULL"];
  const params = [];

  if (dateFrom) {
    where.push("record_date >= ?");
    params.push(dateFrom);
  }

  if (dateTo) {
    where.push("record_date <= ?");
    params.push(dateTo);
  }

  return { whereSql: `WHERE ${where.join(" AND ")}`, params };
}

router.get("/summary", validate(summarySchema), async (req, res, next) => {
  try {
    const db = getDb();
    const { dateFrom, dateTo, trend } = req.validated.query;
    const { whereSql, params } = buildDateFilter(dateFrom, dateTo);

    const totals = await db.get(
      `
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) AS totalIncome,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS totalExpense
      FROM financial_records
      ${whereSql}
    `,
      params
    );

    const byCategory = await db.all(
      `
      SELECT
        category,
        COALESCE(SUM(amount), 0) AS total,
        type
      FROM financial_records
      ${whereSql}
      GROUP BY category, type
      ORDER BY total DESC
    `,
      params
    );

    const recentActivity = await db.all(
      `
      SELECT id, amount, type, category, record_date, notes, created_at
      FROM financial_records
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 10
    `
    );

    const trendExpr =
      trend === "weekly"
        ? "strftime('%Y-W%W', record_date)"
        : "strftime('%Y-%m', record_date)";

    const trendData = await db.all(
      `
      SELECT
        ${trendExpr} AS period,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
      FROM financial_records
      ${whereSql}
      GROUP BY period
      ORDER BY period ASC
    `,
      params
    );

    return res.json({
      totals: {
        income: totals.totalIncome,
        expense: totals.totalExpense,
        netBalance: totals.totalIncome - totals.totalExpense,
      },
      byCategory,
      recentActivity,
      trend: trendData.map((entry) => ({
        ...entry,
        net: entry.income - entry.expense,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
