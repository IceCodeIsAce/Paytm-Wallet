const { app, connectDatabase } = require("../index");

module.exports = async function handler(req, res) {
    try {
        await connectDatabase();
    } catch {
        return res.status(503).json({ message: "The wallet service is temporarily unavailable." });
    }
    return app(req, res);
};
