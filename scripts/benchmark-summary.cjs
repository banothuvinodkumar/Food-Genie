const fs = require("node:fs");
function summarize(data) {
  const manual = data.manualSeconds, platform = data.platformSeconds;
  if (!Array.isArray(manual) || !Array.isArray(platform) || !manual.length || manual.length !== platform.length) throw new Error("Supply equal, non-empty arrays of actual manualSeconds and platformSeconds measurements.");
  if (manual.some((value) => typeof value !== "number" || !Number.isFinite(value) || value <= 0) || platform.some((value) => typeof value !== "number" || !Number.isFinite(value) || value < 0)) throw new Error("Timings must be finite numbers; manual seconds must be positive and platform seconds non-negative.");
  const mean = (items) => items.reduce((sum, value) => sum + value, 0) / items.length;
  const baseline = mean(manual), current = mean(platform);
  return { scenario: data.scenario || "Unspecified", pairedOrders: manual.length, meanManualSeconds: +baseline.toFixed(2), meanPlatformSeconds: +current.toFixed(2), reductionPercent: +((baseline - current) / baseline * 100).toFixed(2), evidence: "Calculated from the supplied measurements; retain the original timings and benchmark procedure." };
}
module.exports = { summarize };
if (require.main === module) {
  try {
    if (!process.argv[2]) throw new Error("Usage: npm run benchmark:orders -- path/to/real-measurements.json");
    console.log(JSON.stringify(summarize(JSON.parse(fs.readFileSync(process.argv[2], "utf8"))), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
