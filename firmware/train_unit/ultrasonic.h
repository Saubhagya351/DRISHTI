/*
 * ============================================================
 *  ULTRASONIC.H — HC-SR04 + SG90 Servo Sweep Module
 *  Train Unit (ESP32)
 *  
 *  Sweeps the ultrasonic sensor across -45° to +45° using
 *  a servo motor. Builds a distance map for obstacle detection
 *  at multiple angles. Uses moving average filtering.
 *  
 *  FIXED: Replaced blocking pulseIn() with interrupt-driven
 *         echo measurement. Replaced delay() with vTaskDelay().
 * ============================================================
 */

#ifndef ULTRASONIC_H
#define ULTRASONIC_H

#include "config.h"

// ─── Sweep Positions ────────────────────────────────────────
#define NUM_SWEEP_POSITIONS   5
static const int8_t SWEEP_ANGLES[NUM_SWEEP_POSITIONS] = { -45, -22, 0, 22, 45 };
static const uint8_t SERVO_POSITIONS[NUM_SWEEP_POSITIONS] = { 
    SERVO_CENTER - 45,
    SERVO_CENTER - 22,
    SERVO_CENTER,
    SERVO_CENTER + 22,
    SERVO_CENTER + 45
};

// ─── Moving Average Filter ──────────────────────────────────
#define ULTRA_AVG_SAMPLES   3
static uint16_t ultra_history[NUM_SWEEP_POSITIONS][ULTRA_AVG_SAMPLES] = {{0}};
static uint8_t  ultra_hist_idx[NUM_SWEEP_POSITIONS] = {0};

// ─── Interrupt-Driven Echo State ────────────────────────────
static volatile uint32_t echo_start_us = 0;
static volatile uint32_t echo_duration_us = 0;
static volatile bool     echo_ready = false;

// ─── State ───────────────────────────────────────────────────
static uint16_t ultra_distance_map[NUM_SWEEP_POSITIONS] = {0};
static uint16_t ultra_front_distance_mm = 0;
static int8_t   ultra_current_angle = 0;
static uint8_t  ultra_sweep_index = 0;
static int8_t   ultra_sweep_direction = 1;
static bool     ultra_obstacle_near = false;
static uint16_t ultra_min_distance_mm = 4000;


// ═══════════════════════════════════════════════════════════════
//  Echo Pin ISR — Measures pulse duration without blocking
// ═══════════════════════════════════════════════════════════════
void IRAM_ATTR echoISR() {
    if (digitalRead(PIN_ULTRA_ECHO) == HIGH) {
        echo_start_us = micros();
        echo_ready = false;
    } else {
        echo_duration_us = micros() - echo_start_us;
        echo_ready = true;
    }
}


// ═══════════════════════════════════════════════════════════════
//  Initialize Ultrasonic + Servo
// ═══════════════════════════════════════════════════════════════
void ultra_init() {
    pinMode(PIN_ULTRA_TRIG, OUTPUT);
    pinMode(PIN_ULTRA_ECHO, INPUT);
    digitalWrite(PIN_ULTRA_TRIG, LOW);
    
    attachInterrupt(digitalPinToInterrupt(PIN_ULTRA_ECHO), echoISR, CHANGE);
    
    ledcSetup(PWM_CHANNEL_SERVO, 50, 16);
    ledcAttachPin(PIN_SERVO, PWM_CHANNEL_SERVO);
    
    ultra_setServoAngle(SERVO_CENTER);
    vTaskDelay(pdMS_TO_TICKS(300));
    
    Serial.println("[ULTRA] Initialized — HC-SR04 (ISR) + SG90 servo sweep.");
}


// ═══════════════════════════════════════════════════════════════
//  Set Servo Angle (0–180 degrees)
// ═══════════════════════════════════════════════════════════════
void ultra_setServoAngle(uint8_t angle) {
    uint32_t pulse_us = map(angle, 0, 180, 500, 2400);
    uint32_t duty = (pulse_us * 65535) / 20000;
    ledcWrite(PWM_CHANNEL_SERVO, duty);
    ultra_current_angle = angle - SERVO_CENTER;
}


// ═══════════════════════════════════════════════════════════════
//  Trigger Ultrasonic Measurement (non-blocking)
// ═══════════════════════════════════════════════════════════════
void ultra_triggerMeasurement() {
    echo_ready = false;
    echo_duration_us = 0;
    
    digitalWrite(PIN_ULTRA_TRIG, LOW);
    delayMicroseconds(2);
    digitalWrite(PIN_ULTRA_TRIG, HIGH);
    delayMicroseconds(10);
    digitalWrite(PIN_ULTRA_TRIG, LOW);
}


// ═══════════════════════════════════════════════════════════════
//  Read Measurement Result
//  Returns distance in mm. Returns 4000 if out of range/timeout.
// ═══════════════════════════════════════════════════════════════
uint16_t ultra_readResult() {
    if (!echo_ready || echo_duration_us == 0) {
        return 4000;
    }
    uint16_t distance_mm = (uint16_t)(echo_duration_us * 0.1715f);
    return constrain(distance_mm, 20, 4000);
}


// ═══════════════════════════════════════════════════════════════
//  Moving Average Filter
// ═══════════════════════════════════════════════════════════════
static uint16_t ultra_applyFilter(uint8_t posIndex, uint16_t newValue) {
    ultra_history[posIndex][ultra_hist_idx[posIndex]] = newValue;
    ultra_hist_idx[posIndex] = (ultra_hist_idx[posIndex] + 1) % ULTRA_AVG_SAMPLES;
    
    uint32_t sum = 0;
    for (int i = 0; i < ULTRA_AVG_SAMPLES; i++) {
        sum += ultra_history[posIndex][i];
    }
    return (uint16_t)(sum / ULTRA_AVG_SAMPLES);
}


// ═══════════════════════════════════════════════════════════════
//  Sweep Step — Non-blocking servo + measurement cycle
//  Ping-pong: 0→1→2→3→4→3→2→1→0→1→...
// ═══════════════════════════════════════════════════════════════
void ultra_sweepStep() {
    ultra_setServoAngle(SERVO_POSITIONS[ultra_sweep_index]);
    vTaskDelay(pdMS_TO_TICKS(SERVO_SWEEP_MS));
    
    ultra_triggerMeasurement();
    vTaskDelay(pdMS_TO_TICKS(30));
    
    uint16_t raw_dist = ultra_readResult();
    uint16_t filtered_dist = ultra_applyFilter(ultra_sweep_index, raw_dist);
    ultra_distance_map[ultra_sweep_index] = filtered_dist;
    
    if (ultra_sweep_index == 2) {
        ultra_front_distance_mm = filtered_dist;
    }
    
    ultra_min_distance_mm = 4000;
    for (int i = 0; i < NUM_SWEEP_POSITIONS; i++) {
        if (ultra_distance_map[i] > 0 && ultra_distance_map[i] < ultra_min_distance_mm) {
            ultra_min_distance_mm = ultra_distance_map[i];
        }
    }
    
    ultra_obstacle_near = (ultra_min_distance_mm < EMERGENCY_DISTANCE_MM);
    
    ultra_sweep_index += ultra_sweep_direction;
    if (ultra_sweep_index >= NUM_SWEEP_POSITIONS) {
        ultra_sweep_index = NUM_SWEEP_POSITIONS - 2;
        ultra_sweep_direction = -1;
    } else if ((int8_t)ultra_sweep_index < 0) {
        ultra_sweep_index = 1;
        ultra_sweep_direction = 1;
    }
}


// ═══════════════════════════════════════════════════════════════
//  Quick Front Check (no sweep — straight ahead only)
// ═══════════════════════════════════════════════════════════════
uint16_t ultra_quickFrontCheck() {
    ultra_setServoAngle(SERVO_CENTER);
    vTaskDelay(pdMS_TO_TICKS(30));
    ultra_triggerMeasurement();
    vTaskDelay(pdMS_TO_TICKS(30));
    ultra_front_distance_mm = ultra_readResult();
    ultra_obstacle_near = (ultra_front_distance_mm < EMERGENCY_DISTANCE_MM);
    return ultra_front_distance_mm;
}


// ═══════════════════════════════════════════════════════════════
//  Getters
// ═══════════════════════════════════════════════════════════════
uint16_t ultra_getFrontDistance()  { return ultra_front_distance_mm; }
uint16_t ultra_getMinDistance()    { return ultra_min_distance_mm; }
int8_t   ultra_getCurrentAngle()  { return ultra_current_angle; }
bool     ultra_isObstacleNear()   { return ultra_obstacle_near; }

uint16_t ultra_getDistanceAt(uint8_t posIndex) {
    if (posIndex >= NUM_SWEEP_POSITIONS) return 4000;
    return ultra_distance_map[posIndex];
}


// ═══════════════════════════════════════════════════════════════
//  Debug: Print distance map
// ═══════════════════════════════════════════════════════════════
void ultra_debugPrint() {
    Serial.printf("[ULTRA] Distance Map: ");
    for (int i = 0; i < NUM_SWEEP_POSITIONS; i++) {
        Serial.printf("%+3d°:%4dmm  ", SWEEP_ANGLES[i], ultra_distance_map[i]);
    }
    Serial.printf("| Min: %dmm | Obstacle: %s\n", 
                  ultra_min_distance_mm,
                  ultra_obstacle_near ? "YES!" : "no");
}

#endif // ULTRASONIC_H
