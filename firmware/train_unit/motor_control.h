/*
 * ============================================================
 *  MOTOR_CONTROL.H — L298N Motor Driver Module
 *  Train Unit (ESP32)
 *  
 *  Differential drive with smooth acceleration/deceleration.
 *  Supports multi-level braking: coast, active, emergency.
 * ============================================================
 */

#ifndef MOTOR_CONTROL_H
#define MOTOR_CONTROL_H

#include "config.h"

// ─── Motor State ─────────────────────────────────────────────
static int16_t motor_current_pwm = 0;      // Current actual PWM
static int16_t motor_target_pwm = 0;       // Target PWM (ramped towards)
static uint8_t motor_direction = DIR_STOPPED;
static uint8_t motor_brake_state = BRAKE_NONE;
static bool    motor_emergency_active = false;

// ─── Differential Steering ──────────────────────────────────
static int16_t motor_steer_offset = 0;     // -255 to +255 (left negative, right positive)


// ═══════════════════════════════════════════════════════════════
//  Initialize Motor Driver Pins & PWM Channels
// ═══════════════════════════════════════════════════════════════
void motor_init() {
    // Direction pins
    pinMode(PIN_MOTOR_A_IN1, OUTPUT);
    pinMode(PIN_MOTOR_A_IN2, OUTPUT);
    pinMode(PIN_MOTOR_B_IN3, OUTPUT);
    pinMode(PIN_MOTOR_B_IN4, OUTPUT);
    
    // PWM channels for speed control (ESP32 LEDC)
    ledcSetup(PWM_CHANNEL_A, PWM_FREQ, PWM_RESOLUTION);
    ledcAttachPin(PIN_MOTOR_A_ENA, PWM_CHANNEL_A);
    
    ledcSetup(PWM_CHANNEL_B, PWM_FREQ, PWM_RESOLUTION);
    ledcAttachPin(PIN_MOTOR_B_ENB, PWM_CHANNEL_B);
    
    // Start stopped
    motor_stop();
    
    Serial.println("[MOTOR] Initialized — L298N ready.");
}


// ═══════════════════════════════════════════════════════════════
//  Low-Level: Set Motor A (Left) Direction + Speed
// ═══════════════════════════════════════════════════════════════
static void _setMotorA(int16_t speed) {
    speed = constrain(speed, -255, 255);
    
    if (speed > 0) {
        digitalWrite(PIN_MOTOR_A_IN1, HIGH);
        digitalWrite(PIN_MOTOR_A_IN2, LOW);
        ledcWrite(PWM_CHANNEL_A, speed);
    } else if (speed < 0) {
        digitalWrite(PIN_MOTOR_A_IN1, LOW);
        digitalWrite(PIN_MOTOR_A_IN2, HIGH);
        ledcWrite(PWM_CHANNEL_A, -speed);
    } else {
        digitalWrite(PIN_MOTOR_A_IN1, LOW);
        digitalWrite(PIN_MOTOR_A_IN2, LOW);
        ledcWrite(PWM_CHANNEL_A, 0);
    }
}

// ═══════════════════════════════════════════════════════════════
//  Low-Level: Set Motor B (Right) Direction + Speed
// ═══════════════════════════════════════════════════════════════
static void _setMotorB(int16_t speed) {
    speed = constrain(speed, -255, 255);
    
    if (speed > 0) {
        digitalWrite(PIN_MOTOR_B_IN3, HIGH);
        digitalWrite(PIN_MOTOR_B_IN4, LOW);
        ledcWrite(PWM_CHANNEL_B, speed);
    } else if (speed < 0) {
        digitalWrite(PIN_MOTOR_B_IN3, LOW);
        digitalWrite(PIN_MOTOR_B_IN4, HIGH);
        ledcWrite(PWM_CHANNEL_B, -speed);
    } else {
        digitalWrite(PIN_MOTOR_B_IN3, LOW);
        digitalWrite(PIN_MOTOR_B_IN4, LOW);
        ledcWrite(PWM_CHANNEL_B, 0);
    }
}


// ═══════════════════════════════════════════════════════════════
//  Set Target Speed (will ramp smoothly)
// ═══════════════════════════════════════════════════════════════
void motor_setSpeed(int16_t pwm) {
    if (motor_emergency_active) return;  // Ignore during emergency
    
    motor_target_pwm = constrain(pwm, -255, 255);
    motor_brake_state = BRAKE_NONE;
    
    if (pwm > 0)      motor_direction = DIR_FORWARD;
    else if (pwm < 0)  motor_direction = DIR_REVERSE;
    else               motor_direction = DIR_STOPPED;
}

// ═══════════════════════════════════════════════════════════════
//  Set Steering Offset (for line following)
//  offset: -100 (turn left) to +100 (turn right)
// ═══════════════════════════════════════════════════════════════
void motor_setSteer(int16_t offset) {
    motor_steer_offset = constrain(offset, -200, 200);
}

// ═══════════════════════════════════════════════════════════════
//  Stop Motors (Coast — free rolling)
// ═══════════════════════════════════════════════════════════════
void motor_stop() {
    motor_target_pwm = 0;
    motor_current_pwm = 0;
    motor_direction = DIR_STOPPED;
    motor_brake_state = BRAKE_COAST;
    _setMotorA(0);
    _setMotorB(0);
}

// ═══════════════════════════════════════════════════════════════
//  Active Brake (short motor terminals — strong braking)
// ═══════════════════════════════════════════════════════════════
void motor_brake() {
    motor_target_pwm = 0;
    motor_current_pwm = 0;
    motor_brake_state = BRAKE_ACTIVE;
    
    // Short both motor terminals (HIGH-HIGH = active brake on L298N)
    digitalWrite(PIN_MOTOR_A_IN1, HIGH);
    digitalWrite(PIN_MOTOR_A_IN2, HIGH);
    ledcWrite(PWM_CHANNEL_A, 255);
    
    digitalWrite(PIN_MOTOR_B_IN3, HIGH);
    digitalWrite(PIN_MOTOR_B_IN4, HIGH);
    ledcWrite(PWM_CHANNEL_B, 255);
}

// ═══════════════════════════════════════════════════════════════
//  Emergency Brake — Immediate full stop + brief reverse pulse
// ═══════════════════════════════════════════════════════════════
void motor_emergencyBrake() {
    motor_emergency_active = true;
    motor_target_pwm = 0;
    motor_brake_state = BRAKE_EMERGENCY;
    motor_direction = DIR_STOPPED;
    
    // Brief reverse pulse to counteract momentum (50ms)
    if (motor_current_pwm > 0) {
        _setMotorA(-120);
        _setMotorB(-120);
    } else if (motor_current_pwm < 0) {
        _setMotorA(120);
        _setMotorB(120);
    }
    vTaskDelay(pdMS_TO_TICKS(50));  // Short non-blocking pause — yields to other RTOS tasks
    
    // Now fully stop
    motor_current_pwm = 0;
    motor_brake();
    
    Serial.println("[MOTOR] *** EMERGENCY BRAKE ACTIVATED ***");
}

// ═══════════════════════════════════════════════════════════════
//  Release Emergency Brake (allow normal control again)
// ═══════════════════════════════════════════════════════════════
void motor_releaseEmergency() {
    motor_emergency_active = false;
    motor_brake_state = BRAKE_NONE;
    motor_stop();
    Serial.println("[MOTOR] Emergency brake released.");
}

// ═══════════════════════════════════════════════════════════════
//  Update Loop — Call this every MOTOR_CONTROL_MS
//  Handles smooth acceleration/deceleration (ramping)
// ═══════════════════════════════════════════════════════════════
void motor_update() {
    if (motor_emergency_active) return;
    
    // ── Smooth ramping toward target PWM ──
    if (motor_current_pwm < motor_target_pwm) {
        motor_current_pwm += SPEED_RAMP_STEP;
        if (motor_current_pwm > motor_target_pwm) 
            motor_current_pwm = motor_target_pwm;
    } else if (motor_current_pwm > motor_target_pwm) {
        motor_current_pwm -= SPEED_RAMP_STEP;
        if (motor_current_pwm < motor_target_pwm)
            motor_current_pwm = motor_target_pwm;
    }
    
    // ── Apply differential steering ──
    int16_t leftSpeed  = motor_current_pwm - motor_steer_offset;
    int16_t rightSpeed = motor_current_pwm + motor_steer_offset;
    
    // Clamp
    leftSpeed  = constrain(leftSpeed, -255, 255);
    rightSpeed = constrain(rightSpeed, -255, 255);
    
    // ── Apply to motors ──
    _setMotorA(leftSpeed);
    _setMotorB(rightSpeed);
}


// ═══════════════════════════════════════════════════════════════
//  Getters for packet building
// ═══════════════════════════════════════════════════════════════
uint8_t motor_getCurrentPWM()     { return abs(motor_current_pwm); }
uint8_t motor_getDirection()      { return motor_direction; }
uint8_t motor_getBrakeState()     { return motor_brake_state; }
bool    motor_isEmergencyActive() { return motor_emergency_active; }

#endif // MOTOR_CONTROL_H
