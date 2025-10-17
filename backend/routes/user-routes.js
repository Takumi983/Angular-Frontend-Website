const express = require("express");
const userController = require("../controllers/user-controller");

const router = express.Router();

// --- Register Routes ---

// Handle registration submission
router.post(`/register`, userController.register);

// --- Login Routes ---
router.post(`/login`, userController.login);

// --- Logout Route ---
router.post(`/logout`, userController.logout);

module.exports = router;
