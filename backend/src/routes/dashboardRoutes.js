
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// Get all tanks with their latest readings
router.get("/tanks", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                t.*,
                r.distance_cm,
                r.water_level_cm,
                r.water_percentage,
                r.water_sensor_value,
                r.created_at AS last_reading_at
            FROM tanks t
            LEFT JOIN LATERAL (
                SELECT *
                FROM readings
                WHERE tank_id = t.id
                ORDER BY created_at DESC, id DESC
                LIMIT 1
            ) r ON TRUE
            ORDER BY t.id ASC
        `);

        res.json({
            success: true,
            tanks: result.rows
        });

    } catch (error) {
        console.error("Dashboard API error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve tank information.",
            reason: error.message,
            code: error.code
        });
    }
});

// Get reading history for a specific tank
router.get("/tanks/:id/readings", async (req, res) => {
    try {
        const tankId = Number(req.params.id);

        if (!Number.isInteger(tankId) || tankId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid tank ID."
            });
        }

        const result = await pool.query(
            `SELECT *
             FROM readings
             WHERE tank_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT 50`,
            [tankId]
        );

        res.json({
            success: true,
            readings: result.rows
        });

    } catch (error) {
        console.error("Reading history error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve reading history."
        });
    }
});

module.exports = router;
