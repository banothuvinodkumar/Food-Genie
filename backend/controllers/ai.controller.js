const catchAsync = require("../middlewares/catchAsyncErrors");
const aiService = require("../services/ai.service")
const FoodItem = require("../models/foodItem");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");

const Restaurant = require("../models/restaurant");
const {analyzeReviewsWithAI}= require("../services/aiReviewAnalyzer")

exports.generateFoodAI = catchAsync(async (req,res) =>{
    const {name,category,spiceLevel,price} = req.body;
    if(!name || !category || !spiceLevel || !price){
        return res.status(400).json({
            success:false,
            message:"name, category,spiceLevel and price are required"
        })
    }

    const aiData = await aiService.generateDishDescription({
        name,
        category,spiceLevel,
        price
    })

    res.status(200).json({
        success:true,
        data:aiData,
    })
}
)

exports.generateAndSaveFoodAI = catchAsync(async(req,res) =>{
    const {foodId} = req.params;

    const food = await FoodItem.findById(foodId);
    if(!food){
        return res.status(404).json({
            success:false,
            message:"Food item not found"
        })
    }

    const aiData = await aiService.generateDishDescription({
        name: food.name,
        category:food.category || "Veg",
        spiceLevel:food.spiceLevel || "Medium",
        price:food.price
    })

    food.aiDescription = aiData.description;
    food.aiTags = aiData.tags;
    food.aiAllergens = aiData.allergens;
    food.aiServes = aiData.serves;
    food.aiBestFor = aiData.bestFor;
    await food.save();
    res.status(200).json({
        success:true,
        message:"AI metadata generated and saved",
        data:aiData,
    })
})

exports.analyzeRestaurantReviews = catchAsync(async(req,res) =>{
    try{
          const {id} = req.params;
          const restaurant = await Restaurant.findById(id);

          if(!restaurant) {
            return res.status(404).json({message:"Restaurant not found"})
          }

          if(!restaurant.reviews.length){
            return res.status(400).json({message:"No reviews to analyze"})
          }

          const aiData = await analyzeReviewsWithAI(restaurant.reviews);

          console.log("AI DATA:", aiData);

          restaurant.reviewSentiment = aiData.sentiment;
          restaurant.reviewSummaryBullets = aiData.summaryBullets;
          restaurant.reviewTopMentions = aiData.topMentions;

          await restaurant.save();
          res.status(200).json({success:true, aiData})
    }catch(error){
        res.status(500).json({message:error.message})
    }
})



exports.addReview = catchAsync(async (req, res) => {
  const ErrorHandler = require("../utils/errorHandler");
  const mongoose = require("mongoose");
  const { rating, Comment } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ErrorHandler("Choose a rating from 1 to 5", 400);
  if (typeof Comment !== "string" || !Comment.trim() || Comment.trim().length > 1000) throw new ErrorHandler("Write a review of 1 to 1000 characters", 400);
  if (!mongoose.isValidObjectId(req.params.id)) throw new ErrorHandler("Invalid restaurant ID", 400);
  const review = { _id: new mongoose.Types.ObjectId(), user: req.user._id, name: req.user.name, rating, Comment: Comment.trim() };
  // One atomic update preserves legacy reviews, replaces this customer's previous review,
  // and computes both aggregates from the resulting array, including concurrent writes.
  const restaurant = await Restaurant.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(req.params.id), isActive: { $ne: false } },
    [
      { $set: { reviews: { $concatArrays: [{ $filter: { input: { $ifNull: ["$reviews", []] }, as: "review", cond: { $ne: [{ $ifNull: ["$$review.user", null] }, req.user._id] } } }, [{ $literal: review }]] } } },
      { $set: { numOfReviews: { $size: "$reviews" }, ratings: { $avg: "$reviews.rating" } } },
      { $unset: ["reviewSentiment", "reviewSummaryBullets", "reviewTopMentions"] },
    ], { new: true },
  );
  if (!restaurant) throw new ErrorHandler("Restaurant not found", 404);
  res.json({ success: true, message: "Review saved", restaurant });
});
