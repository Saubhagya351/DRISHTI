/*
 * ============================================================
 *  CONFIG.H — Central Tower Configuration
 *  NodeMCU ESP8266 Pin Assignments
 *  
 *  Single NRF24L01+ with dual-pipe reception
 *  (Pipe 1 = Train A, Pipe 2 = Train B)
 * ============================================================
 */

#ifndef TOWER_CONFIG_H
#define TOWER_CONFIG_H

#include "packet.h"

// ─── NodeMCU NRF24L01+ Pins ─────────────────────────────────
// ESP8266 Hardware SPI:
//   SCK  = GPIO14 (D5)
//   MISO = GPIO12 (D6)
//   MOSI = GPIO13 (D7)

#define PIN_NRF_CE     4     // D2 (GPIO4)  — Chip Enable
#define PIN_NRF_CSN    5     // D1 (GPIO5)  — Chip Select

// ─── Status Indicators ──────────────────────────────────────
#define PIN_BUZZER     0     // D3 (GPIO0)  — Alert buzzer (careful: boot pin)
#define PIN_LED_RED    2     // D4 (GPIO2)  — Built-in LED (active LOW on NodeMCU)
// Note: NodeMCU built-in LED on GPIO2 is active LOW (LOW = ON)

// ─── Serial Dashboard ───────────────────────────────────────
#define SERIAL_BAUD_RATE    115200   // USB serial to laptop
#define DASHBOARD_UPDATE_MS 100      // Send JSON every 100ms (10Hz)

// ─── Collision Detection Parameters ─────────────────────────
// Safety margins (all in mm)
#define COLLISION_EMERGENCY_DIST_MM   200    // < 20cm = EMERGENCY BRAKE
#define COLLISION_DANGER_DIST_MM      500    // < 50cm = DANGER (slow down hard)
#define COLLISION_CAUTION_DIST_MM     1000   // < 100cm = CAUTION (reduce speed)

// Time-To-Collision thresholds (in ms)
#define TTC_EMERGENCY_MS   1000   // < 1 second = EMERGENCY
#define TTC_DANGER_MS      2500   // < 2.5 seconds = DANGER
#define TTC_CAUTION_MS     5000   // < 5 seconds = CAUTION

// Braking deceleration estimate (mm/s²)
// Calibrate this by measuring how fast your trains actually stop!
#define BRAKE_DECELERATION_MMPS2    500    // ~50 cm/s² deceleration

// ─── Communication Health ───────────────────────────────────
#define COMM_TIMEOUT_TRAIN_MS   500    // Declare train "lost" after 500ms silence
#define MAX_MISSED_PACKETS      5      // Consecutive misses before emergency

// ─── Clock Sync ─────────────────────────────────────────────
#define CLOCK_SYNC_INTERVAL_MS  1000   // Send sync pulse every 1 second

// ─── Track Zone Configuration ───────────────────────────────
// Track types detected by each train's IR sensors
// If both trains report same track type = SAME TRACK = HIGH RISK
// If different track types = DIFFERENT TRACKS = lower risk (but still monitor)
#define SAME_TRACK_RISK_MULTIPLIER   3.0f    // Increase alert sensitivity
#define DIFF_TRACK_RISK_MULTIPLIER   0.5f    // Reduce alert sensitivity

// ─── NRF Reliability ────────────────────────────────────────
#define NRF_RETRY_DELAY    5      // 5 × 250µs = 1250µs between retries
#define NRF_RETRY_COUNT    10     // Max 10 retries per packet

#endif // TOWER_CONFIG_H
