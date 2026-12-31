const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

module.exports = {
    JWT_SECRET: process.env.JWT_SECRET,
    MONGO_URI: process.env.MONGO_URI || process.env.mongo_string,
    PORT: Number(process.env.PORT || 3000),
};
