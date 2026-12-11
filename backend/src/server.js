
const express = require("express");
const cors = require("cors");
const mqtt = require("mqtt");
require("dotenv").config();

const pool = require("./config/db");
const sensorRoutes = require("./routes/sensorRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

app.use("/api", sensorRoutes);
app.use("/api", dashboardRoutes);

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "HydroWatch Backend is running!",
        status: "Online",
        version: "1.0.0"
    });
});

// API health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "HydroWatch API is healthy"
    });
});

// PostgreSQL connection test
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS database_time"
        );

        res.json({
            success: true,
            message: "Successfully connected to HydroWatch PostgreSQL!",
            database: process.env.DB_NAME,
            time: result.rows[0].database_time
        });

    } catch (error) {
        console.error("Database connection error:", error.message);

        res.status(500).json({
            success: false,
            message: "PostgreSQL connection failed"
        });
    }
});


// MQTT connection - EMQX Cloud
const mqttUrl = process.env.MQTT_URL;
const mqttUsername = process.env.MQTT_USERNAME;
const mqttPassword = process.env.MQTT_PASSWORD;

if (!mqttUrl) {
    throw new Error("MQTT_URL is missing from Render environment variables.");
}

let parsedMqttUrl;

try {
    parsedMqttUrl = new URL(mqttUrl);
} catch (error) {
    throw new Error("Invalid MQTT_URL. Check your EMQX broker URL.");
}

if (parsedMqttUrl.protocol !== "mqtts:") {
    throw new Error("Production MQTT_URL must use mqtts:// for EMQX Cloud.");
}

if (!mqttUsername || !mqttPassword) {
    throw new Error("MQTT_USERNAME or MQTT_PASSWORD is missing.");
}

const mqttClient = mqtt.connect(mqttUrl, {
    username: mqttUsername,
    password: mqttPassword,
    reconnectPeriod: 5000,
    connectTimeout: 30000,
    rejectUnauthorized: true,
    clientId: "hydrowatch_render_backend"
});

// MQTT connected
mqttClient.on("connect", () => {
    console.log("Connected to EMQX Cloud.");

    mqttClient.subscribe(
        "hydrowatch/tank/+/readings",
        { qos: 0 },
        (error) => {
            if (error) {
                console.error("MQTT subscription error:", error.message);
            } else {
                console.log("Subscribed to HydroWatch sensor readings.");
            }
        }
    );
});

// Receive sensor messages
mqttClient.on("message", async (topic, message) => {
    try {
        const data = JSON.parse(message.toString());

        const {
            tank_id,
            distance_cm,
            water_level_cm,
            water_percentage,
            water_sensor_value
        } = data;

        if (
            !Number.isInteger(Number(tank_id)) ||
            !Number.isFinite(Number(distance_cm)) ||
            !Number.isFinite(Number(water_level_cm)) ||
            !Number.isFinite(Number(water_percentage))
        ) {
            console.error("Invalid sensor data received:", data);
            return;
        }

        const result = await pool.query(
            `INSERT INTO readings
            (
                tank_id,
                distance_cm,
                water_level_cm,
                water_percentage,
                water_sensor_value
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [
                Number(tank_id),
                Number(distance_cm),
                Number(water_level_cm),
                Number(water_percentage),
                water_sensor_value == null
                    ? null
                    : Number(water_sensor_value)
            ]
        );

        console.log("MQTT reading saved to PostgreSQL:", result.rows[0]);

    } catch (error) {
        console.error("MQTT message processing error:", error.message);
    }
});

// MQTT errors
mqttClient.on("error", (error) => {
    console.error("EMQX connection error:", error.message);
});

mqttClient.on("reconnect", () => {
    console.log("Reconnecting to EMQX Cloud...");
});

mqttClient.on("offline", () => {
    console.log("EMQX connection is offline.");
});


// Receive sensor messages
mqttClient.on("message", async (topic, message) => {
    try {
        const data = JSON.parse(message.toString());

        const {
            tank_id,
            distance_cm,
            water_level_cm,
            water_percentage,
            water_sensor_value
        } = data;

        if (
            !Number.isInteger(Number(tank_id)) ||
            !Number.isFinite(Number(distance_cm)) ||
            !Number.isFinite(Number(water_level_cm)) ||
            !Number.isFinite(Number(water_percentage))
        ) {
            console.error("Invalid sensor data received:", data);
            return;
        }

        const result = await pool.query(
            `INSERT INTO readings
            (
                tank_id,
                distance_cm,
                water_level_cm,
                water_percentage,
                water_sensor_value
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [
                Number(tank_id),
                Number(distance_cm),
                Number(water_level_cm),
                Number(water_percentage),
                water_sensor_value == null
                    ? null
                    : Number(water_sensor_value)
            ]
        );

        console.log("MQTT reading saved to PostgreSQL:", result.rows[0]);

    } catch (error) {
        console.error("MQTT message processing error:", error.message);
    }
});

// MQTT errors
mqttClient.on("error", (error) => {
    console.error("MQTT connection error:", error.message);
});

mqttClient.on("reconnect", () => {
    console.log("Reconnecting to MQTT broker...");
});

// Start server
app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("HydroWatch Backend");
    console.log(`Server running on port ${PORT}`);
    console.log(`URL: http://localhost:${PORT}`);
    console.log("--------------------------------");
});
