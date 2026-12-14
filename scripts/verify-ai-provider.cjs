const path = require("node:path");
require("../backend/node_modules/dotenv").config({ path: path.join(__dirname, "../backend/config/config.env") });
const provider = require("../backend/services/recommendationProvider");
(async () => {
  const candidates = [
    { id: "000000000000000000000001", name: "Chickpea Garden Bowl", diet: "vegetarian", cuisine: "Healthy", price: 189, spiceLevel: "mild", description: "Chickpeas, vegetables and lemon tahini dressing." },
    { id: "000000000000000000000002", name: "Sweet Potato Wedges", diet: "vegetarian", cuisine: "Healthy", price: 119, spiceLevel: "mild", description: "Oven roasted sweet potato wedges." },
  ];
  const result = await provider.rank({ query: "a light vegetarian lunch", preferences: { diet: "vegetarian", maxPrice: 200, spiceLevel: "mild", cuisines: ["Healthy"] }, candidates, favourites: [] });
  if (!Array.isArray(result.recommendations) || !result.recommendations.length || result.recommendations.some((item) => !candidates.some((food) => food.id === item.id) || typeof item.reason !== "string")) throw new Error("AI response did not match the supplied catalogue");
  console.log(JSON.stringify({ provider: "groq", model: process.env.GROQ_MODEL || "openai/gpt-oss-20b", verifiedRecommendations: result.recommendations.length, status: "passed" }));
})().catch((error) => {
  const reason = String(error.response?.data?.error?.message || error.message).split(process.env.GROQ_API_KEY || "__no_key__").join("[redacted]").slice(0, 400);
  console.error(JSON.stringify({ status: "failed", httpStatus: error.response?.status, code: error.response?.data?.error?.code, model: process.env.GROQ_MODEL || "openai/gpt-oss-20b", reason }));
  process.exitCode = 1;
});
