/*
 * ============================================================
 *  IR_SENSORS.H — IR Line Follower & Track Detection Module
 *  Train Unit (ESP32)
 *  
 *  Features:
 *  - 4-sensor weighted line position calculation
 *  - PD controller output for steering
 *  - Track type detection: SOLID vs DASHED (B&W)
 *  - Off-track detection
 * ============================================================
 */

#ifndef IR_SENSORS_H
#define IR_SENSORS_H

#include "config.h"

// ─── Sensor Weights for Position Calculation ─────────────────
// IR1 (left outer) = -3, IR2 (left inner) = -1
// IR3 (right inner) = +1, IR4 (right outer) = +3
static const int8_t IR_WEIGHTS[4] = { -3, -1, 1, 3 };

// ─── State Variables ─────────────────────────────────────────
static uint16_t ir_raw[4] = {0};         // Raw ADC values (0–4095)
static bool     ir_digital[4] = {false}; // true = ON BLACK LINE
static int8_t   ir_line_position = 0;    // -100 to +100
static uint8_t  ir_pattern = 0;          // 4-bit bitmask
static bool     ir_on_track = true;      // Any sensor sees the line?
static int8_t   ir_last_known_pos = 0;   // Last valid position (for recovery)

// ─── Track Type Detection ────────────────────────────────────
static uint8_t  ir_track_type = TRACK_UNKNOWN;
static uint16_t ir_transition_count = 0;     // Black↔White transitions in window
static bool     ir_prev_any_black = false;   // Previous reading had black
static uint32_t ir_track_window_start = 0;   // Window timer

// ─── PD Controller ───────────────────────────────────────────
static float    ir_prev_error = 0.0f;
static int16_t  ir_steer_output = 0;         // -200 to +200


// ═══════════════════════════════════════════════════════════════
//  Initialize IR Sensor Pins
// ═══════════════════════════════════════════════════════════════
void ir_init() {
    // ESP32 ADC1 channels — pins 34, 35, 36, 39 are input-only
    pinMode(PIN_IR_1, INPUT);
    pinMode(PIN_IR_2, INPUT);
    pinMode(PIN_IR_3, INPUT);
    pinMode(PIN_IR_4, INPUT);
    
    // Set ADC resolution to 12-bit (0–4095)
    analogReadResolution(12);
    
    // Wider attenuation for full voltage range
    analogSetAttenuation(ADC_11db);
    
    ir_track_window_start = millis();
    
    Serial.println("[IR] Initialized — 4 sensors, 12-bit ADC.");
}


// ═══════════════════════════════════════════════════════════════
//  Read All 4 IR Sensors
//  Call this every ~10–20ms for responsive line following
// ═══════════════════════════════════════════════════════════════
void ir_read() {
    // ── Read raw ADC values ──
    ir_raw[0] = analogRead(PIN_IR_1);
    ir_raw[1] = analogRead(PIN_IR_2);
    ir_raw[2] = analogRead(PIN_IR_3);
    ir_raw[3] = analogRead(PIN_IR_4);
    
    // ── Convert to digital (black/white) ──
    ir_pattern = 0;
    bool any_black = false;
    
    for (int i = 0; i < 4; i++) {
        ir_digital[i] = (ir_raw[i] > IR_BLACK_THRESHOLD);
        if (ir_digital[i]) {
            ir_pattern |= (1 << i);
            any_black = true;
        }
    }
    
    // ── Track On/Off Detection ──
    ir_on_track = any_black;
    
    // ── Weighted Position Calculation ──
    // Range: -100 (far left) to +100 (far right), 0 = centered
    if (any_black) {
        int32_t weighted_sum = 0;
        int32_t active_count = 0;
        
        for (int i = 0; i < 4; i++) {
            if (ir_digital[i]) {
                weighted_sum += IR_WEIGHTS[i] * 100;  // Scale up
                active_count++;
            }
        }
        
        if (active_count > 0) {
            ir_line_position = (int8_t)(weighted_sum / (active_count * 3));  // Normalize to ±100
        }
        ir_last_known_pos = ir_line_position;
    } else {
        // Off track — use last known position to recover
        // If was on left, steer harder left to find line (and vice versa)
        ir_line_position = (ir_last_known_pos > 0) ? 100 : -100;
    }
    
    // ── Track Type Detection (Solid vs Dashed) ──
    // Count transitions from black→white or white→black
    if (any_black != ir_prev_any_black) {
        ir_transition_count++;
    }
    ir_prev_any_black = any_black;
    
    // Evaluate track type every TRACK_DETECT_WINDOW_MS
    uint32_t now = millis();
    if (now - ir_track_window_start >= TRACK_DETECT_WINDOW_MS) {
        if (ir_transition_count >= DASHED_TRANSITION_MIN && 
            ir_transition_count <= DASHED_TRANSITION_MAX) {
            ir_track_type = TRACK_DASHED;    // Alternating black & white
        } else if (ir_transition_count < DASHED_TRANSITION_MIN) {
            ir_track_type = TRACK_SOLID;     // Continuous black line
        } else {
            ir_track_type = TRACK_UNKNOWN;   // Noise or erratic
        }
        
        // Reset window
        ir_transition_count = 0;
        ir_track_window_start = now;
    }
}


// ═══════════════════════════════════════════════════════════════
//  PD Controller — Calculate Steering Output
//  Returns value for motor_setSteer()
// ═══════════════════════════════════════════════════════════════
int16_t ir_calculateSteering() {
    float error = (float)ir_line_position;
    float derivative = error - ir_prev_error;
    
    ir_steer_output = (int16_t)(LINE_KP * error + LINE_KD * derivative);
    ir_steer_output = constrain(ir_steer_output, -200, 200);
    
    ir_prev_error = error;
    return ir_steer_output;
}


// ═══════════════════════════════════════════════════════════════
//  Getters for Packet Building
// ═══════════════════════════════════════════════════════════════
int8_t   ir_getPosition()   { return ir_line_position; }
uint8_t  ir_getPattern()    { return ir_pattern; }
uint8_t  ir_getTrackType()  { return ir_track_type; }
bool     ir_isOnTrack()     { return ir_on_track; }
int16_t  ir_getSteerOutput(){ return ir_steer_output; }

// ═══════════════════════════════════════════════════════════════
//  Debug: Print IR values to Serial
// ═══════════════════════════════════════════════════════════════
void ir_debugPrint() {
    Serial.printf("[IR] Raw: %4d %4d %4d %4d | Pattern: %d%d%d%d | Pos: %+4d | Track: %s\n",
        ir_raw[0], ir_raw[1], ir_raw[2], ir_raw[3],
        ir_digital[0], ir_digital[1], ir_digital[2], ir_digital[3],
        ir_line_position,
        ir_track_type == TRACK_SOLID ? "SOLID" : 
        ir_track_type == TRACK_DASHED ? "DASHED" : "UNKNOWN");
}

#endif // IR_SENSORS_H
