const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const derive = require("node:util").promisify(scrypt);

async function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const hash = await derive(password, salt, 64);
    return salt + "." + hash.toString("hex");
}

async function passwordMatches(user, password) {
    if (!user.passwordHash) return typeof user.password === "string" && user.password === password;
    const [salt, encoded] = user.passwordHash.split(".");
    const stored = Buffer.from(encoded, "hex");
    const candidate = await derive(password, salt, 64);
    return stored.length === candidate.length && timingSafeEqual(stored, candidate);
}

module.exports = { hashPassword, passwordMatches };
