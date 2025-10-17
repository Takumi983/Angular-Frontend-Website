const User = require("../models/User");

// Extract readable messages from Mongoose errors
function extractErrors(err) {
  if (err?.code === 11000) {
    const key = Object.keys(err.keyValue || {})[0] || "field";
    if (key === "email") return ["Email already registered"];
    return [`${key} must be unique`];
  }
  if (err?.errors) return Object.values(err.errors).map((e) => e.message);
  return ["Request failed. Please try again."];
}

module.exports = {
  // Handle registration form submission (POST)
  register: async (req, res) => {
    try {
      const { email, password, fullname, role, phone } = req.body;
      const user = await User.create({
        email,
        password,
        fullname,
        role,
        phone
      });
      // sanitize
      const {
        userId,
        email: em,
        fullname: fn,
        role: r,
        phone: ph
      } = user.toJSON();
      return res.status(201).json({
        ok: true,
        user: { userId, email: em, fullname: fn, role: r, phone: ph }
      });
    } catch (err) {
      return res.status(400).json({ ok: false, errors: extractErrors(err) });
    }
  },

  // ---- Login (POST) ----
  login: async function (req, res) {
    const email = String(req.body.email || "")
      .toLowerCase()
      .trim(); // normalize email
    const password = req.body.password;

    if (!email || !password) {
      return res
        .status(400)
        .json({ ok: false, errors: ["Email and password are required"] });
    }

    try {
      // fetch user with password
      const user = await User.findOne({ email }).select("+password").exec();

      if (!user || user.password !== password) {
        return res
          .status(401)
          .json({ ok: false, errors: ["Invalid credentials"] });
      }

      // mark as logged in
      user.isLoggedIn = true;
      await user.save();

      // return JSON instead of render/redirect
      const { userId, email: em, fullname, role, phone } = user.toJSON();
      return res.json({
        ok: true,
        user: { userId, email: em, fullname, role, phone }
      });
    } catch (e) {
      return res
        .status(500)
        .json({ ok: false, errors: ["Login failed. Please try again."] });
    }
  },

  // ---- Logout (POST) ----
  logout: async (req, res) => {
    try {
      const userId =
        req.body?.userId || req.query?.userId || req.currentUser?.userId;
      if (userId) {
        await User.findOneAndUpdate(
          { userId },
          { $set: { isLoggedIn: false } }
        ).exec();
      }
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ ok: false, errors: ["Logout failed."] });
    }
  }
};
