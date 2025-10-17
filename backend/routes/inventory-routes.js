const express = require("express");
const inventoryController = require("../controllers/inventory-controller");

const router = express.Router();

// List all items
router.get(`/view`, inventoryController.listAll);

// View one item
router.get(`/view/:inventoryId`, inventoryController.viewOne);

// Handle add submission
router.post(`/add`, inventoryController.create);

// Handle delete
router.post(`/delete/:inventoryId`, inventoryController.deleteOne);

router.post(`/edit/:inventoryId`, inventoryController.update); // update

module.exports = router;
