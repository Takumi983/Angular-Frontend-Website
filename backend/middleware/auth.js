const User = require("../models/User");
const SID = "00000001";

// Authentication: Allow only logged-in users
async function requireAuth(req, res, next) {
  try {
    const qUserId =
      req.header("x-user-id") || req.query?.userId || req.body?.userId;

    if (!qUserId) {
      return res.status(401).json({ message: "Unauthorized: userId required" });
    }

    // Check login state in DB
    const u = await User.findOne({ userId: qUserId, isLoggedIn: true }).lean();
    if (!u) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Expose user to downstream handlers
    req.currentUser = u;
    res.locals.currentUser = u; // kept for compatibility; safe to remove if unused
    return next();
  } catch (e) {
    return res.status(500).json({ message: "Auth error" });
  }
}

// Permissions: Allow access only to users with the specified roles
function allowRoles(roles = []) {
  return (req, res, next) => {
    const u = req.currentUser || res.locals.currentUser;
    if (!u) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!roles.includes(u.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    return next();
  };
}

module.exports = { requireAuth, allowRoles };
