const { appendFileSync, existsSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const dotenv = require("../backend/node_modules/dotenv");
const file = path.join(__dirname, "../backend/.env");
const current = existsSync(file) ? dotenv.parse(readFileSync(file)) : {};
const additions = [];
if (!current.MONGO_URI && !current.mongo_string) {
    additions.push("MONGO_URI=mongodb://127.0.0.1:27017/paytm_wallet?replicaSet=rs");
}
if (!current.JWT_SECRET) additions.push("JWT_SECRET=" + randomBytes(32).toString("hex"));
if (additions.length) appendFileSync(file, "\n" + additions.join("\n") + "\n", { mode: 0o600 });
console.log("Wallet configuration ready.");
