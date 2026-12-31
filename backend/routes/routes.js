const { Router } = require("express");
const router = Router();
router.use("/demo", require("./demo"));
router.use("/user", require("./user"));
const account = require("./account");
router.use("/account", account);
router.use("/", account); // Original /balance and /transfer aliases.
router.get("/", (req, res) => res.json({ status: "ok" }));
module.exports = router;
