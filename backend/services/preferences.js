const ErrorHandler = require("../utils/errorHandler");
const { cuisines } = require("../data/dishMetadata");
exports.validate = (input = {}) => {
  const result = {
    diet: input.diet ?? "any", spiceLevel: input.spiceLevel ?? "any", maxPrice: input.maxPrice ?? 500,
    cuisines: input.cuisines ?? [],
  };
  if (!["any", "vegetarian", "non-vegetarian"].includes(result.diet)) throw new ErrorHandler("Choose a valid dietary preference", 400);
  if (!["any", "mild", "medium", "hot"].includes(result.spiceLevel)) throw new ErrorHandler("Choose a valid spice preference", 400);
  if (typeof result.maxPrice !== "number" || !Number.isFinite(result.maxPrice) || result.maxPrice < 1 || result.maxPrice > 10000) throw new ErrorHandler("Dish budget must be between 1 and 10000", 400);
  if (!Array.isArray(result.cuisines) || result.cuisines.length > 9 || result.cuisines.some((item) => !cuisines.includes(item))) throw new ErrorHandler("Choose valid cuisines", 400);
  result.cuisines = [...new Set(result.cuisines)];
  return result;
};
