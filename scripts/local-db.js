const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { mongo: { MongoClient } } = require("../backend/node_modules/mongoose");
const root = path.join(__dirname, "../.wallet-local");
const data = path.join(root, "data");
fs.mkdirSync(data, { recursive: true });
const binary = process.platform === "win32" ? "mongod.exe" : "mongod";
const localBinary = path.join(root, binary);
const server = spawn(fs.existsSync(localBinary) ? localBinary : binary, [
    "--bind_ip", "127.0.0.1", "--port", "27017", "--replSet", "rs",
    "--dbpath", data, "--logpath", path.join(root, "mongo.log"), "--logappend",
], { stdio: "inherit", windowsHide: true });

server.on("error", error => {
    console.error(error.code === "ENOENT" ? "Install MongoDB Community Server and add mongod to PATH." : error.message);
    process.exitCode = 1;
});
server.on("exit", code => { process.exitCode ||= code ?? 0; });
process.once("SIGINT", () => server.kill());
process.once("SIGTERM", () => server.kill());

async function initialize() {
    const client = new MongoClient("mongodb://127.0.0.1:27017/?directConnection=true", { serverSelectionTimeoutMS: 20000 });
    try {
        await client.connect();
        if (server.exitCode !== null) return;
        const admin = client.db("admin");
        const status = await admin.command({ serverStatus: 1 });
        if (status.pid !== server.pid) throw new Error("Port 27017 is already in use by another database.");
        const topology = await admin.command({ hello: 1 });
        if (!topology.setName) {
            await admin.command({ replSetInitiate: { _id: "rs", members: [{ _id: 0, host: "127.0.0.1:27017" }] } });
        }
        console.log("Local wallet replica set initialized on port 27017. Leave this process running.");
    } catch (error) {
        if (server.exitCode === null) { console.error(error.message); server.kill(); process.exitCode = 1; }
    } finally {
        await client.close();
    }
}

server.once("spawn", initialize);
