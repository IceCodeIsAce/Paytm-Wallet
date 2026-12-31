const { z } = require("zod");
const mongoose = require("mongoose");
const { Router } = require("express");
const jwt = require("jsonwebtoken");
const { User, Account } = require("../db");
const { JWT_SECRET } = require("../config");
const { authMiddleware } = require("../authMiddleware");
const { hashPassword, passwordMatches } = require("../passwords");
const { route, fail } = require("../http");

const router = Router();
const name = z.string().trim().min(1).max(50);
const newPassword = z.string().min(6).max(256);
const email = z.string().trim().email().max(254);
const signup = z.object({ username: email, firstName: name, lastName: name, password: newPassword });
const signin = z.object({ username: email, password: z.string().min(1) });
const update = z.object({
    firstName: name.optional(), lastName: name.optional(),
    password: newPassword.optional(), currentPassword: z.string().min(1),
});
const publicFields = "username firstName lastName";
const tokenFor = userId => jwt.sign({ userId }, JWT_SECRET, { expiresIn: "1d" });

function parse(schema, body) {
    const result = schema.safeParse(body);
    if (!result.success) {
        const issue = result.error.issues[0];
        fail(400, (issue.path[0] || "Request") + ": " + issue.message);
    }
    return result.data;
}

router.post("/signup", route(async (req, res) => {
    const { password, ...details } = parse(signup, req.body);
    const passwordHash = await hashPassword(password);
    const balance = Math.floor(1 + Math.random() * 100000) * 100;
    let userId;
    try {
        await mongoose.connection.transaction(async session => {
            const [user] = await User.create([{ ...details, passwordHash }], { session });
            userId = user._id;
            await Account.create([{ userId, balance }], { session });
        });
    } catch (error) {
        if (error.code === 11000) fail(409, "That email is already registered.");
        throw error;
    }
    res.status(201).json({ message: "User created successfully", token: tokenFor(userId) });
}));

router.post("/signin", route(async (req, res) => {
    const { username, password } = parse(signin, req.body);
    const user = await User.findOne({ username, demoId: null }).select("+passwordHash +password");
    if (!user || !(await passwordMatches(user, password))) fail(401, "Incorrect email or password.");
    if (!user.passwordHash) {
        const result = await User.updateOne({ _id: user._id, password }, {
            $set: { passwordHash: await hashPassword(password) }, $unset: { password: 1 },
        });
        if (!result.matchedCount) fail(409, "Your account changed. Please sign in again.");
    }
    res.json({ token: tokenFor(user._id) });
}));

router.use(authMiddleware);
router.get("/me", route(async (req, res) => {
    const { _id, username, firstName, lastName, demoId, expiresAt } = req.user;
    res.json({ user: { _id, username, firstName, lastName, demo: Boolean(demoId), expiresAt } });
}));

router.get("/bulk", route(async (req, res) => {
    const filter = parse(z.string().max(100), req.query.filter ?? "");
    const literal = filter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(literal, "i");
    const user = await User.find({
        demoId: req.user.demoId || null, _id: { $ne: req.userId }, $or: [{ firstName: pattern }, { lastName: pattern },
            { $expr: { $regexMatch: { input: { $concat: ["$firstName", " ", "$lastName"] }, regex: pattern } } }],
    }).sort({ firstName: 1, lastName: 1, _id: 1 }).limit(50).select(publicFields);
    res.json({ user });
}));

router.get("/recipient/:id", route(async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id) || req.params.id === req.userId) fail(404, "Recipient unavailable.");
    const user = await User.findOne({ _id: req.params.id, demoId: req.user.demoId || null }).select(publicFields);
    if (!user) fail(404, "Recipient unavailable.");
    res.json({ user });
}));

router.use((req, res, next) => {
    if (req.user.demoId) return res.status(403).json({ message: "Demo profiles cannot be edited." });
    next();
});

async function verifyCurrent(userId, currentPassword, session) {
    const user = await User.findById(userId).select("+passwordHash +password").session(session);
    if (!user) fail(404, "User not found.");
    if (!(await passwordMatches(user, currentPassword))) fail(403, "Incorrect current password.");
    return user;
}

router.put("/update", route(async (req, res) => {
    const { currentPassword, password, ...details } = parse(update, req.body);
    if (!password && !Object.keys(details).length) fail(400, "Enter a change to save.");
    await mongoose.connection.transaction(async session => {
        const user = await verifyCurrent(req.userId, currentPassword, session);
        user.set(details);
        if (password || !user.passwordHash) {
            user.passwordHash = await hashPassword(password || currentPassword);
            user.password = undefined;
        }
        await user.save({ session });
    });
    res.json({ message: "Updated successfully" });
}));

router.delete("/deleteMe", route(async (req, res) => {
    const { currentPassword } = parse(z.object({ currentPassword: z.string().min(1) }), req.body);
    await mongoose.connection.transaction(async session => {
        await verifyCurrent(req.userId, currentPassword, session);
        await Account.deleteOne({ userId: req.userId }, { session });
        await User.deleteOne({ _id: req.userId }, { session });
    });
    res.json({ message: "User and account deleted successfully" });
}));

module.exports = router;
