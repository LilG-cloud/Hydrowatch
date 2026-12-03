
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// Receive water-level readings
router.post("/readings", async (req, res) => {
    try {
        const {
            tank_id,
            distance_cm,
            water_level_cm,
            water_percentage,
            water_sensor_value
        } = req.body;

        if (
            tank_id == null ||
            distance_cm == null ||
            water_level_cm == null ||
            water_percentage == null
        ) {
            return res.status(400).json({
                success: false,
                message: "Missing required sensor data."
            });
        }

        const result = await pool.query(
            `INSERT INTO readings
            (tank_id, distance_cm, water_level_cm,
             water_percentage, water_sensor_value)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [
                tank_id,
                distance_cm,
                water_level_cm,
                water_percentage,
                water_sensor_value ?? null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Water-level reading saved successfully.",
            reading: result.rows[0]
        });

    } catch (error) {
        console.error("Sensor API error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to save sensor reading."
        });
    }
});

module.exports = router;
