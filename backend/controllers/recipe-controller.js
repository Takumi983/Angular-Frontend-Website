const Recipe = require("../models/Recipe");

// helper: normalize string/array inputs
function toStringArray(v) {
  if (Array.isArray(v)) {
    return v
      .flat()
      .map((s) => String(s).trim())
      .filter(Boolean);
  }
  if (typeof v === "string") {
    return v
      .split(/\r?\n|,|;/g)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

// helper: pick readable messages from mongoose errors
function extractErrors(err) {
  if (err && err.code === 11000) {
    const key = Object.keys(err.keyValue || {})[0] || "field";
    if (key === "recipeId") return ["Recipe ID must be unique"];
    if (key === "title" || /userId.*title|title.*userId/i.test(err.message))
      return ["Recipe title must be unique for this user"];
    return [`${key} must be unique`];
  }
  if (err && err.errors) return Object.values(err.errors).map((e) => e.message);
  return ["Failed to save recipe. Please try again."];
}

module.exports = {
  // Create a new recipe (chefs only, tied to the logged-in user)
  create: async (req, res) => {
    const current = req.currentUser || res.locals.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    try {
      const { title, mealType, cuisineType, difficulty, createdDate } =
        req.body;
      const prepTime =
        req.body.prepTime !== undefined ? Number(req.body.prepTime) : undefined;
      const servings =
        req.body.servings !== undefined ? Number(req.body.servings) : undefined;
      const ingredients = toStringArray(req.body.ingredients);
      const instructions = Array.isArray(req.body.instructions)
        ? toStringArray(req.body.instructions)
        : toStringArray(req.body.instructionsText || req.body.instructions);

      const doc = {
        userId: current.userId,
        title,
        chef: current.fullname,
        ingredients,
        instructions,
        mealType,
        cuisineType,
        prepTime,
        difficulty,
        servings,
        createdDate
      };

      const created = await Recipe.create(doc);
      return res.status(201).json({ success: true, recipe: created });
    } catch (err) {
      return res
        .status(400)
        .json({ success: false, errors: extractErrors(err) });
    }
  },

  // List all recipes belonging to the current user
  listAll: async (req, res) => {
    const current = req.currentUser || res.locals.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const recipes = await Recipe.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ recipes });
  },

  // View a single recipe by recipeId (chefs can view any recipe)
  viewOne: async (req, res) => {
    const current = req.currentUser || res.locals.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const recipe = await Recipe.findOne({
      recipeId: req.params.recipeId
    }).lean();
    if (!recipe) return res.status(404).json({ message: "Recipe not found" });
    return res.json({ recipe });
  },

  // Delete a recipe by recipeId (only if owned by current user)
  deleteOne: async (req, res) => {
    const current = req.currentUser || res.locals.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    const deleted = await Recipe.findOneAndDelete({
      recipeId: req.params.recipeId,
      userId: current.userId
    }).exec();

    if (!deleted)
      return res
        .status(404)
        .json({ success: false, message: "Not found or not owner" });
    return res.json({ success: true, deletedId: req.params.recipeId });
  },

  // Update an existing recipe (must be owned by current user)
  update: async (req, res) => {
    const current = req.currentUser || res.locals.currentUser;
    if (!current) return res.status(401).json({ message: "Unauthenticated" });

    try {
      const { title, mealType, cuisineType, difficulty, createdDate } =
        req.body;
      const prepTime =
        req.body.prepTime !== undefined ? Number(req.body.prepTime) : undefined;
      const servings =
        req.body.servings !== undefined ? Number(req.body.servings) : undefined;
      const ingredients = toStringArray(req.body.ingredients);
      const instructions = Array.isArray(req.body.instructions)
        ? toStringArray(req.body.instructions)
        : toStringArray(req.body.instructionsText || req.body.instructions);

      const updateDoc = {
        title,
        chef: current.fullname,
        ingredients,
        instructions,
        mealType,
        cuisineType,
        prepTime,
        difficulty,
        servings,
        createdDate
      };

      const updated = await Recipe.findOneAndUpdate(
        { userId: current.userId, recipeId: req.params.recipeId },
        updateDoc,
        { runValidators: true, new: true }
      ).exec();

      if (!updated)
        return res
          .status(404)
          .json({ success: false, message: "Not found or not owner" });
      return res.json({ success: true, recipe: updated });
    } catch (err) {
      return res
        .status(400)
        .json({ success: false, errors: extractErrors(err) });
    }
  }
};
