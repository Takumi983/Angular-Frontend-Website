const mongoose = require("mongoose");
const User = require("./User"); // to verify that userId exists

// ---- Counter schema for inventoryId auto-increment ----
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});
const Counter = mongoose.model("InventoryCounter", counterSchema);

// ---- Helper validators ----
// YYYY-MM-DD
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Normalize to Date (string/Date -> Date | null)
function toDate(v) {
  if (!v) return null;
  const d = typeof v === "string" ? new Date(v) : v;
  return d instanceof Date && !Number.isNaN(d.valueOf()) ? d : null;
}

// Strip time part for date-only comparisons
function dateOnly(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Common: valid YYYY-MM-DD (if string) and not in the future (date-only)
function pastDateValidator(value) {
  if (!value) return false;
  if (typeof value === "string" && !DATE_RE.test(value)) return false;

  const d = toDate(value);
  if (!d) return false;

  const today = dateOnly(new Date());
  return dateOnly(d) <= today;
}

// purchaseDate: valid & not in future
function purchaseDateValidator(value) {
  return pastDateValidator(value);
}

// createdDate: valid & not in future
function createdDateValidator(value) {
  return pastDateValidator(value);
}

// expirationDate: valid YYYY-MM-DD and after purchaseDate
function expirationDateValidator(value) {
  if (!value) return false;
  if (typeof value === "string" && !DATE_RE.test(value)) return false;

  const exp = toDate(value);
  if (!exp) return false;

  // Try to obtain purchaseDate for both save() and findOneAndUpdate()
  let pd = null;

  // Case A: document middleware (.save) -> 'this' is doc
  if (this && this.purchaseDate) pd = toDate(this.purchaseDate);

  // Case B: query middleware (findOneAndUpdate/UpdateOne) -> 'this' is Query
  if ((!pd || !pd.getTime) && this && typeof this.getUpdate === "function") {
    const u = this.getUpdate() || {};
    const set = u.$set || u.$setOnInsert || u;
    if (set && set.purchaseDate != null) pd = toDate(set.purchaseDate);
  }

  // If purchaseDate cannot be determined here, let required/field-level rules handle it
  if (!pd) return true;

  // Compare as date-only, must be after
  return dateOnly(exp) > dateOnly(pd);
}

// Cost: number, 0.01..999.99, up to 2 decimals
function costValidator(v) {
  return (
    typeof v === "number" &&
    Number.isFinite(v) &&
    v >= 0.01 &&
    v <= 999.99 &&
    Math.round(v * 100) === v * 100 // at most two decimals
  );
}

// ---- Inventory schema ----
const inventorySchema = new mongoose.Schema(
  {
    // Auto-generated inventory ID in format I-00001
    inventoryId: {
      type: String,
      required: [true, "Inventory ID is required"],
      unique: true,
      trim: true,
      match: [/^I-\d{5}$/, "Inventory ID must follow the format I-00001"]
    },

    // Foreign key (string) referring to User.userId; must exist; U-00001 style
    userId: {
      type: String,
      required: [true, "User ID is required"],
      trim: true,
      match: [/^U-\d{5}$/, "User ID must follow the format U-00001"],
      validate: {
        validator: async function (v) {
          const exists = await User.exists({ userId: v });
          return !!exists;
        },
        message: "User ID does not exist"
      }
    },

    // Ingredient name
    ingredientName: {
      type: String,
      required: [true, "Ingredient name is required"],
      trim: true,
      minlength: [2, "Ingredient name must be at least 2 characters"],
      maxlength: [50, "Ingredient name cannot exceed 50 characters"],
      match: [
        /^[A-Za-z\s-]+$/,
        "Ingredient name can only contain letters, spaces, and hyphens"
      ]
    },

    // Quantity
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0.0000001, "Quantity must be greater than 0"],
      max: [9999, "Quantity cannot exceed 9999"]
    },

    // Unit
    unit: {
      type: String,
      required: [true, "Unit is required"],
      enum: [
        "pieces",
        "kg",
        "g",
        "liters",
        "ml",
        "cups",
        "tbsp",
        "tsp",
        "dozen"
      ]
    },

    // Categor
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: [
        "Vegetables",
        "Fruits",
        "Meat",
        "Dairy",
        "Grains",
        "Spices",
        "Beverages",
        "Frozen",
        "Canned",
        "Other"
      ]
    },

    // Purchase date: valid date, not in the future
    purchaseDate: {
      type: Date,
      required: [true, "Purchase date is required"],
      validate: {
        validator: purchaseDateValidator,
        message:
          "Purchase date must be valid (YYYY-MM-DD) and not in the future"
      }
    },

    // Expiration date: valid date, after purchaseDate
    expirationDate: {
      type: Date,
      required: [true, "Expiration date is required"],
      validate: {
        validator: expirationDateValidator,
        message:
          "Expiration date must be valid (YYYY-MM-DD) and after purchase date"
      }
    },

    // Location
    location: {
      type: String,
      required: [true, "Location is required"],
      enum: ["Fridge", "Freezer", "Pantry", "Counter", "Cupboard"]
    },

    // Cost: positive with 2 decimals, 0.01 .. 999.99
    cost: {
      type: Number,
      required: [true, "Cost is required"],
      validate: {
        validator: costValidator,
        message: "Cost must be 0.01-999.99 with max 2 decimals"
      }
    },

    // Low-stock threshold for alerting
    lowStockThreshold: {
      type: Number,
      default: 0,
      min: 0
    },

    // Created date: valid, not in the future
    createdDate: {
      type: Date,
      required: [true, "Created date is required"],
      default: Date.now,
      validate: {
        validator: createdDateValidator,
        message: "Created date must be valid (YYYY-MM-DD) and not in the future"
      }
    }
  },
  {
    collection: "inventory",
    timestamps: true
  }
);

// ----- Indexes -----
inventorySchema.index({ purchaseDate: 1 });
inventorySchema.index({ expirationDate: 1 }, { name: "idx_expirationDate" });
inventorySchema.index({ ingredientName: 1, location: 1 }); // Fixed by A2 feedback

// ----- Auto-generate inventoryId (I-00001 style) -----
inventorySchema.pre("validate", async function (next) {
  try {
    if (this.isNew && !this.inventoryId) {
      const c = await Counter.findByIdAndUpdate(
        "inventoryId",
        { $inc: { seq: 1 } },
        { upsert: true, new: true }
      );
      this.inventoryId = `I-${String(c.seq).padStart(5, "0")}`;
    }
    next();
  } catch (err) {
    next(err);
  }
});

// ----- Utils for date-only comparisons -----
function todayOnly() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

// ----- Virtuals & Methods -----

// Total value = quantity * cost
inventorySchema.virtual("totalValue").get(function () {
  return (this.quantity || 0) * (this.cost || 0);
});

// Is expired? (date-only comparison)
inventorySchema.methods.isExpired = function () {
  if (!this.expirationDate) return false;
  return dateOnly(this.expirationDate) < todayOnly();
};

// Days until expire (negative = already expired)
inventorySchema.methods.daysToExpire = function () {
  if (!this.expirationDate) return null;
  const diffMs = dateOnly(this.expirationDate) - todayOnly();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

// Low stock check
inventorySchema.methods.isLowStock = function () {
  const th = this.lowStockThreshold ?? 0;
  const q = this.quantity ?? 0;
  return q <= th;
};

const Inventory = mongoose.model("Inventory", inventorySchema);
module.exports = Inventory;
