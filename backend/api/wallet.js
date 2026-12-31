const { app, connectDatabase } = require("../index");

module.exports = async function handler(req, res) {
    // Some runtimes pass the rewrite destination instead of the public URL.
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/wallet") {
        const path = url.searchParams.get("__walletPath") || "";
        url.pathname = "/api/v1/" + path.split("/").map(encodeURIComponent).join("/");
    }
    url.searchParams.delete("__walletPath");
    req.url = url.pathname + url.search;

    if (req.method === "OPTIONS") return app(req, res);
    try {
        await connectDatabase();
    } catch {
        return res.status(503).json({ message: "The wallet service is temporarily unavailable." });
    }
    return app(req, res);
};
