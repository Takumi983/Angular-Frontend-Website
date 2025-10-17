const express = require("express");
const recipeController = require("../controllers/recipe-controller");

const router = express.Router();

// --- Recipe Routes ---

// View all recipes
router.get(`/view`, recipeController.listAll);

// View single recipe by ID
router.get(`/view/:recipeId`, recipeController.viewOne);

// Handle recipe creation (DB insert with validation)
router.post(`/add`, recipeController.create);

// Delete recipe by ID
router.post(`/delete/:recipeId`, recipeController.deleteOne);

// Update
router.post(`/edit/:recipeId`, recipeController.update);

module.exports = router;
