/*
 * ============================================================
 *  SPEED_SENSOR.H — Software Speed Estimation
 *  Train Unit (ESP32)
 *  
 *  Implements Phase 1 of Enterprise Specification:
 *  - Eliminates hardware wheel encoders
 *  - Uses 26-point PWM-to-Speed Look-Up Table (LUT)
 *  - Implements alpha-beta Kalman Filter
 * ============================================================
 */

#ifndef SPEED_SENSOR_H
#define SPEED_SENSOR_H

#include <Arduino.h>
#include "config.h"

// ─── State Variables ─────────────────────────────────────────
static float    speed_est_cmps = 0.0f;     // Current estimated speed (cm/s)
static float    accel_est_cms2 = 0.0f;     // Current estimated acceleration (cm/s^2)
static uint32_t speed_prev_time_ms = 0;    // Previous calculation time

// ─── Layer 1: PWM to Speed LUT ──────────────────────────────
// Maps PWM duty cycle (0-250, in steps of 10) to Speed (cm/s)
// This must be calibrated for the specific motors and weight!
static const float PWM_TO_SPEED_LUT[26] = {
    0.0,   // PWM 0
    0.0,   // PWM 10
    0.0,   // PWM 20
    0.0,   // PWM 30
    5.0,   // PWM 40  (Min speed to move)
    10.0,  // PWM 50
    15.0,  // PWM 60
    20.0,  // PWM 70
    25.0,  // PWM 80
    30.0,  // PWM 90
    35.0,  // PWM 100
    40.0,  // PWM 110
    45.0,  // PWM 120
    50.0,  // PWM 130
    55.0,  // PWM 140
    60.0,  // PWM 150
    65.0,  // PWM 160
    70.0,  // PWM 170
    75.0,  // PWM 180
    80.0,  // PWM 190
    85.0,  // PWM 200
    90.0,  // PWM 210
    95.0,  // PWM 220
    100.0, // PWM 230
    105.0, // PWM 240
    110.0  // PWM 250
};

// ═══════════════════════════════════════════════════════════════
//  Initialize Speed Estimator
// ═══════════════════════════════════════════════════════════════
void speed_init() {
    // NOTE: Motor current sensing removed — GPIO 35 conflicts with IR Sensor 2.
    // Speed estimation uses LUT + Alpha-Beta Kalman filter only.
    speed_prev_time_ms = millis();
    speed_est_cmps = 0.0f;
    accel_est_cms2 = 0.0f;
    Serial.println("[SPEED] Initialized — LUT + Kalman Filter (no current sense)");
}

// ═══════════════════════════════════════════════════════════════
//  Interpolate LUT
// ═══════════════════════════════════════════════════════════════
static float get_lut_speed(uint8_t pwm) {
    if (pwm >= 250) return PWM_TO_SPEED_LUT[25];
    
    uint8_t index = pwm / 10;
    uint8_t remainder = pwm % 10;
    
    float v1 = PWM_TO_SPEED_LUT[index];
    float v2 = PWM_TO_SPEED_LUT[index + 1];
    
    // Linear interpolation
    return v1 + ((v2 - v1) * (remainder / 10.0f));
}


// ═══════════════════════════════════════════════════════════════
//  Calculate Speed — Call every SPEED_UPDATE_RATE_HZ
//  Uses PWM LUT + Alpha-Beta Kalman filter for estimation
// ═══════════════════════════════════════════════════════════════
void speed_calculate(uint8_t current_pwm, int8_t direction) {
    uint32_t now = millis();
    uint32_t dt_ms = now - speed_prev_time_ms;
    
    if (dt_ms < (1000 / SPEED_UPDATE_RATE_HZ)) return;  // Not time yet
    
    float dt = dt_ms / 1000.0f; // Delta time in seconds
    
    // 1. Get speed estimate from PWM Look-Up Table
    float lut_speed = get_lut_speed(current_pwm);
    if (direction == DIR_REVERSE) {
        lut_speed = -lut_speed;
    } else if (direction == DIR_STOPPED) {
        lut_speed = 0.0f;
    }
    
    float measured_speed = lut_speed;

    // 2. Alpha-Beta Filter (Simplified Kalman)
    // Predict step
    float pred_speed = speed_est_cmps + (accel_est_cms2 * dt);
    
    // Update step
    float residual = measured_speed - pred_speed;
    
    // Alpha and Beta gains
    float alpha = 0.4f; // Weight given to measurement vs prediction
    float beta  = 0.05f; // Weight given to acceleration correction
    
    speed_est_cmps = pred_speed + (alpha * residual);
    accel_est_cms2 = accel_est_cms2 + (beta * (residual / dt));
    
    // Clamp to zero if very slow and PWM is 0
    if (current_pwm == 0 && abs(speed_est_cmps) < 2.0f) {
        speed_est_cmps = 0.0f;
        accel_est_cms2 = 0.0f;
    }
    
    speed_prev_time_ms = now;
}


// ═══════════════════════════════════════════════════════════════
//  Getters
// ═══════════════════════════════════════════════════════════════
int16_t  speed_getMmps()         { return (int16_t)(speed_est_cmps * 10.0f); }
float    speed_getCmps()         { return speed_est_cmps; }
float    speed_getAccelCms2()    { return accel_est_cms2; }

// Since encoder is removed, always true
bool     speed_isEncoderOK()     { return true; } 
uint32_t speed_getTotalPulses()  { return 0; } // Deprecated


// ═══════════════════════════════════════════════════════════════
//  Debug Print
// ═══════════════════════════════════════════════════════════════
void speed_debugPrint() {
    Serial.printf("[SPEED-EST] %.1f cm/s | Accel: %.1f cm/s2 (LUT+Kalman)\n",
                  speed_est_cmps, accel_est_cms2);
}

#endif // SPEED_SENSOR_H
