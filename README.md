# 🚂 Train Anti-Collision System

> ESP32-based predictive collision avoidance system for model trains with real-time NRF24L01+ communication and live dashboard monitoring.

## 📦 Project Structure

```
TRAIN/
├── firmware/
│   ├── shared/
│   │   └── packet.h              ← Shared packet definitions (copy to both projects)
│   │
│   ├── train_unit/               ← ESP32 DevKit V1 (Flash to BOTH trains)
│   │   ├── train_unit.ino        ← Main firmware (FreeRTOS dual-core)
│   │   ├── config.h              ← Pin definitions & constants
│   │   ├── packet.h              ← Packet structures (copy of shared)
│   │   ├── nrf_comm.h            ← NRF24L01+ communication (TDMA)
│   │   ├── motor_control.h       ← L298N motor driver + braking
│   │   ├── ir_sensors.h          ← IR line follower + track type detection
│   │   ├── ultrasonic.h          ← HC-SR04 + servo sweep
│   │   └── speed_sensor.h        ← Wheel encoder speed measurement
│   │
│   └── tower_unit/               ← NodeMCU ESP8266 (Central Tower)
│       ├── tower_unit.ino        ← Main firmware (cooperative multitasking)
│       ├── config.h              ← NodeMCU pin definitions
│       └── packet.h              ← Packet structures (copy of shared)
│
├── dashboard/                    ← Real-time web dashboard
│   ├── serial_bridge.py          ← Python: Serial ↔ WebSocket bridge
│   ├── index.html                ← Dashboard UI
│   ├── style.css                 ← Glassmorphism dark theme
│   └── app.js                    ← Real-time data visualization
│
└── README.md                     ← This file
```

---

## 🔧 Hardware Required

### Per Train (×2)
| Component | Qty | Notes |
|-----------|-----|-------|
| ESP32 DevKit V1 | 1 | Main controller |
| NRF24L01+ (PA+LNA recommended) | 1 | Wireless communication |
| L298N Motor Driver | 1 | DC motor control |
| HC-SR04 Ultrasonic | 1 | Forward obstacle detection |
| SG90 Micro Servo | 1 | Ultrasonic sweep |
| TCRT5000 IR Sensor Module | 4 | Track/line following |
| IR Encoder Sensor + Slotted Disc | 1 | Wheel speed measurement |
| Active Buzzer | 1 | Audio alerts |
| LEDs (Red + Green) | 2 | Visual status |
| 10µF Capacitor | 1 | NRF power stabilization |
| 7.4V Battery / 4×AA | 1 | Power supply |

### Central Tower (×1)
| Component | Qty | Notes |
|-----------|-----|-------|
| NodeMCU ESP8266 | 1 | Tower processor |
| NRF24L01+ | 1 | Multi-pipe receiver (single module!) |
| Active Buzzer | 1 | Alert |
| 10µF Capacitor | 1 | NRF power stabilization |
| USB Cable | 1 | Serial connection to laptop |

---

## ⚡ Wiring Guide

### Train ESP32 Pin Map
```
NRF24L01+:  CE→GPIO4, CSN→GPIO5, SCK→18, MISO→19, MOSI→23, VCC→3.3V
L298N:      IN1→16, IN2→17, IN3→25, IN4→26, ENA→32(PWM), ENB→33(PWM)
HC-SR04:    TRIG→12, ECHO→14 (USE VOLTAGE DIVIDER: 1kΩ+2kΩ)
Servo:      Signal→13
IR Sensors: IR1→34, IR2→35, IR3→36, IR4→39
Encoder:    Signal→27
Buzzer:     GPIO15
LED Red:    GPIO21
LED Green:  GPIO22
```

### Tower NodeMCU Pin Map
```
NRF24L01+:  CE→D2(GPIO4), CSN→D1(GPIO5), SCK→D5, MISO→D6, MOSI→D7, VCC→3.3V
Buzzer:     D3(GPIO0)
LED:        D4(GPIO2) — Built-in LED (active LOW)
```

> ⚠️ **CRITICAL**: Add a **10µF capacitor** between VCC and GND of every NRF24L01+ module!
> ⚠️ **CRITICAL**: HC-SR04 ECHO pin outputs 5V — use a voltage divider to protect ESP32!

---

## 📥 Installation

### 1. Arduino IDE Setup

**Board packages:**
- ESP32: Add `https://dl.espressif.com/dl/package_esp32_index.json` to Board Manager
- ESP8266: Add `https://arduino.esp8266.com/stable/package_esp8266com_index.json` to Board Manager

**Required Libraries** (install via Library Manager):
- `RF24` by TMRh20
- `ArduinoJson` by Benoit Blanchon (for tower only)

### 2. Flash Train Firmware

1. Open `firmware/train_unit/train_unit.ino` in Arduino IDE
2. Select Board: **ESP32 Dev Module**
3. **For Train A**: In `config.h`, ensure `#define MY_TRAIN_ID TRAIN_ID_A`
4. Upload to Train A's ESP32
5. **For Train B**: Change to `#define MY_TRAIN_ID TRAIN_ID_B`
6. Upload to Train B's ESP32

### 3. Flash Tower Firmware

1. Open `firmware/tower_unit/tower_unit.ino` in Arduino IDE
2. Select Board: **NodeMCU 1.0 (ESP-12E Module)**
3. Upload to NodeMCU

### 4. Run Dashboard

```bash
# Install Python dependencies
pip install pyserial websockets

# Run with auto-detected serial port
cd dashboard
python serial_bridge.py

# Or specify port manually
python serial_bridge.py --port COM3

# Demo mode (no hardware needed!)
python serial_bridge.py --demo
```

Then open: **http://localhost:8080**

---

## 🛤️ Track Setup

### Two-Track System
- **Track A**: Continuous **solid black** line on white surface
- **Track B**: **Dashed black & white** line (alternating segments)

The trains automatically detect which track they're on by analyzing IR sensor transition frequency:
- **Low transitions** = Solid line (Track A)
- **High transitions** = Dashed line (Track B)
- If both trains report the **same track type** → **HIGH collision risk**

### Track Materials
- White chart paper or white sunboard as surface
- 2cm wide black electrical tape for lines
- For dashed track: 3cm black segments with 2cm white gaps

---

## 🔬 How It Works

### Communication Flow
```
Train A (ESP32) ──NRF24L01+──→ Tower (NodeMCU) ──USB Serial──→ Laptop Dashboard
Train B (ESP32) ──NRF24L01+──→ Tower (NodeMCU) ──────↑
                  ←──ACK Payload──┘
```

### TDMA Time Slots (50ms cycle)
```
[0-25ms] Train A transmits → Tower receives on Pipe 1
[25-50ms] Train B transmits → Tower receives on Pipe 2
```

### Collision Prediction Algorithm
1. **Track matching**: Same track type = high risk
2. **Closing velocity**: V_closing = Speed_A + Speed_B (head-on)
3. **Time-to-collision**: TTC = distance / V_closing
4. **Braking distance**: D = V² / (2 × deceleration)
5. **Alert levels**:
   - 🟢 OK: TTC > 5s or different tracks
   - 🟡 CAUTION: TTC < 5s → reduce speed
   - 🟠 DANGER: TTC < 2.5s → slow down hard
   - 🔴 EMERGENCY: TTC < 1s → full brake

### Fail-Safe Mechanisms
| Scenario | Response |
|----------|----------|
| NRF comm lost (>500ms) | Auto emergency brake |
| Ultrasonic < 15cm | Local emergency brake (no tower needed) |
| IR loses track (>500ms) | Motor stop |
| Tower offline | Trains use local ultrasonic only |

---

## 🔧 Calibration

### IR Sensor Threshold
1. Place sensors over your **white surface** → note ADC values
2. Place sensors over **black line** → note ADC values
3. Set `IR_BLACK_THRESHOLD` in `config.h` to midpoint

### Speed Encoder
1. Count slots on your encoder disc → set `ENCODER_SLOTS`
2. Measure wheel diameter → set `WHEEL_DIAMETER_MM`

### Track Type Detection
1. Run train on solid line → check `ir_transition_count` via Serial
2. Run train on dashed line → check transition count
3. Adjust `DASHED_TRANSITION_MIN` in `config.h`

---

## 📊 Dashboard Features

- **Real-time gauges**: Speed and ultrasonic distance per train
- **Alert banner**: Color-coded collision risk indicator
- **IR visualization**: Live sensor dot display
- **Distance & TTC meters**: Between-train metrics
- **Control panel**: Emergency stop, resume, speed override
- **Event log**: Timestamped system events
- **Track status**: Same/different track detection

---

## 📄 License

Academic project — free to use and modify.
