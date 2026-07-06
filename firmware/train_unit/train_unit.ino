/*
 * ════════════════════════════════════════════════════════════════
 *  TRAIN ANTI-COLLISION SYSTEM — TRAIN UNIT FIRMWARE
 *  Enterprise Specification Phase 2
 *  
 *  Architecture: FreeRTOS Dual-Core Deterministic Priority
 *    Core 0: Network TX/RX, Collision Prediction
 *    Core 1: Sensor Fusion, Motor Control, Safety, Logging
 *  
 *  CHANGES from Phase 1:
 *  - Added Manual/Auto mode support
 *  - Fixed off-track reset bug
 *  - Added ESP32 hardware watchdog timer
 *  - Added manual command timeout safety
 * ════════════════════════════════════════════════════════════════
 */

#include <Arduino.h>
#include <SPI.h>
#include <RF24.h>
#include <esp_task_wdt.h>

// ── Project Modules ──
#include "config.h"
#include "packet.h"
#include "nrf_comm.h"
#include "motor_control.h"
#include "ir_sensors.h"
#include "ultrasonic.h"
#include "speed_sensor.h"

// ═══════════════════════════════════════════════════════════════
//  GLOBAL STATE
// ═══════════════════════════════════════════════════════════════
static TelemetryPacket_t telemetryPacket;
static CommandPacket_t   incomingCommand;
static uint8_t           currentAlertLevel = 0;
static bool              systemRunning = false;

// ── Manual/Auto Mode State ──
static volatile uint8_t  operatingMode = MODE_AUTO;
static volatile int16_t  manualSpeedPWM = 0;
static volatile uint8_t  manualDirection = DIR_FORWARD;
static volatile uint32_t lastManualCmdTime = 0;
#define MANUAL_CMD_TIMEOUT_MS  2000  // Auto-stop if no manual command in 2s

// ═══════════════════════════════════════════════════════════════
//  TASK 1: COLLISION PREDICTION (Prio 9)
//  Local TTC estimation and immediate evasion triggers
//  ALWAYS ACTIVE regardless of operating mode
// ═══════════════════════════════════════════════════════════════
void taskCollisionPrediction(void* pvParameters) {
    esp_task_wdt_add(NULL);  // Register with watchdog
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xFrequency = pdMS_TO_TICKS(10); // 100Hz
    
    while(true) {
        esp_task_wdt_reset();  // Feed watchdog
        
        float distance = ultra_getFrontDistance() / 10.0f; // mm to cm
        float speed = speed_getCmps();
        
        // Simple TTC (Time to Collision) calculation locally
        float ttc = 999.0f;
        if (speed > 0 && distance < 200.0f) {
            ttc = distance / speed;
        }
        
        if (ttc < 1.0f && !motor_isEmergencyActive()) {
            Serial.printf("[COLLISION-PRED] TTC %.1fs! LOCAL EMERGENCY BRAKE!\n", ttc);
            motor_emergencyBrake();
        }
        
        vTaskDelayUntil(&xLastWakeTime, xFrequency);
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 2: NETWORK TX (Prio 8)
//  Transmits Telemetry packets using TDMA slotting
// ═══════════════════════════════════════════════════════════════
void taskNetworkTX(void* pvParameters) {
    TickType_t xLastWakeTime = xTaskGetTickCount();
    
    while(true) {
        // Build Telemetry Packet
        telemetryPacket.speed_cm_s = speed_getMmps() / 10;
        telemetryPacket.direction = motor_getDirection();
        telemetryPacket.distance_cm = ultra_getFrontDistance() / 10;
        telemetryPacket.track_state = ir_getTrackType();
        telemetryPacket.motor_pwm = motor_getCurrentPWM();
        telemetryPacket.battery_voltage_dv = 74; // Dummy 7.4V
        telemetryPacket.acceleration_cms2 = speed_getAccelCms2();
        telemetryPacket.ttc_seconds = 999.0f;
        
        // Send using TDMA slot timing (managed inside nrf_sendTelemetry)
        nrf_sendTelemetry(&telemetryPacket);
        
        vTaskDelayUntil(&xLastWakeTime, pdMS_TO_TICKS(TDMA_CYCLE_MS));
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 3: NETWORK RX (Prio 8)
//  Processes commands pulled from NRF ACK payloads
// ═══════════════════════════════════════════════════════════════
void taskNetworkRX(void* pvParameters) {
    while(true) {
        if (nrf_getLatestCommand(&incomingCommand)) {
            switch (incomingCommand.command_type) {
                case CMD_EMERGENCY_BRAKE:
                    // Safety override — works in ANY mode
                    motor_emergencyBrake();
                    break;
                    
                case CMD_SLOW:
                    if (operatingMode == MODE_AUTO) {
                        motor_setSpeed(incomingCommand.param_1);
                    }
                    break;
                    
                case CMD_SPEED_SET:
                    if (operatingMode == MODE_AUTO) {
                        motor_releaseEmergency();
                        motor_setSpeed(incomingCommand.param_1);
                    }
                    break;
                    
                case CMD_STOP:
                    motor_stop();
                    break;
                    
                case CMD_MODE_SET:
                    // Switch operating mode
                    if (incomingCommand.param_1 == MODE_MANUAL) {
                        operatingMode = MODE_MANUAL;
                        manualSpeedPWM = motor_getCurrentPWM();  // Start at current speed
                        manualDirection = motor_getDirection();
                        lastManualCmdTime = millis();
                        Serial.println("[MODE] Switched to MANUAL");
                    } else {
                        operatingMode = MODE_AUTO;
                        motor_setSpeed(DEFAULT_SPEED_PWM);
                        Serial.println("[MODE] Switched to AUTO");
                    }
                    break;
                    
                case CMD_MANUAL_SPEED:
                    // Manual speed control from dashboard
                    if (operatingMode == MODE_MANUAL) {
                        manualSpeedPWM = incomingCommand.param_1;
                        manualDirection = incomingCommand.param_2;
                        lastManualCmdTime = millis();
                        
                        if (!motor_isEmergencyActive()) {
                            int16_t pwm = (int16_t)manualSpeedPWM;
                            if (manualDirection == DIR_REVERSE) pwm = -pwm;
                            else if (manualDirection == DIR_STOPPED) pwm = 0;
                            motor_setSpeed(pwm);
                        }
                    }
                    break;
            }
        }
        vTaskDelay(pdMS_TO_TICKS(10));
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 4: MOTOR CONTROL (Prio 7)
//  Applies PWM ramping and steering correction
//  IR steering is ALWAYS active (both modes) for safety
// ═══════════════════════════════════════════════════════════════
void taskMotorControl(void* pvParameters) {
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xFrequency = pdMS_TO_TICKS(MOTOR_CONTROL_MS);
    
    while(true) {
        // IR line-following steering is ALWAYS active in both modes
        // This prevents derailment even during manual speed control
        int16_t steer = ir_calculateSteering();
        if (!motor_isEmergencyActive()) {
            motor_setSteer(steer);
        }
        motor_update();
        vTaskDelayUntil(&xLastWakeTime, xFrequency);
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 5: SENSOR FUSION (Prio 7)
//  Kalman filter updates and polling raw sensors
// ═══════════════════════════════════════════════════════════════
void taskSensorFusion(void* pvParameters) {
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xFrequency = pdMS_TO_TICKS(1000 / SPEED_UPDATE_RATE_HZ);
    
    while(true) {
        ir_read();
        ultra_sweepStep();
        
        // Feed into Kalman filter speed estimator
        speed_calculate(motor_getCurrentPWM(), motor_getDirection());
        
        vTaskDelayUntil(&xLastWakeTime, xFrequency);
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 6: SAFETY MONITOR (Prio 6)
//  Watchdogs for comm loss, off-track, and manual timeout
//  ALWAYS ACTIVE regardless of mode
// ═══════════════════════════════════════════════════════════════
void taskSafetyMonitor(void* pvParameters) {
    esp_task_wdt_add(NULL);  // Register with watchdog
    uint32_t offTrackStart = 0;  // Moved outside loop for proper reset
    
    while(true) {
        esp_task_wdt_reset();  // Feed watchdog
        
        // ── Communication Loss Watchdog ──
        if (!nrf_isTowerConnected() && !motor_isEmergencyActive()) {
            Serial.println("[SAFETY] Comm timeout -> EMERGENCY BRAKE");
            motor_emergencyBrake();
        }
        
        // ── Off-Track Detection (FIXED: now resets when back on track) ──
        if (!ir_isOnTrack()) {
            if (offTrackStart == 0) offTrackStart = millis();
            if (millis() - offTrackStart > 500 && !motor_isEmergencyActive()) {
                Serial.println("[SAFETY] Off-track timeout -> MOTOR STOP");
                motor_stop();
            }
        } else {
            offTrackStart = 0;  // FIXED: Reset when train returns to track
        }
        
        // ── Manual Mode Timeout Watchdog ──
        // If in manual mode and no command received for 2 seconds,
        // auto-stop to prevent runaway trains on connection loss
        if (operatingMode == MODE_MANUAL) {
            if (millis() - lastManualCmdTime > MANUAL_CMD_TIMEOUT_MS) {
                if (!motor_isEmergencyActive() && motor_getCurrentPWM() > 0) {
                    Serial.println("[SAFETY] Manual cmd timeout -> AUTO STOP");
                    motor_stop();
                }
            }
        }
        
        vTaskDelay(pdMS_TO_TICKS(50));
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK 7: LOGGING (Prio 5)
//  Telemetry output and status
// ═══════════════════════════════════════════════════════════════
void taskLogging(void* pvParameters) {
    while(true) {
        Serial.printf("[LOG] Mode:%s | Speed: %.1f cm/s | Accel: %.1f cm/s2 | Dist: %d mm\n",
            operatingMode == MODE_MANUAL ? "MANUAL" : "AUTO",
            speed_getCmps(), speed_getAccelCms2(), ultra_getFrontDistance());
        vTaskDelay(pdMS_TO_TICKS(1000)); // Log 1Hz
    }
}

// ═══════════════════════════════════════════════════════════════
//  SETUP
// ═══════════════════════════════════════════════════════════════
void setup() {
    Serial.begin(115200);
    delay(1000);
    
    // ── Initialize ESP32 Hardware Watchdog (5 second timeout) ──
    esp_task_wdt_init(5, true);  // 5s timeout, panic on expire (auto-reset)
    
    motor_init();
    ir_init();
    ultra_init();
    speed_init();
    nrf_init();
    
    // ── CORE 0 TASKS (Network + Collision) ──
    xTaskCreatePinnedToCore(taskCollisionPrediction, "Collision", TASK_STACK_COLLISION, NULL, TASK_PRIORITY_COLLISION, NULL, 0);
    xTaskCreatePinnedToCore(taskNetworkTX, "NetTX", TASK_STACK_NET_TX, NULL, TASK_PRIORITY_NET_TX, NULL, 0);
    xTaskCreatePinnedToCore(taskNetworkRX, "NetRX", TASK_STACK_NET_RX, NULL, TASK_PRIORITY_NET_RX, NULL, 0);
    
    // ── CORE 1 TASKS (Sensors + Motors + Safety) ──
    xTaskCreatePinnedToCore(taskMotorControl, "Motor", TASK_STACK_MOTOR, NULL, TASK_PRIORITY_MOTOR, NULL, 1);
    xTaskCreatePinnedToCore(taskSensorFusion, "Sensor", TASK_STACK_SENSOR, NULL, TASK_PRIORITY_SENSOR, NULL, 1);
    xTaskCreatePinnedToCore(taskSafetyMonitor, "Safety", TASK_STACK_SAFETY, NULL, TASK_PRIORITY_SAFETY, NULL, 1);
    xTaskCreatePinnedToCore(taskLogging, "Log", TASK_STACK_LOGGING, NULL, TASK_PRIORITY_LOGGING, NULL, 1);
    
    // Start in AUTO mode at default speed
    operatingMode = MODE_AUTO;
    motor_setSpeed(DEFAULT_SPEED_PWM);
    
    Serial.println("[SYSTEM] Train unit ready. Mode: AUTO");
}

void loop() {
    vTaskDelay(portMAX_DELAY);
}
