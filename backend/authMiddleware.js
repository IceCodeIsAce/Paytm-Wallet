const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("./config");
const { User } = require("./db");
const { route, fail } = require("./http");

const authMiddleware = route(async (req, res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.get("Authorization") || "");
    if (!match) fail(401, "Please sign in.");
    let payload;
    try {
        payload = jwt.verify(match[1], JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        fail(401, "Your session has expired. Please sign in.");
    }
    if (!/^[a-f\d]{24}$/i.test(payload.userId)) fail(401, "Please sign in again.");
    req.user = await User.findById(payload.userId);
    if (!req.user || (req.user.demoId && (!req.user.demoId.equals(req.user._id) || req.user.expiresAt <= new Date()))) {
        fail(401, "Please sign in again.");
    }
    req.userId = payload.userId;
    next();
});

module.exports = { authMiddleware };
