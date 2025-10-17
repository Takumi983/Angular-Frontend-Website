const express = require("express");
const path = require("path");
const fs = require("fs");

const { connectToMongoDB } = require("./db/connection");
const { requireAuth, allowRoles } = require("./middleware/auth");

const User = require("./models/User");
const Recipe = require("./models/Recipe");
const Inventory = require("./models/Inventory");

const userRoutes = require("./routes/user-routes");
const recipeRoutes = require("./routes/recipe-routes");
const inventoryRoutes = require("./routes/inventory-routes");

const app = express();

const PORT = process.env.PORT || 8080;
const SID = "00000001";

// ---------- Global middleware ----------
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ---------- API routes (JSON only) ----------
app.use(`/api/${SID}/users`, userRoutes);
app.use(`/api/${SID}/recipes`, requireAuth, allowRoles(["chef"]), recipeRoutes);
app.use(
  `/api/${SID}/inventory`,
  requireAuth,
  allowRoles(["admin", "chef", "manager"]),
  inventoryRoutes
);

// Metrics endpoints
app.get(`/api/${SID}/metrics`, async (_req, res) => {
  try {
    const [totalUsers, totalRecipes, totalInventoryItems] = await Promise.all([
      User.countDocuments({}),
      Recipe.countDocuments({}),
      Inventory.countDocuments({})
    ]);
    res.json({ totalUsers, totalRecipes, totalInventoryItems });
  } catch {
    res.status(500).json({ message: "Failed to load metrics" });
  }
});

// ---------- API 404 handler (JSON) ----------
// This captures only unmatched API requests, before static/Spa handlers.
app.use(`/api/${SID}`, (req, res) => {
  res.status(404).json({ message: "Not Found", path: req.originalUrl });
});

// ---------- Angular static hosting (production build) ----------
const angularDistRoot = path.join(__dirname, "../frontend/dist");
let angularDistDir = path.join(angularDistRoot, "frontend", "browser");

// Fallbacks for different output structures
if (!fs.existsSync(angularDistDir)) {
  angularDistDir = path.join(angularDistRoot, "frontend");
}
if (!fs.existsSync(path.join(angularDistDir, "index.html"))) {
  console.warn(
    "[WARN] Angular dist not found at:",
    angularDistDir,
    "\nMake sure you ran:  ng build --configuration production"
  );
}

// Serve static assets (JS/CSS/images) from Angular build
app.use(express.static(angularDistDir));

// For any non-API request, return Angular index.html (SPA fallback).
// This must be after the API 404 handler above.
app.get(/^\/(?!api\/).*/, (_req, res) => {
  res.sendFile(path.join(angularDistDir, "index.html"));
});

// ---------- Error handler (JSON for API code paths) ----------
app.use((err, _req, res, _next) => {
  const status = err?.status || 500;
  const message = err?.message || "Server error";
  res.status(status).json({ message });
});

// ---------- Bootstrap server ----------
async function startServer() {
  try {
    await connectToMongoDB();
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
