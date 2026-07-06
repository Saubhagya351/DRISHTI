/*
 * ════════════════════════════════════════════════════════════════
 *  TRAIN ANTI-COLLISION SYSTEM — CENTRAL TOWER FIRMWARE
 *  Enterprise Specification Phase 2
 *  
 *  NodeMCU ESP8266
 *  
 *  CHANGES from Phase 1:
 *  - Added DANGER alert level (was missing between CAUTION/EMERGENCY)
 *  - Fixed collision distance model (position tracking)
 *  - Added manual mode command relay support
 *  - Added operating mode to JSON output
 * ════════════════════════════════════════════════════════════════
 */

#include <Arduino.h>
#include <SPI.h>
#include <RF24.h>
#include <ArduinoJson.h>

#include "config.h"
#include "packet.h"

// ═══════════════════════════════════════════════════════════════
//  NRF24L01+ RADIO
// ═══════════════════════════════════════════════════════════════
RF24 radio(PIN_NRF_CE, PIN_NRF_CSN);

// ═══════════════════════════════════════════════════════════════
//  TRAIN DATA STORAGE
// ═══════════════════════════════════════════════════════════════
struct TrainState {
    TelemetryPacket_t lastTelemetry;
    CommandPacket_t   pendingCommand;
    
    uint32_t lastReceiveTime_ms;
    uint8_t  lastSequence;
    uint16_t packetsReceived;
    uint16_t packetsLost;
    bool     connected;
    
    float    estimated_position_mm;    // Integrated position estimate
    uint32_t lastPositionUpdate_ms;    // Last position calculation time
    uint8_t  mode;                     // MODE_AUTO or MODE_MANUAL
};

static TrainState trainA;
static TrainState trainB;

// ═══════════════════════════════════════════════════════════════
//  COLLISION ENGINE STATE
// ═══════════════════════════════════════════════════════════════
static uint8_t  globalAlertLevel = 0; // 0=OK, 1=CAUTION, 2=DANGER, 3=EMERGENCY
static uint16_t timeToCollision_ms = 0xFFFF;
static uint16_t estimatedDistance_mm = 0xFFFF;
static bool     sameTrack = false;

// ═══════════════════════════════════════════════════════════════
//  SCHEDULER TIMERS
// ═══════════════════════════════════════════════════════════════
static uint32_t timer_sync = 0;
static uint32_t timer_mesh = 0;
static uint32_t timer_aggregator = 0;

// ═══════════════════════════════════════════════════════════════
//  SERIAL COMMAND BUFFER (from dashboard via USB)
// ═══════════════════════════════════════════════════════════════
static char serialBuffer[256];
static uint8_t serialBufIdx = 0;


// ═══════════════════════════════════════════════════════════════
//  UPDATE POSITION ESTIMATE
//  Integrates speed over time to track train position
// ═══════════════════════════════════════════════════════════════
void updatePosition(TrainState* train) {
    uint32_t now = millis();
    uint32_t dt_ms = now - train->lastPositionUpdate_ms;
    
    if (dt_ms > 0 && dt_ms < 500) {  // Guard against stale data
        float speed_mmps = train->lastTelemetry.speed_cm_s * 10.0f;
        float dt_s = dt_ms / 1000.0f;
        
        if (train->lastTelemetry.direction == DIR_REVERSE) {
            speed_mmps = -speed_mmps;
        } else if (train->lastTelemetry.direction == DIR_STOPPED) {
            speed_mmps = 0;
        }
        
        train->estimated_position_mm += speed_mmps * dt_s;
    }
    train->lastPositionUpdate_ms = now;
}


// ═══════════════════════════════════════════════════════════════
//  PREPARE ACK PAYLOAD FOR A TRAIN
// ═══════════════════════════════════════════════════════════════
void prepareAckPayload(uint8_t pipe, CommandPacket_t* cmd) {
    cmd->packet_type = PKT_COMMAND;
    cmd->source_id = NODE_ID_TOWER;
    cmd->dest_id = (pipe == 1) ? NODE_ID_TRAIN_A : NODE_ID_TRAIN_B;
    cmd->timestamp_ms = (uint16_t)(millis() & 0xFFFF);
    signPacket(cmd);
    radio.writeAckPayload(pipe, cmd, sizeof(CommandPacket_t));
}


// ═══════════════════════════════════════════════════════════════
//  TASK: COLLISION DETECTOR — Now with all 4 alert levels
// ═══════════════════════════════════════════════════════════════
void taskCollisionDetector() {
    if (!trainA.connected || !trainB.connected) {
        globalAlertLevel = 0;
        timeToCollision_ms = 0xFFFF;
        return;
    }
    
    sameTrack = (trainA.lastTelemetry.track_state == trainB.lastTelemetry.track_state);
    
    // Use position-based distance estimation when both trains are connected
    // The ultrasonic sensors measure distance to whatever is in front,
    // not necessarily the other train. Position integration is more accurate.
    float positionDiff = abs(trainA.estimated_position_mm - trainB.estimated_position_mm);
    
    // Also consider ultrasonic data as a secondary input
    uint16_t ultraDistA = trainA.lastTelemetry.distance_cm * 10;
    uint16_t ultraDistB = trainB.lastTelemetry.distance_cm * 10;
    uint16_t ultraMin = min(ultraDistA, ultraDistB);
    
    // Use the minimum of position-based and ultrasonic-based estimates
    estimatedDistance_mm = (uint16_t)min(positionDiff, (float)ultraMin);
    
    // Apply track risk multiplier
    float riskMultiplier = sameTrack ? SAME_TRACK_RISK_MULTIPLIER : DIFF_TRACK_RISK_MULTIPLIER;
    float effectiveDistance = estimatedDistance_mm / riskMultiplier;
    
    // Calculate closing speed (mm/s)
    int16_t speedA = trainA.lastTelemetry.speed_cm_s * 10;
    int16_t speedB = trainB.lastTelemetry.speed_cm_s * 10;
    
    float closingSpeed = 0;
    if (sameTrack) {
        closingSpeed = abs(speedA) + abs(speedB); // Worst case head-on
    }
    
    // Calculate Time To Collision
    if (closingSpeed > 10) {
        timeToCollision_ms = (uint16_t)(effectiveDistance / closingSpeed * 1000.0f);
    } else {
        timeToCollision_ms = 0xFFFF;
    }
    
    // ── 4-Level Alert System ──
    if (effectiveDistance < COLLISION_EMERGENCY_DIST_MM || timeToCollision_ms < TTC_EMERGENCY_MS) {
        // LEVEL 3: EMERGENCY — Full brake, both trains
        globalAlertLevel = 3;
        trainA.pendingCommand.command_type = CMD_EMERGENCY_BRAKE;
        trainB.pendingCommand.command_type = CMD_EMERGENCY_BRAKE;
        
    } else if (effectiveDistance < COLLISION_DANGER_DIST_MM || timeToCollision_ms < TTC_DANGER_MS) {
        // LEVEL 2: DANGER — Slow down hard
        globalAlertLevel = 2;
        trainA.pendingCommand.command_type = CMD_SLOW;
        trainA.pendingCommand.param_1 = 50;   // Very slow
        trainB.pendingCommand.command_type = CMD_SLOW;
        trainB.pendingCommand.param_1 = 50;
        
    } else if (effectiveDistance < COLLISION_CAUTION_DIST_MM || timeToCollision_ms < TTC_CAUTION_MS) {
        // LEVEL 1: CAUTION — Reduce speed
        globalAlertLevel = 1;
        trainA.pendingCommand.command_type = CMD_SLOW;
        trainA.pendingCommand.param_1 = 80;
        trainB.pendingCommand.command_type = CMD_SLOW;
        trainB.pendingCommand.param_1 = 80;
        
    } else {
        // LEVEL 0: OK — Normal operation
        globalAlertLevel = 0;
        // Only set speed in AUTO mode — manual mode is controlled by user
        if (trainA.mode == MODE_AUTO) {
            trainA.pendingCommand.command_type = CMD_SPEED_SET;
            trainA.pendingCommand.param_1 = 150;
        } else {
            trainA.pendingCommand.command_type = CMD_NOP;
        }
        if (trainB.mode == MODE_AUTO) {
            trainB.pendingCommand.command_type = CMD_SPEED_SET;
            trainB.pendingCommand.param_1 = 150;
        } else {
            trainB.pendingCommand.command_type = CMD_NOP;
        }
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK: SYNC MASTER (Prio 9) — 100ms interval
// ═══════════════════════════════════════════════════════════════
void taskSyncMaster() {
    uint32_t now = millis();
    if (now - timer_sync >= 100) {
        timer_sync = now;
        prepareAckPayload(1, &trainA.pendingCommand);
        prepareAckPayload(2, &trainB.pendingCommand);
    }
}

// ═══════════════════════════════════════════════════════════════
//  TASK: MESH COORDINATOR (Prio 7) — Polled fast
// ═══════════════════════════════════════════════════════════════
void taskMeshCoordinator() {
    uint8_t pipe;
    if (radio.available(&pipe)) {
        TelemetryPacket_t pkt;
        radio.read(&pkt, sizeof(TelemetryPacket_t));
        
        if (!isPacketValid(&pkt)) return;
        
        TrainState* train = NULL;
        if (pipe == 1 && pkt.source_id == NODE_ID_TRAIN_A) train = &trainA;
        else if (pipe == 2 && pkt.source_id == NODE_ID_TRAIN_B) train = &trainB;
        else return;
        
        train->lastTelemetry = pkt;
        train->lastReceiveTime_ms = millis();
        train->connected = true;
        train->packetsReceived++;
        
        // Sequence number tracking for packet loss detection
        uint8_t expected = train->lastSequence + 1;
        if (pkt.sequence_num > expected) {
            train->packetsLost += (pkt.sequence_num - expected);
        }
        train->lastSequence = pkt.sequence_num;
        
        // Update position estimate
        updatePosition(train);
        
        // Trigger collision evaluation
        taskCollisionDetector();
    }
    
    // Check timeouts
    uint32_t now = millis();
    if (trainA.connected && (now - trainA.lastReceiveTime_ms > COMM_TIMEOUT_TRAIN_MS)) trainA.connected = false;
    if (trainB.connected && (now - trainB.lastReceiveTime_ms > COMM_TIMEOUT_TRAIN_MS)) trainB.connected = false;
}


// ═══════════════════════════════════════════════════════════════
//  PROCESS SERIAL COMMANDS FROM DASHBOARD
//  Reads JSON commands from USB serial (from NestJS backend)
// ═══════════════════════════════════════════════════════════════
void processSerialCommands() {
    while (Serial.available()) {
        char c = Serial.read();
        if (c == '\n' || c == '\r') {
            if (serialBufIdx > 0) {
                serialBuffer[serialBufIdx] = '\0';
                
                // Parse JSON command
                StaticJsonDocument<256> cmdDoc;
                DeserializationError err = deserializeJson(cmdDoc, serialBuffer);
                
                if (!err) {
                    const char* cmd = cmdDoc["cmd"];
                    const char* target = cmdDoc["train"] | "all";
                    
                    if (cmd) {
                        if (strcmp(cmd, "emergency") == 0) {
                            trainA.pendingCommand.command_type = CMD_EMERGENCY_BRAKE;
                            trainB.pendingCommand.command_type = CMD_EMERGENCY_BRAKE;
                            
                        } else if (strcmp(cmd, "resume") == 0) {
                            trainA.pendingCommand.command_type = CMD_SPEED_SET;
                            trainA.pendingCommand.param_1 = 150;
                            trainB.pendingCommand.command_type = CMD_SPEED_SET;
                            trainB.pendingCommand.param_1 = 150;
                            
                        } else if (strcmp(cmd, "mode") == 0) {
                            uint8_t mode = cmdDoc["mode"] | MODE_AUTO;
                            
                            CommandPacket_t* tgt = NULL;
                            TrainState* trainState = NULL;
                            if (strcmp(target, "A") == 0 || strcmp(target, "a") == 0) {
                                tgt = &trainA.pendingCommand;
                                trainState = &trainA;
                            } else if (strcmp(target, "B") == 0 || strcmp(target, "b") == 0) {
                                tgt = &trainB.pendingCommand;
                                trainState = &trainB;
                            }
                            
                            if (tgt && trainState) {
                                tgt->command_type = CMD_MODE_SET;
                                tgt->param_1 = mode;
                                trainState->mode = mode;
                            }
                            
                        } else if (strcmp(cmd, "speed") == 0) {
                            uint8_t pwm = cmdDoc["pwm"] | 0;
                            uint8_t dir = cmdDoc["dir"] | DIR_FORWARD;
                            
                            CommandPacket_t* tgt = NULL;
                            if (strcmp(target, "A") == 0 || strcmp(target, "a") == 0) tgt = &trainA.pendingCommand;
                            else if (strcmp(target, "B") == 0 || strcmp(target, "b") == 0) tgt = &trainB.pendingCommand;
                            
                            if (tgt) {
                                tgt->command_type = CMD_MANUAL_SPEED;
                                tgt->param_1 = pwm;
                                tgt->param_2 = dir;
                            }
                        }
                    }
                }
                serialBufIdx = 0;
            }
        } else if (serialBufIdx < sizeof(serialBuffer) - 1) {
            serialBuffer[serialBufIdx++] = c;
        }
    }
}


// ═══════════════════════════════════════════════════════════════
//  TASK: DATA AGGREGATOR (Prio 6) — 100ms interval
//  Now includes mode and position data
// ═══════════════════════════════════════════════════════════════
void taskDataAggregator() {
    uint32_t now = millis();
    if (now - timer_aggregator >= 100) {
        timer_aggregator = now;
        
        StaticJsonDocument<512> doc;
        doc["t"] = now;
        doc["alert"] = globalAlertLevel;
        doc["ttc"] = timeToCollision_ms;
        doc["dist"] = estimatedDistance_mm;
        doc["same_track"] = sameTrack;
        
        JsonObject a = doc.createNestedObject("a");
        a["on"] = trainA.connected;
        a["mode"] = trainA.mode;  // 0=AUTO, 1=MANUAL
        if (trainA.connected) {
            a["spd"] = trainA.lastTelemetry.speed_cm_s * 10;
            a["pwm"] = trainA.lastTelemetry.motor_pwm;
            a["us"]  = trainA.lastTelemetry.distance_cm * 10;
            a["dir"] = trainA.lastTelemetry.direction;
            a["trk"] = trainA.lastTelemetry.track_state;
            a["pos"] = (int32_t)trainA.estimated_position_mm;
            a["pkt"] = trainA.packetsReceived;
            a["loss"] = trainA.packetsLost;
        }
        
        JsonObject b = doc.createNestedObject("b");
        b["on"] = trainB.connected;
        b["mode"] = trainB.mode;
        if (trainB.connected) {
            b["spd"] = trainB.lastTelemetry.speed_cm_s * 10;
            b["pwm"] = trainB.lastTelemetry.motor_pwm;
            b["us"]  = trainB.lastTelemetry.distance_cm * 10;
            b["dir"] = trainB.lastTelemetry.direction;
            b["trk"] = trainB.lastTelemetry.track_state;
            b["pos"] = (int32_t)trainB.estimated_position_mm;
            b["pkt"] = trainB.packetsReceived;
            b["loss"] = trainB.packetsLost;
        }
        
        serializeJson(doc, Serial);
        Serial.println();
    }
}


// ═══════════════════════════════════════════════════════════════
//  SETUP & MAIN LOOP
// ═══════════════════════════════════════════════════════════════
void setup() {
    Serial.begin(SERIAL_BAUD_RATE);
    delay(500);
    
    memset(&trainA, 0, sizeof(TrainState));
    memset(&trainB, 0, sizeof(TrainState));
    trainA.pendingCommand.command_type = CMD_NOP;
    trainB.pendingCommand.command_type = CMD_NOP;
    trainA.mode = MODE_AUTO;
    trainB.mode = MODE_AUTO;
    trainA.lastPositionUpdate_ms = millis();
    trainB.lastPositionUpdate_ms = millis();
    
    if (!radio.begin()) {
        while(true) delay(100);
    }
    
    radio.setChannel(NRF_CHANNEL);
    radio.setPALevel(RF24_PA_HIGH);
    radio.setDataRate(RF24_250KBPS);
    radio.setRetries(NRF_RETRY_DELAY, NRF_RETRY_COUNT);
    radio.setPayloadSize(32);
    radio.enableAckPayload();
    radio.enableDynamicPayloads();
    
    radio.openReadingPipe(1, ADDR_TRAIN_A);
    radio.openReadingPipe(2, ADDR_TRAIN_B);
    radio.startListening();
    
    prepareAckPayload(1, &trainA.pendingCommand);
    prepareAckPayload(2, &trainB.pendingCommand);
    
    Serial.println("{\"status\":\"tower_ready\",\"version\":\"2.0\"}");
}

void loop() {
    // Cooperative Scheduler
    taskMeshCoordinator();     // Priority 7 (Highest run freq)
    taskSyncMaster();          // Priority 9 (Strict interval)
    taskDataAggregator();      // Priority 6 (Lowest, IO bound)
    processSerialCommands();   // Process dashboard commands from USB
    
    yield();
}
