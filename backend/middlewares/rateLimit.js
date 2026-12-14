exports.rateLimit = ({ limit = 12, windowMs = 60000 } = {}) => {
  const requests = new Map();
  return (req, res, next) => {
    const now = Date.now(), key = req.user?.id || req.ip;
    if (requests.size > 10000) for (const [id, value] of requests) if (value.until <= now) requests.delete(id);
    let bucket = requests.get(key);
    if (!bucket || bucket.until <= now) { bucket = { count: 0, until: now + windowMs }; requests.set(key, bucket); }
    if (++bucket.count > limit) return res.status(429).set("Retry-After", Math.ceil((bucket.until - now) / 1000)).json({ success: false, message: "Too many requests. Please try again shortly." });
    next();
  };
};
