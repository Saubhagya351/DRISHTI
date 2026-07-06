/*
 * ============================================================
 *  CONFIG.H — Train Unit Configuration
 *  ESP32 DevKit V1 Pin Assignments
 *  
 *  Change TRAIN_ID to TRAIN_ID_A or TRAIN_ID_B before flashing
 *  each train's ESP32.
 * ============================================================
 */

#ifndef CONFIG_H
#define CONFIG_H

#include "packet.h"

// ╔═══════════════════════════════════════════════════════════╗
// ║  >>> CHANGE THIS FOR EACH TRAIN <<<                      ║
// ║  Set to TRAIN_ID_A for Train A, TRAIN_ID_B for Train B   ║
// ╚═══════════════════════════════════════════════════════════╝
#define MY_TRAIN_ID   TRAIN_ID_A

// ─── NRF24L01+ (SPI + Control) ──────────────────────────────
#define PIN_NRF_CE     4      // Chip Enable
#define PIN_NRF_CSN    5      // Chip Select (SPI CS)
// SPI pins are hardware-default on ESP32:
// SCK  = GPIO 18
// MISO = GPIO 19
// MOSI = GPIO 23

// ─── L298N Motor Driver ─────────────────────────────────────
// Motor A (Left side wheels)
#define PIN_MOTOR_A_IN1   16
#define PIN_MOTOR_A_IN2   17
#define PIN_MOTOR_A_ENA   32    // PWM speed control

// Motor B (Right side wheels)
#define PIN_MOTOR_B_IN3   25
#define PIN_MOTOR_B_IN4   26
#define PIN_MOTOR_B_ENB   33    // PWM speed control

// PWM Configuration
#define PWM_FREQ          5000   // 5 kHz PWM frequency
#define PWM_RESOLUTION    8      // 8-bit (0–255)
#define PWM_CHANNEL_A     0      // LEDC channel for Motor A
#define PWM_CHANNEL_B     1      // LEDC channel for Motor B

// ─── HC-SR04 Ultrasonic Sensor ──────────────────────────────
#define PIN_ULTRA_TRIG    12
#define PIN_ULTRA_ECHO    14     // ⚠ Use voltage divider! (5V → 3.3V)

// ─── SG90 Servo (Ultrasonic sweep) ──────────────────────────
#define PIN_SERVO         13
#define SERVO_CENTER      90     // Center position (degrees)
#define SERVO_MIN_ANGLE   45     // Leftmost sweep angle
#define SERVO_MAX_ANGLE   135    // Rightmost sweep angle
#define SERVO_STEP        22     // Degrees per step
#define SERVO_SWEEP_MS    60     // Milliseconds pause at each position
#define PWM_CHANNEL_SERVO 2      // LEDC channel for servo

// ─── IR Sensors (Analog Read — Track Following) ─────────────
#define PIN_IR_1          34     // Left Outer    (ADC1_CH6)
#define PIN_IR_2          35     // Left Inner    (ADC1_CH7)
#define PIN_IR_3          36     // Right Inner   (ADC1_CH0 — VP)
#define PIN_IR_4          39     // Right Outer   (ADC1_CH3 — VN)

// IR Threshold: above = BLACK line, below = WHITE surface
// Calibrate this for your specific surface & sensors!
#define IR_BLACK_THRESHOLD  2500  // ADC value (12-bit: 0–4095)

// Track type detection
#define TRACK_DETECT_WINDOW_MS   2000  // Analyze transitions over 2 seconds
#define DASHED_TRANSITION_MIN    4     // Min transitions in window → dashed track
#define DASHED_TRANSITION_MAX    40    // Max (sanity check)

// ─── Software Speed Estimation (Kalman Filter + LUT) ────────
// NOTE: Motor current sensing removed — GPIO 35 shared with IR Sensor 2
#define KALMAN_PROCESS_NOISE    5.0f   // Q = 5 cm/s^2 (model uncertainty)
#define KALMAN_MEASURE_NOISE_1  2.0f   // R1 = 2 cm/s (PWM LUT uncertainty)
#define KALMAN_MEASURE_NOISE_2  1.0f   // R2 = 1 cm/s (IR transition rate uncertainty)
#define SPEED_UPDATE_RATE_HZ    100    // 10ms loop
#define SPEED_EMA_ALPHA         0.4f   // Smoothing factor

// ─── Buzzer & LEDs ──────────────────────────────────────────
#define PIN_BUZZER        15
#define PIN_LED_RED       21     // Alert / Danger
#define PIN_LED_GREEN     22     // Status OK / Normal

// ─── Safety Parameters ──────────────────────────────────────
#define EMERGENCY_DISTANCE_MM     150   // Local emergency brake (ultrasonic < 15cm)
#define WARNING_DISTANCE_MM       300   // Slow down warning (ultrasonic < 30cm)
#define COMM_TIMEOUT_MS           500   // Auto-brake if no tower response for 500ms
#define HEARTBEAT_INTERVAL_MS     100   // Send heartbeat every 100ms if idle

// ─── TDMA Timing ────────────────────────────────────────────
#define TDMA_CYCLE_MS         50    // Full TDMA cycle duration
#define TDMA_SLOT_TRAIN_A_MS  0     // Train A transmits at t=0
#define TDMA_SLOT_TRAIN_B_MS  25    // Train B transmits at t=25ms
// Guard time = 50 - 25 = 25ms (buffer for processing + clock drift)

// ─── Motor Speed Defaults ───────────────────────────────────
#define DEFAULT_SPEED_PWM     150   // Normal cruising PWM (0–255)
#define SLOW_SPEED_PWM        80    // Reduced speed when warning
#define MIN_SPEED_PWM         40    // Minimum PWM to move motors
#define SPEED_RAMP_STEP       5     // PWM increment per control cycle
#define MOTOR_CONTROL_MS      50    // Motor update interval

// ─── FreeRTOS Task Priorities ───────────────────────────────
#define TASK_PRIORITY_COLLISION 9     // Highest — prediction & evasion
#define TASK_PRIORITY_NET_TX    8     // Network Transmission
#define TASK_PRIORITY_NET_RX    8     // Network Reception
#define TASK_PRIORITY_MOTOR     7     // Motor & PID loop
#define TASK_PRIORITY_SENSOR    7     // Sensor fusion & Kalman filter
#define TASK_PRIORITY_SAFETY    6     // Watchdogs & failsafes
#define TASK_PRIORITY_LOGGING   5     // Lowest — EEPROM & telemetry

// ─── FreeRTOS Task Stack Sizes ──────────────────────────────
#define TASK_STACK_COLLISION    3072
#define TASK_STACK_NET_TX       3072
#define TASK_STACK_NET_RX       3072
#define TASK_STACK_MOTOR        2048
#define TASK_STACK_SENSOR       3072
#define TASK_STACK_SAFETY       2048
#define TASK_STACK_LOGGING      2048

// ─── Line Following PD Controller ──────────────────────────
#define LINE_KP               0.6f   // Proportional gain
#define LINE_KD               0.3f   // Derivative gain
#define LINE_BASE_SPEED       150    // Base PWM for line following

#endif // CONFIG_H
