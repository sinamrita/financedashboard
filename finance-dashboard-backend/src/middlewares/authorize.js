const { ROLE_PERMISSIONS } = require("../constants/roles");
const { HttpError } = require("../utils/httpError");

function authorize(requiredPermissions = []) {
  return (req, res, next) => {
    const role = req.user?.role;
    const grantedPermissions = ROLE_PERMISSIONS[role] || [];
    const missing = requiredPermissions.filter((perm) => !grantedPermissions.includes(perm));

    if (missing.length > 0) {
      return next(new HttpError(403, "Forbidden"));
    }

    return next();
  };
}

module.exports = { authorize };
