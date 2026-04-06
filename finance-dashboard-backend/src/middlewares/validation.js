const { z } = require("zod");
const { HttpError } = require("../utils/httpError");

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      return next(new HttpError(400, "Validation error", issues));
    }

    req.validated = result.data;
    return next();
  };
}

module.exports = { validate, z };
