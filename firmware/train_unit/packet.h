/*
 * ============================================================
 *  PACKET.H — Shared Packet Definitions (Enterprise Spec)
 *  Train Anti-Collision System
 *  
 *  Used by BOTH Train Units (ESP32) and Central Tower (NodeMCU)
 *  IEEE 802.15.4-compatible 32-byte payloads
 * ============================================================
 */

#ifndef PACKET_H
#define PACKET_H

#include <stdint.h>
#include <string.h>

// ─── NRF24L01+ Addresses (5 bytes each) ─────────────────────
static const uint8_t ADDR_TRAIN_A[5] = { 'T','R','N','_','A' };
static const uint8_t ADDR_TRAIN_B[5] = { 'T','R','N','_','B' };

// NRF Channel (2.476 GHz)
#define NRF_CHANNEL  76

// ─── Node IDs ───────────────────────────────────────────────
#define NODE_ID_TRAIN_A   0x01
#define NODE_ID_TRAIN_B   0x02
#define NODE_ID_TOWER     0x03
#define NODE_ID_BROADCAST 0xFF

// ─── Train Identity (used in config.h MY_TRAIN_ID) ──────────
#define TRAIN_ID_A        0x01
#define TRAIN_ID_B        0x02

// ─── Packet Types ────────────────────────────────────────────
#define PKT_TELEMETRY      0x01
#define PKT_COMMAND        0x02
#define PKT_ACK            0x03

// ─── Command Types ───────────────────────────────────────────
#define CMD_NOP             0x00
#define CMD_SPEED_SET       0x01
#define CMD_SLOW            0x02
#define CMD_STOP            0x03
#define CMD_EMERGENCY_BRAKE 0x04
#define CMD_RESET           0x05
#define CMD_MODE_SET        0x06   // Set operating mode (param_1: MODE_AUTO/MODE_MANUAL)
#define CMD_MANUAL_SPEED    0x07   // Manual speed control (param_1: PWM, param_2: direction)

// ─── Operating Modes ────────────────────────────────────────
#define MODE_AUTO           0x00
#define MODE_MANUAL         0x01

// ─── Track States (Bitmask) ──────────────────────────────────
#define TRACK_STATUS_LOST   0x00
#define TRACK_STATUS_LINE   0x01
#define TRACK_STATUS_CURVE  0x02
#define TRACK_STATUS_JUNC   0x04
#define TRACK_STATUS_COLL   0x08

// ─── Track Type Detection (IR sensor analysis) ──────────────
#define TRACK_UNKNOWN       0x00
#define TRACK_SOLID         0x01   // Continuous black line
#define TRACK_DASHED        0x02   // Alternating black & white segments

// ─── Brake States ───────────────────────────────────────────
#define BRAKE_NONE          0x00   // No braking — normal operation
#define BRAKE_COAST         0x01   // Motor off — free rolling
#define BRAKE_ACTIVE        0x02   // Motor terminals shorted — strong braking
#define BRAKE_EMERGENCY     0x03   // Reverse pulse + active brake

// ─── Direction ───────────────────────────────────────────────
#define DIR_STOPPED         -1
#define DIR_FORWARD         0
#define DIR_REVERSE         1


// ═══════════════════════════════════════════════════════════════
//  TELEMETRY PACKET (Type 0x01) — 32 bytes
// ═══════════════════════════════════════════════════════════════
typedef struct __attribute__((packed)) {
    // Header (6 bytes)
    uint8_t   packet_type;         // [0]
    uint8_t   source_id;           // [1]
    uint8_t   dest_id;             // [2]
    uint8_t   sequence_num;        // [3]
    uint16_t  timestamp_ms;        // [4-5]

    // Payload (17 bytes)
    int16_t   speed_cm_s;          // [6-7]
    int16_t   direction;           // [8-9]
    uint16_t  distance_cm;         // [10-11]
    uint8_t   track_state;         // [12]
    uint8_t   motor_pwm;           // [13]
    uint8_t   battery_voltage_dv;  // [14] (0.1V units)
    float     acceleration_cms2;   // [15-18]
    float     ttc_seconds;         // [19-22]

    // Padding & Footer (9 bytes)
    uint8_t   reserved[5];         // [23-27]
    uint16_t  crc16;               // [28-29] CCITT
    uint8_t   reserved_end[2];     // [30-31]
} TelemetryPacket_t;


// ═══════════════════════════════════════════════════════════════
//  COMMAND PACKET (Type 0x02) — 32 bytes
// ═══════════════════════════════════════════════════════════════
typedef struct __attribute__((packed)) {
    // Header (6 bytes)
    uint8_t   packet_type;         // [0]
    uint8_t   source_id;           // [1]
    uint8_t   dest_id;             // [2]
    uint8_t   sequence_num;        // [3]
    uint16_t  timestamp_ms;        // [4-5]

    // Payload (3 bytes)
    uint8_t   command_type;        // [6]
    uint8_t   param_1;             // [7]
    uint8_t   param_2;             // [8]

    // Padding & Footer (23 bytes)
    uint8_t   reserved[19];        // [9-27]
    uint16_t  crc16;               // [28-29] CCITT
    uint8_t   reserved_end[2];     // [30-31]
} CommandPacket_t;


// ═══════════════════════════════════════════════════════════════
//  UTILITY: CRC-16 CCITT (Polynomial 0x1021)
// ═══════════════════════════════════════════════════════════════

// Calculates CRC-16 over bytes 0 through 27 of the 32-byte packet
static inline uint16_t calcCRC16(const uint8_t* data, uint8_t len) {
    uint16_t crc = 0xFFFF;
    for (uint8_t i = 0; i < len; i++) {
        crc ^= (uint16_t)data[i] << 8;
        for (uint8_t j = 0; j < 8; j++) {
            if (crc & 0x8000) {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc = crc << 1;
            }
        }
    }
    return crc;
}

// Signs a packet with CRC (calculates up to byte 27, stores at 28-29)
static inline void signPacket(void* pkt) {
    uint8_t* p = (uint8_t*)pkt;
    uint16_t crc = calcCRC16(p, 28);
    // Store in big-endian or little-endian depending on arch, but struct is packed.
    // Assuming little-endian for ESP32/ESP8266:
    p[28] = crc & 0xFF;
    p[29] = (crc >> 8) & 0xFF;
}

// Validates packet CRC
static inline bool isPacketValid(const void* pkt) {
    const uint8_t* p = (const uint8_t*)pkt;
    uint16_t expected_crc = calcCRC16(p, 28);
    uint16_t actual_crc = p[28] | (p[29] << 8);
    return expected_crc == actual_crc;
}

#endif // PACKET_H
