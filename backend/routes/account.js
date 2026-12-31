const { Router } = require("express");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const { authMiddleware } = require("../authMiddleware");
const { User, Account, Transfer } = require("../db");
const { route, fail } = require("../http");
const router = Router();

router.get("/balance", authMiddleware, route(async (req, res) => {
    const account = await Account.findOne({ userId: req.userId });
    if (!account) fail(404, "Wallet not found.");
    res.json({ balance: account.balance });
}));

function receipt(record, userId) {
    const sent = record.sender.toString() === userId;
    return {
        id: record._id, amount: record.amount, direction: sent ? "sent" : "received",
        otherParty: (sent ? record.recipientName : record.senderName) || "Former wallet user",
        date: record.createdAt || record._id.getTimestamp(),
    };
}

router.get("/history", authMiddleware, route(async (req, res) => {
    const query = { $or: [{ sender: req.userId }, { recipient: req.userId }] };
    if (req.query.before) {
        if (!mongoose.isObjectIdOrHexString(req.query.before)) fail(400, "Invalid history cursor.");
        query._id = { $lt: req.query.before };
    }
    const records = await Transfer.find(query).sort({ _id: -1 }).limit(21).lean();
    // Receipts issued before name snapshots were added still resolve existing users.
    const older = records.filter(item => !item.senderName || !item.recipientName);
    if (older.length) {
        const users = await User.find({ _id: { $in: older.flatMap(item => [item.sender, item.recipient]) } });
        const names = new Map(users.map(user => [user.id, user.firstName + " " + user.lastName]));
        for (const item of older) {
            item.senderName ||= names.get(item.sender.toString());
            item.recipientName ||= names.get(item.recipient.toString());
        }
    }
    res.json({ transactions: records.slice(0, 20).map(item => receipt(item, req.userId)), more: records.length > 20 });
}));

router.post("/transfer", authMiddleware, route(async (req, res) => {
    const { amount, to } = req.body || {};
    if (!Number.isSafeInteger(amount) || amount <= 0) fail(400, "Enter a positive amount in whole paise.");
    if (typeof to !== "string" || !/^[a-f\d]{24}$/i.test(to) || to.toLowerCase() === req.userId) {
        fail(400, "Choose another wallet as the recipient.");
    }
    const key = req.get("Idempotency-Key") ?? randomUUID();
    if (!/^[\w-]{1,128}$/.test(key)) fail(400, "Invalid transfer reference.");
    const reference = { sender: req.userId, key };
    const scope = { demoId: req.user.demoId || null };
    let record;
    try {
        await mongoose.connection.transaction(async session => {
            const recipient = await User.findOne({ _id: to, ...scope }).session(session);
            if (!recipient) fail(400, "The recipient cannot receive this transfer.");
            [record] = await Transfer.create([{
                ...reference, ...scope, recipient: to, amount, expiresAt: req.user.expiresAt,
                senderName: req.user.firstName + " " + req.user.lastName,
                recipientName: recipient.firstName + " " + recipient.lastName,
            }], { session });
            const debit = { userId: req.userId, ...scope, balance: { $gte: amount } };
            const change = { balance: -amount };
            if (req.user.demoId) {
                debit.demoActions = { $lt: 100 };
                change.demoActions = 1;
            }
            const result = await Account.updateOne(debit, { $inc: change }, { session });
            if (!result.matchedCount) {
                if (req.user.demoId && await Account.exists({ userId: req.userId, demoActions: { $gte: 100 } }).session(session)) {
                    fail(429, "This demo has reached its action limit.");
                }
                fail(400, "Insufficient balance.");
            }
            const credit = await Account.updateOne({ userId: to, ...scope, balance: { $lte: Number.MAX_SAFE_INTEGER - amount } },
                { $inc: { balance: amount } }, { session });
            if (!credit.matchedCount) fail(400, "The recipient cannot receive this transfer.");
        });
    } catch (error) {
        if (error.code !== 11000) throw error;
        record = await Transfer.findOne(reference);
        if (!record || record.amount !== amount || !record.recipient.equals(to)) fail(409, "Transfer reference already used.");
    }
    const wallet = await Account.findOne({ userId: req.userId }).select("balance");
    res.json({ message: "Transfer successful", receipt: receipt(record, req.userId), balance: wallet?.balance });
}));
module.exports = router;
