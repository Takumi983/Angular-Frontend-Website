const Inventory = require("../models/Inventory");

// ---- helpers ----
function toNumber(n) {
  if (n === undefined || n === null || n === "") return undefined;
  const v = Number(n);
  return Number.isNaN(v) ? undefined : v;
}
function toDate(d) {
  if (!d || !String(d).trim()) return undefined;
  const v = new Date(d);
  return isNaN(v.getTime()) ? undefined : v;
}
function extractErrors(err) {
  if (err && err.code === 11000) {
    const key = Object.keys(err.keyValue || {})[0] || "field";
    if (key === "inventoryId") return ["Inventory ID must be unique"];
    return [`${key} must be unique`];
  }
  if (err && err.errors) return Object.values(err.errors).map((e) => e.message);
  return ["Failed to save inventory item. Please try again."];
}

module.exports = {
  // Create (POST)
  create: async function (req, res) {
    const current = req.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    try {
      const {
        ingredientName,
        quantity,
        unit,
        category,
        purchaseDate,
        expirationDate,
        location,
        cost,
        lowStockThreshold
      } = req.body;

      const doc = {
        userId: current.userId,
        ingredientName: (ingredientName || "").trim(),
        quantity: toNumber(quantity),
        unit: (unit || "").trim(),
        category: (category || "").trim(),
        purchaseDate: toDate(purchaseDate),
        expirationDate: toDate(expirationDate),
        location: (location || "").trim(),
        cost: toNumber(cost),
        lowStockThreshold: toNumber(lowStockThreshold) ?? 0
      };

      const created = await Inventory.create(doc);
      return res.status(201).json(created);
    } catch (err) {
      return res.status(400).json({ errors: extractErrors(err) });
    }
  },

  // ----- View list all (GET) -----
  listAll: async function (req, res) {
    const current = req.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const items = await Inventory.find({}).sort({ createdAt: -1 }).lean();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soon = new Date(today);
    soon.setDate(today.getDate() + 7);

    const [expiredCount, expiringSoonCount, lowStockCount, totalValueAgg] =
      await Promise.all([
        Inventory.countDocuments({ expirationDate: { $lt: today } }),
        Inventory.countDocuments({
          expirationDate: { $gte: today, $lt: soon }
        }),
        Inventory.countDocuments({
          $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
        }),
        Inventory.aggregate([
          { $match: {} },
          {
            $group: {
              _id: null,
              total: { $sum: { $multiply: ["$quantity", "$cost"] } }
            }
          }
        ])
      ]);

    const totalValue = (totalValueAgg[0] && totalValueAgg[0].total) || 0;

    return res.json({
      items,
      stats: { expiredCount, expiringSoonCount, lowStockCount, totalValue }
    });
  },

  // View one (GET)
  viewOne: async function (req, res) {
    const current = req.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const item = await Inventory.findOne({
      inventoryId: req.params.inventoryId
    }).lean();
    if (!item) return res.status(404).json({ message: "Inventory not found" });
    return res.json(item);
  },

  // Delete (POST)
  deleteOne: async function (req, res) {
    const current = req.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const deleted = await Inventory.findOneAndDelete({
      inventoryId: req.params.inventoryId
    }).exec();

    if (!deleted)
      return res.status(404).json({ message: "Inventory not found" });
    return res.json({
      message: "Deleted",
      inventoryId: req.params.inventoryId
    });
  },

  // ----- Update (POST) -----
  update: async function (req, res) {
    const current = req.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    try {
      const updateDoc = {
        ingredientName: (req.body.ingredientName || "").trim(),
        category: (req.body.category || "").trim(),
        location: (req.body.location || "").trim(),
        unit: (req.body.unit || "").trim(),
        quantity: toNumber(req.body.quantity),
        cost: toNumber(req.body.cost),
        purchaseDate: toDate(req.body.purchaseDate),
        expirationDate: toDate(req.body.expirationDate),
        createdDate: toDate(req.body.createdDate)
      };

      const updated = await Inventory.findOneAndUpdate(
        { inventoryId: req.params.inventoryId },
        { $set: updateDoc },
        { runValidators: true, new: true, context: "query" }
      ).exec();

      if (!updated)
        return res.status(404).json({ message: "Inventory not found" });
      return res.json(updated);
    } catch (err) {
      return res.status(400).json({ errors: extractErrors(err) });
    }
  }
};
