# HydroWatch

HydroWatch is a water-tank monitoring system built with an ESP32, a water/ultrasonic sensor setup, MQTT, PostgreSQL, an Express API, and a Vite dashboard.

The ESP32 publishes tank measurements over MQTT every five seconds. The Node.js backend stores those readings in PostgreSQL and exposes current-tank and reading-history endpoints to the frontend.

## Architecture

```text
ESP32 + ultrasonic/water sensors
        |
        | MQTT: hydrowatch/tank/+/readings
        v
Mosquitto MQTT broker
        |
        v
Node.js/Express backend
        |
        v
PostgreSQL
        |
        v
Vite web dashboard
```

## Project Structure

```text
arduino/
  hydrowatch.ino       ESP32 firmware
backend/
  src/
    server.js          Express server and MQTT subscriber
    config/db.js       PostgreSQL connection pool
    routes/            Sensor and dashboard API routes
  .env                 Local backend environment variables
frontend/
  src/main.js          Dashboard data loading and refresh logic
  src/style.css        Dashboard styles
  index.html           Dashboard markup
```

## Hardware

The firmware is configured for these ESP32 pins:

| Component | ESP32 pin |
|---|---|
| Ultrasonic trigger | GPIO 23 |
| Ultrasonic echo | GPIO 18 |
| Water sensor analog output | GPIO 34 |
| Buzzer | GPIO 25 |

Default tank settings in `arduino/hydrowatch.ino`:

- Tank height: 12.7 cm
- Warning threshold: 30%
- Critical threshold: 15%
- Publishing interval: 5 seconds

The buzzer remains off above 30%, beeps intermittently from 30% to 15%, and alarms faster at 15% or below.

## MQTT Message

The device publishes to:

```text
hydrowatch/tank/1/readings
```

Example payload:

```json
{
  "tank_id": 1,
  "distance_cm": 20.1,
  "water_level_cm": 45.6,
  "water_percentage": 56.8,
  "water_sensor_value": 2340
}
```

The backend subscribes to `hydrowatch/tank/+/readings`.

## PostgreSQL

Create a PostgreSQL database and the required tables before starting the backend. The application expects the following structure:

```sql
CREATE TABLE tanks (
  id INTEGER PRIMARY KEY,
  tank_name VARCHAR(100),
  location VARCHAR(150),
  capacity_cm NUMERIC,
  warning_level_cm NUMERIC,
  critical_level_cm NUMERIC
);

CREATE TABLE readings (
  id SERIAL PRIMARY KEY,
  tank_id INTEGER NOT NULL REFERENCES tanks(id),
  distance_cm NUMERIC NOT NULL,
  water_level_cm NUMERIC NOT NULL,
  water_percentage NUMERIC NOT NULL,
  water_sensor_value NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO tanks (
  id,
  tank_name,
  location,
  capacity_cm,
  warning_level_cm,
  critical_level_cm
) VALUES (
  1,
  'Main Water Tank',
  'Pump room',
  12.7,
  3.8,
  1.9
) ON CONFLICT (id) DO NOTHING;
```

The threshold values above are examples; configure the tank record to match the physical installation and firmware thresholds.

## Backend Environment

Configure `backend/.env` with the local broker and database settings:

```dotenv
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=waterlvl
DB_USER=postgres
DB_PASSWORD=your-postgresql-password
DB_SSL=false

MQTT_URL=mqtt://localhost:1883
MQTT_USERNAME=your-mqtt-backend-user
MQTT_PASSWORD=your-mqtt-backend-password
```

Environment values are excluded from Git by the repository `.gitignore`.

## Local Setup

### 1. Start PostgreSQL

Create the database and tables described above.

### 2. Start MQTT

Ensure a Mosquitto-compatible MQTT broker is running on port `1883` and create a backend user plus a separate ESP32 publishing user.

Example local credentials should be kept private and configured in:

- `backend/.env` for the Node.js subscriber
- `arduino/hydrowatch.ino` for the ESP32 publisher

### 3. Start the backend

```powershell
cd backend
npm install
npm run dev
```

The API runs at `http://localhost:3000`.

### 4. Start the dashboard

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

## ESP32 Setup

1. Open `arduino/hydrowatch.ino` in Arduino IDE or PlatformIO.
2. Install the `PubSubClient` library and the ESP32 board package.
3. Replace the Wi-Fi, MQTT broker, username, and password placeholders with the local network's values.
4. Set `TANK_HEIGHT_CM` and the warning/critical levels for the actual tank.
5. Confirm the component wiring matches the pin table.
6. Connect the ESP32, select the correct board and serial port, and upload the firmware.
7. Open the Serial Monitor at `115200` baud.

The ESP32 reconnects automatically to Wi-Fi and MQTT. Sensor readings are published every five seconds.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Backend status |
| `GET` | `/api/health` | API health check |
| `GET` | `/api/db-test` | PostgreSQL connectivity test |
| `POST` | `/api/readings` | Insert a reading directly through the API |
| `GET` | `/api/tanks` | Get all tanks with their latest readings |
| `GET` | `/api/tanks/:id/readings` | Get up to 50 recent readings for a tank |

Example direct API request:

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/readings" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"tank_id":1,"distance_cm":20.1,"water_level_cm":45.6,"water_percentage":56.8,"water_sensor_value":2340}'
```

## Dashboard

The dashboard:

- Refreshes automatically every five seconds
- Displays the latest water percentage, level, distance, and analog sensor value
- Shows a visual tank fill level
- Calculates Normal, Warning, Critical, or No Reading status
- Lists up to 50 recent readings

The frontend currently expects the backend at `http://localhost:3000/api`.

## Security

Do not commit real Wi-Fi passwords, MQTT passwords, or database passwords. Replace the sample credentials in local configuration and rotate any credentials that have already been committed to source control.