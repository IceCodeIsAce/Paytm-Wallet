const mongoose = require("mongoose");

const temporaryFields = {
    demoId: { type: mongoose.Schema.Types.ObjectId, index: true },
    expiresAt: { type: Date, expires: 0 },
};

const userSchema = new mongoose.Schema({
    ...temporaryFields,
    firstName: { type: String, required: true, maxlength: 50 },
    lastName: { type: String, required: true, maxlength: 50 },
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, select: false },
    // Older accounts are upgraded after their next successful sign-in.
    password: { type: String, select: false },
});

const accountSchema = new mongoose.Schema({
    ...temporaryFields,
    demoActions: { type: Number, default: 0 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    balance: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
});

const transferSchema = new mongoose.Schema({
    ...temporaryFields,
    senderName: String,
    recipientName: String,
    createdAt: { type: Date, default: Date.now },
    sender: mongoose.Schema.Types.ObjectId,
    key: String,
    recipient: mongoose.Schema.Types.ObjectId,
    amount: Number,
});
transferSchema.index({ sender: 1, key: 1 }, { unique: true });

transferSchema.index({ sender: 1, _id: -1 });
transferSchema.index({ recipient: 1, _id: -1 });
const limitSchema = new mongoose.Schema({ _id: String, count: Number, expiresAt: { type: Date, expires: 0 } });

module.exports = {
    DemoLimit: mongoose.model("DemoLimit", limitSchema),
    User: mongoose.model("User", userSchema),
    Account: mongoose.model("Account", accountSchema),
    Transfer: mongoose.model("Transfer", transferSchema),
};
