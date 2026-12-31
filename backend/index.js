const path = require("node:path");
const fs = require("node:fs");
const { PORT, MONGO_URI, JWT_SECRET } = require("./config");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const routes = require("./routes/routes");
const { User, Account, Transfer, DemoLimit } = require("./db");

const app = express();
app.disable("x-powered-by");
const origins = (process.env.CORS_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);
app.use(cors({ origin: origins, allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"] }));
app.use("/api", (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.use(express.json({ limit: "16kb" }));
app.use("/api/v1", routes);
app.use("/api", (req, res) => res.status(404).json({ message: "Unknown API endpoint." }));

const dist = path.join(__dirname, "../frontend/dist");
if (fs.existsSync(path.join(dist, "index.html"))) {
    app.use(express.static(dist));
    app.get("*", (req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    if (status >= 500) console.error("Request failed:", error.name, error.code || "");
    res.status(status).json({ message: status >= 500 ? "The wallet service could not complete the request." : error.message });
});

async function initializeDatabase() {
    if (!MONGO_URI || !JWT_SECRET) throw new Error("Set MONGO_URI and JWT_SECRET in backend/.env.");
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    const topology = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== "isdbgrid") {
        throw new Error("Wallet transfers require a MongoDB replica set. See README.md for local setup.");
    }
    await Promise.all([User.init(), Account.init(), Transfer.init(), DemoLimit.init()]);
}

let connection;
function connectDatabase() {
    connection ||= initializeDatabase().catch(error => { connection = null; throw error; });
    return connection;
}

async function start() {
    await connectDatabase();
    return app.listen(PORT, () => console.log("Wallet listening on http://localhost:" + PORT));
}

if (require.main === module) {
    start().catch(error => {
        console.error("Wallet startup failed:", String(error.message).replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[database URI]"));
        process.exit(1);
    });
}

module.exports = { app, start, connectDatabase };
