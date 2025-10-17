const mongoose = require("mongoose");
const User = require("./User"); // for existence check of userId

// ---- Counter schema for recipeId auto-increment ----
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});
const Counter = mongoose.model("RecipeCounter", counterSchema);

// ---- Helper validators ----

// Ingredients: allow either strings (min 3 chars) or { name, quantity }
// Array length must be 1..20
function ingredientsValidator(arr) {
  if (!Array.isArray(arr)) return false;
  if (arr.length < 1 || arr.length > 20) return false;

  return arr.every((item) => {
    // String form
    if (typeof item === "string") {
      return item.trim().length >= 3;
    }
    // Object form { name, quantity }
    if (item && typeof item === "object") {
      const { name, quantity } = item;
      const okName = typeof name === "string" && name.trim().length >= 3;
      // quantity is intentionally flexible (string like "100g", "2 eggs", etc.)
      const okQty = typeof quantity === "string" && quantity.trim().length > 0;
      return okName && okQty;
    }
    return false;
  });
}

// Instructions: array of strings, length 1..15, each step >= 10 chars
function instructionsValidator(arr) {
  if (!Array.isArray(arr)) return false;
  if (arr.length < 1 || arr.length > 15) return false;
  return arr.every((s) => typeof s === "string" && s.trim().length >= 10);
}

// Validate createdDate: must not be in the future; if provided as string, must be YYYY-MM-DD
function createdDateValidator(value) {
  if (!value) return false;
  const d = typeof value === "string" ? new Date(value) : value;
  if (typeof value === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  return d instanceof Date && !Number.isNaN(d.valueOf()) && d <= new Date();
}

// ---- Recipe schema ----
const recipeSchema = new mongoose.Schema(
  {
    // Auto-generated recipe ID in format R-00001
    recipeId: {
      type: String,
      required: [true, "Recipe ID is required"],
      unique: true,
      trim: true,
      match: [/^R-\d{5}$/, "Recipe ID must follow the format R-00001"]
    },

    // Foreign key (string) that refers to User.userId; must exist and match U-00001 style
    userId: {
      type: String,
      required: [true, "User ID is required"],
      trim: true,
      match: [/^U-\d{5}$/, "User ID must follow the format U-00001"],
      validate: {
        // Ensure a corresponding user exists
        validator: async function (v) {
          const exists = await User.exists({ userId: v });
          return !!exists;
        },
        message: "User ID does not exist"
      }
    },

    // Title must be unique per user (compound unique index below)
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [100, "Title cannot exceed 100 characters"]
    },

    // Chef name: letters + spaces/hyphens/apostrophes only, 2..50 chars
    chef: {
      type: String,
      required: [true, "Chef is required"],
      trim: true,
      minlength: [2, "Chef must be at least 2 characters"],
      maxlength: [50, "Chef cannot exceed 50 characters"],
      match: [
        /^[A-Za-z\s'-]+$/,
        "Chef can only contain letters, spaces, hyphens, and apostrophes"
      ]
    },

    // Ingredients: array of strings OR array of { name, quantity }
    ingredients: {
      type: [mongoose.Schema.Types.Mixed],
      required: [true, "Ingredients are required"],
      validate: {
        validator: ingredientsValidator,
        message:
          "Ingredients must be 1–20 items; each item must be a string (min 3 chars) or an object {name (min 3), quantity}"
      }
    },

    // Instructions: array of strings, each step >= 10 chars, 1..15 steps
    instructions: {
      type: [String],
      required: [true, "Instructions are required"],
      validate: {
        validator: instructionsValidator,
        message:
          "Instructions must be 1–15 steps and each step must be at least 10 characters"
      }
    },

    // Meal type enum
    mealType: {
      type: String,
      required: [true, "Meal type is required"],
      enum: ["Breakfast", "Lunch", "Dinner", "Snack"]
    },

    // Cuisine type enum
    cuisineType: {
      type: String,
      required: [true, "Cuisine type is required"],
      enum: [
        "Italian",
        "Asian",
        "Mexican",
        "American",
        "French",
        "Indian",
        "Mediterranean",
        "Other"
      ]
    },

    // Preparation time in minutes: positive integer 1..480
    prepTime: {
      type: Number,
      required: [true, "Prep time is required"],
      min: [1, "Prep time must be at least 1 minute"],
      max: [480, "Prep time cannot exceed 480 minutes"],
      validate: {
        validator: Number.isInteger,
        message: "Prep time must be an integer number of minutes"
      }
    },

    // Difficulty enum
    difficulty: {
      type: String,
      required: [true, "Difficulty is required"],
      enum: ["Easy", "Medium", "Hard"]
    },

    // Servings: positive integer 1..20
    servings: {
      type: Number,
      required: [true, "Servings is required"],
      min: [1, "Servings must be at least 1"],
      max: [20, "Servings cannot exceed 20"],
      validate: {
        validator: Number.isInteger,
        message: "Servings must be an integer"
      }
    },

    // Created date: valid date (YYYY-MM-DD allowed) and not in the future
    createdDate: {
      type: Date,
      required: [true, "Created date is required"],
      default: Date.now,
      validate: {
        validator: createdDateValidator,
        message:
          "Created date must be a valid date (YYYY-MM-DD) and not in the future"
      }
    }
  },
  {
    timestamps: true
  }
);

// ---- Indexes ----
// Title must be unique per user
recipeSchema.index({ userId: 1, title: 1 }, { unique: true });
recipeSchema.index({ userId: 1, createdAt: -1 });
recipeSchema.index({ userId: 1, cuisineType: 1 });

// ---- Auto-generate recipeId before validation (R-00001 style) ----
recipeSchema.pre("validate", async function (next) {
  try {
    if (this.isNew && !this.recipeId) {
      const c = await Counter.findByIdAndUpdate(
        "recipeId",
        { $inc: { seq: 1 } },
        { upsert: true, new: true }
      );
      this.recipeId = `R-${String(c.seq).padStart(5, "0")}`;
    }
    next();
  } catch (err) {
    next(err);
  }
});

const Recipe = mongoose.model("Recipe", recipeSchema);
module.exports = Recipe;
