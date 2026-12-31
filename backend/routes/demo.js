const { Router } = require("express");
const { createHmac } = require("node:crypto");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { User, Account, Transfer, DemoLimit } = require("../db");
const { JWT_SECRET } = require("../config");
const { route, fail } = require("../http");
const { authMiddleware } = require("../authMiddleware");

const router = Router();
const openingBalance = 1000000;
const contacts = [["Mira", "Shah"], ["Arjun", "Rao"], ["Leela", "Das"], ["Kabir", "Sen"], ["Noor", "Ali"]];
const hour = 3600000;

async function reserveSession(bucket, limit, session) {
    const window = Math.floor(Date.now() / hour);
    const _id = window + ":" + bucket;
    // The unique bucket and conditional increment also work across API instances.
    try {
        await DemoLimit.updateOne({ _id, count: { $lt: limit } }, {
            $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * hour) },
        }, { session, upsert: true });
    } catch (error) {
        if (error.code === 11000) fail(429, "Demo session limit reached. Please try again later.");
        throw error;
    }
}

router.post("/", route(async (req, res) => {
    const demoId = new mongoose.Types.ObjectId();
    const expiresAt = new Date(Date.now() + hour);
    const visitor = createHmac("sha256", JWT_SECRET).update((process.env.VERCEL === "1" && req.get("x-vercel-forwarded-for")) || req.ip || "local").digest("hex");
    await mongoose.connection.transaction(async session => {
        await reserveSession(visitor, 12, session);
        await reserveSession("total", 300, session);
        const users = [["Demo", "Visitor"], ...contacts].map(([firstName, lastName], i) => ({
            _id: i === 0 ? demoId : new mongoose.Types.ObjectId(), firstName, lastName,
            username: firstName.toLowerCase() + "." + demoId + "@demo.invalid", demoId, expiresAt,
        }));
        await User.insertMany(users, { session });
        await Account.insertMany(users.map((user, i) => ({
            userId: user._id, demoId, expiresAt, balance: i === 0 ? openingBalance : 0,
        })), { session });
    });
    res.status(201).json({ token: jwt.sign({ userId: demoId }, JWT_SECRET, { expiresIn: "1h" }) });
}));

router.use(authMiddleware);
router.use((req, res, next) => {
    if (!req.user.demoId) return res.status(403).json({ message: "A demo wallet is required." });
    next();
});

router.post("/reset", route(async (req, res) => {
    const demoId = req.user.demoId;
    await mongoose.connection.transaction(async session => {
        const owner = await Account.updateOne({ userId: req.userId, demoActions: { $lt: 100 } },
            { $set: { balance: openingBalance }, $inc: { demoActions: 1 } }, { session });
        if (!owner.matchedCount) fail(429, "This demo has reached its action limit.");
        await Account.updateMany({ demoId, userId: { $ne: req.userId } }, { $set: { balance: 0 } }, { session });
        await Transfer.deleteMany({ demoId }, { session });
    });
    res.json({ balance: openingBalance });
}));

router.delete("/", route(async (req, res) => {
    const filter = { demoId: req.user.demoId };
    await mongoose.connection.transaction(async session => {
        await Account.deleteMany(filter, { session });
        await Transfer.deleteMany(filter, { session });
        await User.deleteMany(filter, { session });
    });
    res.sendStatus(204);
}));
module.exports = router;
