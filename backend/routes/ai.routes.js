const router = require("express").Router();
const controller = require("../controllers/ai.controller");
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
router.get("/test", (req, res) => res.json({ success: true }));
router.post("/recommendations", protect, require("../middlewares/rateLimit").rateLimit(), require("../middlewares/catchAsyncErrors")(async (req, res) => {
  res.json({ success: true, ...await require("../services/recommendations").recommend(req.user, req.body) });
}));
router.post("/generate-food-ai", protect, authorizeRoles("admin"), controller.generateFoodAI);
router.post("/generate-food-ai/:foodId", protect, authorizeRoles("admin"), controller.generateAndSaveFoodAI);
router.put("/admin/restaurants/:id/analyze", protect, authorizeRoles("admin"), controller.analyzeRestaurantReviews);
router.put("/stores/:id/review", protect, (req, res, next) => { req.body.name = req.user.name; next(); }, controller.addReview);
module.exports = router;
