
#include <WiFi.h>
#include <PubSubClient.h>

// =====================================
// WIFI CONFIGURATION
// =====================================
const char* WIFI_SSID = "a-e-i-o-u";
const char* WIFI_PASSWORD = "Gotohell!!1127";

// =====================================
// MQTT CONFIGURATION
// =====================================
const char* MQTT_SERVER = "192.168.1.37";
const int MQTT_PORT = 1883;

const char* MQTT_USERNAME = "hydrowatch_device";
const char* MQTT_PASSWORD = "hydrowatch";

const char* MQTT_TOPIC = "hydrowatch/tank/1/readings";

// =====================================
// ESP32 PIN CONFIGURATION
// =====================================
#define TRIG_PIN 23
#define ECHO_PIN 18
#define WATER_SENSOR_PIN 34
#define BUZZER_PIN 25

// =====================================
// TANK CONFIGURATION
// =====================================
const float TANK_HEIGHT_CM = 12.7;

// Initial warning thresholds
const float WARNING_LEVEL = 30.0;
const float CRITICAL_LEVEL = 15.0;

// Send readings every 5 seconds
const unsigned long PUBLISH_INTERVAL = 5000;

WiFiClient espClient;
PubSubClient mqttClient(espClient);

unsigned long lastPublish = 0;

// =====================================
// WIFI CONNECTION
// =====================================
void connectWiFi() {

    Serial.print("Connecting to WiFi");

    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }

    Serial.println();
    Serial.println("WiFi connected!");
    Serial.print("ESP32 IP: ");
    Serial.println(WiFi.localIP());
}

// =====================================
// MQTT CONNECTION
// =====================================
void connectMQTT() {

    while (!mqttClient.connected()) {

        Serial.print("Connecting to MQTT...");

        String clientId = "HydroWatch-ESP32-" +
                          String((uint32_t)ESP.getEfuseMac(), HEX);

        if (mqttClient.connect(
            clientId.c_str(),
            MQTT_USERNAME,
            MQTT_PASSWORD
        )) {

            Serial.println("connected!");

        } else {

            Serial.print("Failed, state: ");
            Serial.println(mqttClient.state());

            delay(3000);
        }
    }
}

// =====================================
// READ ULTRASONIC SENSOR
// =====================================
float readDistance() {

    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);

    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    unsigned long duration = pulseIn(
        ECHO_PIN,
        HIGH,
        30000
    );

    if (duration == 0) {
        return -1;
    }

    float distance = duration * 0.0343 / 2.0;

    return distance;
}

// =====================================
// READ WATER SENSOR
// =====================================
int readWaterSensor() {

    return analogRead(WATER_SENSOR_PIN);
}

// =====================================
// BUZZER CONTROL
// =====================================
void updateBuzzer(float percentage) {

    unsigned long cycle = millis();

    if (percentage <= CRITICAL_LEVEL) {

        // Critical: faster repeating alarm
        digitalWrite(
            BUZZER_PIN,
            (cycle % 400 < 200) ? HIGH : LOW
        );

    } else if (percentage <= WARNING_LEVEL) {

        // Warning: slower intermittent beep
        digitalWrite(
            BUZZER_PIN,
            (cycle % 1000 < 150) ? HIGH : LOW
        );

    } else {

        // Normal: buzzer OFF
        digitalWrite(BUZZER_PIN, LOW);
    }
}

// =====================================
// CALCULATE WATER LEVEL
// =====================================
float calculateWaterLevel(float distance) {

    float level = TANK_HEIGHT_CM - distance;

    if (level < 0) {
        level = 0;
    }

    if (level > TANK_HEIGHT_CM) {
        level = TANK_HEIGHT_CM;
    }

    return level;
}

// =====================================
// PUBLISH SENSOR DATA
// =====================================
void publishSensorData() {

    float distance = readDistance();

    if (distance < 0) {

        Serial.println("Ultrasonic sensor: No valid reading");
        digitalWrite(BUZZER_PIN, LOW);
        return;
    }

    int waterSensorValue = readWaterSensor();

    float waterLevel = calculateWaterLevel(distance);

    float waterPercentage =
        (waterLevel / TANK_HEIGHT_CM) * 100.0;

    updateBuzzer(waterPercentage);

    char payload[200];

    snprintf(
        payload,
        sizeof(payload),
        "{\"tank_id\":1,"
        "\"distance_cm\":%.2f,"
        "\"water_level_cm\":%.2f,"
        "\"water_percentage\":%.2f,"
        "\"water_sensor_value\":%d}",
        distance,
        waterLevel,
        waterPercentage,
        waterSensorValue
    );

    Serial.println("----------------------------");
    Serial.print("Distance: ");
    Serial.print(distance);
    Serial.println(" cm");

    Serial.print("Water Level: ");
    Serial.print(waterLevel);
    Serial.println(" cm");

    Serial.print("Water Percentage: ");
    Serial.print(waterPercentage);
    Serial.println("%");

    Serial.print("Water Sensor Value: ");
    Serial.println(waterSensorValue);

    Serial.print("MQTT Message: ");
    Serial.println(payload);

    if (mqttClient.publish(MQTT_TOPIC, payload)) {

        Serial.println("MQTT publish successful!");

    } else {

        Serial.println("MQTT publish failed!");
    }

    Serial.println("----------------------------");
}

// =====================================
// SETUP
// =====================================
void setup() {

    Serial.begin(115200);

    pinMode(TRIG_PIN, OUTPUT);
    pinMode(ECHO_PIN, INPUT);
    pinMode(BUZZER_PIN, OUTPUT);

    digitalWrite(BUZZER_PIN, LOW);

    analogReadResolution(12);

    connectWiFi();

    mqttClient.setServer(
        MQTT_SERVER,
        MQTT_PORT
    );

    mqttClient.setBufferSize(256);

    connectMQTT();

    Serial.println("HydroWatch ESP32 is ready!");
}

// =====================================
// MAIN LOOP
// =====================================
void loop() {

    if (WiFi.status() != WL_CONNECTED) {
        connectWiFi();
    }

    if (!mqttClient.connected()) {
        connectMQTT();
    }

    mqttClient.loop();

    if (millis() - lastPublish >= PUBLISH_INTERVAL) {

        lastPublish = millis();

        publishSensorData();
    }

    // Keep buzzer behavior updated
    // using the latest calculated percentage.
}
