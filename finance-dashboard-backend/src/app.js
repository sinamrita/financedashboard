const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");

const authRoutes = require("./routes/auth.routes");
const usersRoutes = require("./routes/users.routes");
const recordsRoutes = require("./routes/records.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const { authenticate } = require("./middlewares/auth");
const { authorize } = require("./middlewares/authorize");
const { PERMISSIONS } = require("./constants/roles");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/auth", authRoutes);

app.use(authenticate);

app.use(
  "/users",
  authorize([PERMISSIONS.MANAGE_USERS]),
  usersRoutes
);

app.use(
  "/records",
  (req, res, next) => {
    if (req.method === "GET") {
      return authorize([PERMISSIONS.READ_RECORDS])(req, res, next);
    }
    if (req.method === "DELETE") {
      return authorize([PERMISSIONS.DELETE_RECORDS])(req, res, next);
    }
    return authorize([PERMISSIONS.WRITE_RECORDS])(req, res, next);
  },
  recordsRoutes
);

app.use(
  "/dashboard",
  authorize([PERMISSIONS.READ_SUMMARY]),
  dashboardRoutes
);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = { app };
