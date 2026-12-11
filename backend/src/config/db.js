
const { Pool } = require("pg");

console.log("===== HYDROWATCH DATABASE CONFIG =====");
console.log("DB_HOST:", process.env.DB_HOST || "MISSING");
console.log("DB_PORT:", process.env.DB_PORT || "MISSING");
console.log("DB_NAME:", process.env.DB_NAME || "MISSING");
console.log(
    "DB_USER:",
    process.env.DB_USER
        ? "SET"
        : "MISSING"
);
console.log(
    "DB_PASSWORD:",
    process.env.DB_PASSWORD
        ? "SET"
        : "MISSING"
);
console.log("DB_SSL:", process.env.DB_SSL || "MISSING");
console.log("======================================");

if (!process.env.DB_USER) {
    throw new Error("DB_USER is missing from Render Environment Variables");
}

if (!process.env.DB_PASSWORD) {
    throw new Error("DB_PASSWORD is missing from Render Environment Variables");
}

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === "true"
        ? { rejectUnauthorized: false }
        : false
});

pool.on("connect", () => {
    console.log("Connected to PostgreSQL database.");
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err.message);
});

module.exports = pool;
