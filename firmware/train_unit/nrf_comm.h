/*
 * ============================================================
 *  NRF_COMM.H — NRF24L01+ Communication Module
 *  Train Unit (ESP32)
 *  
 *  Enterprise Spec Phase 1
 *  - 32-byte Telemetry and Command Packets
 *  - CRC-16 CCITT
 * ============================================================
 */

#ifndef NRF_COMM_H
#define NRF_COMM_H

#include <SPI.h>
#include <RF24.h>
#include "config.h"
#include "packet.h"

// ─── NRF Radio Instance ─────────────────────────────────────
RF24 radio(PIN_NRF_CE, PIN_NRF_CSN);

// ─── State Variables ─────────────────────────────────────────
static volatile bool nrf_initialized = false;
static volatile uint32_t last_ack_time_ms = 0;
static volatile uint8_t  tx_sequence = 0;
static volatile uint8_t  tx_fail_count = 0;
static volatile uint8_t  tx_success_count = 0;
static volatile bool     tower_connected = false;

// Latest command received from tower (via ACK payload)
static volatile CommandPacket_t lastTowerCmd;
static volatile bool newTowerCmdAvailable = false;

// Mutex for thread-safe access (FreeRTOS)
static SemaphoreHandle_t nrfMutex = NULL;

// ═══════════════════════════════════════════════════════════════
//  Initialize NRF24L01+ Radio
// ═══════════════════════════════════════════════════════════════
bool nrf_init() {
    nrfMutex = xSemaphoreCreateMutex();
    
    if (!radio.begin()) {
        Serial.println("[NRF] ERROR: Radio hardware not responding!");
        return false;
    }
    
    // ── Radio Configuration ──
    radio.setChannel(NRF_CHANNEL);
    radio.setPALevel(RF24_PA_HIGH);
    radio.setDataRate(RF24_250KBPS);
    radio.setRetries(3, 10); // retry delay 1000us, 10 retries
    radio.setPayloadSize(32); // Exact 32 bytes
    radio.enableAckPayload();
    radio.enableDynamicPayloads();
    
    // ── Set TX Address (write to tower) ──
    uint8_t my_id = (MY_TRAIN_ID == TRAIN_ID_A) ? NODE_ID_TRAIN_A : NODE_ID_TRAIN_B;
    if (my_id == NODE_ID_TRAIN_A) {
        radio.openWritingPipe(ADDR_TRAIN_A);
        radio.openReadingPipe(1, ADDR_TRAIN_A);
    } else {
        radio.openWritingPipe(ADDR_TRAIN_B);
        radio.openReadingPipe(1, ADDR_TRAIN_B);
    }
    
    radio.stopListening();
    
    memset((void*)&lastTowerCmd, 0, sizeof(CommandPacket_t));
    lastTowerCmd.command_type = CMD_NOP;
    
    nrf_initialized = true;
    last_ack_time_ms = millis();
    
    Serial.printf("[NRF] Initialized. Node ID: 0x%02X, Channel: %d\n", my_id, NRF_CHANNEL);
    return true;
}

// ═══════════════════════════════════════════════════════════════
//  Send Telemetry Packet to Tower
// ═══════════════════════════════════════════════════════════════
bool nrf_sendTelemetry(TelemetryPacket_t* packet) {
    if (!nrf_initialized) return false;
    
    xSemaphoreTake(nrfMutex, portMAX_DELAY);
    
    // Fill headers
    packet->packet_type = PKT_TELEMETRY;
    packet->source_id = (MY_TRAIN_ID == TRAIN_ID_A) ? NODE_ID_TRAIN_A : NODE_ID_TRAIN_B;
    packet->dest_id = NODE_ID_TOWER;
    packet->sequence_num = tx_sequence++;
    packet->timestamp_ms = (uint16_t)(millis() & 0xFFFF);
    
    // Calculate CRC-16
    signPacket(packet);
    
    // ── Transmit ──
    radio.stopListening();
    bool success = radio.write(packet, sizeof(TelemetryPacket_t));
    
    if (success) {
        tx_success_count = (tx_success_count < 255) ? tx_success_count + 1 : 255;
        tx_fail_count = 0;
        last_ack_time_ms = millis();
        tower_connected = true;
        
        // ── Check for ACK Payload (command from tower) ──
        if (radio.isAckPayloadAvailable()) {
            CommandPacket_t cmd;
            radio.read(&cmd, sizeof(CommandPacket_t));
            
            if (isPacketValid(&cmd)) {
                memcpy((void*)&lastTowerCmd, &cmd, sizeof(CommandPacket_t));
                newTowerCmdAvailable = true;
            }
        }
    } else {
        tx_fail_count++;
        tx_success_count = 0;
        if (tx_fail_count >= 10) {
            tower_connected = false;
        }
    }
    
    xSemaphoreGive(nrfMutex);
    return success;
}

// ═══════════════════════════════════════════════════════════════
//  Get Latest Tower Command
// ═══════════════════════════════════════════════════════════════
bool nrf_getLatestCommand(CommandPacket_t* cmd) {
    if (!newTowerCmdAvailable) return false;
    
    xSemaphoreTake(nrfMutex, portMAX_DELAY);
    memcpy(cmd, (void*)&lastTowerCmd, sizeof(CommandPacket_t));
    newTowerCmdAvailable = false;
    xSemaphoreGive(nrfMutex);
    
    return true;
}

bool nrf_isTowerConnected() {
    return tower_connected && ((millis() - last_ack_time_ms) < COMM_TIMEOUT_MS);
}

uint32_t nrf_getTimeSinceLastAck() {
    return millis() - last_ack_time_ms;
}

uint8_t nrf_getFailCount() {
    return tx_fail_count;
}

#endif // NRF_COMM_H
