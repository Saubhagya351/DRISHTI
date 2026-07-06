"""
════════════════════════════════════════════════════════════════
 SERIAL BRIDGE — Tower ESP8266 ↔ Web Dashboard
 
 Reads JSON from Tower via USB Serial, broadcasts to browser
 via WebSocket. Also serves the HTML dashboard.

 Usage:
   python serial_bridge.py --port COM3
   python serial_bridge.py --port /dev/ttyUSB0
   
 Then open: http://localhost:8765

 Requirements:
   pip install pyserial websockets
════════════════════════════════════════════════════════════════
"""

import asyncio
import json
import sys
import os
import argparse
import time
from pathlib import Path

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    print("ERROR: pyserial not installed. Run: pip install pyserial")
    sys.exit(1)

try:
    import websockets
    try:
        from websockets.asyncio.server import serve
    except ImportError:
        from websockets.server import serve
except ImportError:
    print("ERROR: websockets not installed. Run: pip install websockets")
    sys.exit(1)

# --- Configuration ────────────────────────────────────────────
WS_HOST = "localhost"
WS_PORT = 8765
HTTP_PORT = 8080
SERIAL_BAUD = 115200

# --- Global State ─────────────────────────────────────────────
connected_clients = set()
serial_port = None
latest_data = {}
stats = {
    "packets_received": 0,
    "errors": 0,
    "start_time": time.time(),
    "serial_connected": False
}


# ===================================================================
#  SERIAL READER — Runs in background, reads JSON lines
# ===================================================================
async def serial_reader(port_name):
    global serial_port, latest_data
    
    print(f"[SERIAL] Connecting to {port_name} @ {SERIAL_BAUD} baud...")
    
    while True:
        try:
            serial_port = serial.Serial(port_name, SERIAL_BAUD, timeout=0.1)
            stats["serial_connected"] = True
            print(f"[SERIAL] Connected OK: {port_name}")
            
            buffer = ""
            while True:
                if serial_port.in_waiting > 0:
                    chunk = serial_port.read(serial_port.in_waiting).decode('utf-8', errors='ignore')
                    buffer += chunk
                    
                    # Process complete lines
                    while '\n' in buffer:
                        line, buffer = buffer.split('\n', 1)
                        line = line.strip()
                        
                        if not line or not line.startswith('{'):
                            continue
                        
                        try:
                            data = json.loads(line)
                            latest_data = data
                            stats["packets_received"] += 1
                            
                            # Broadcast to all WebSocket clients
                            if connected_clients:
                                msg = json.dumps(data)
                                await asyncio.gather(
                                    *[client.send(msg) for client in connected_clients],
                                    return_exceptions=True
                                )
                        except json.JSONDecodeError:
                            stats["errors"] += 1
                else:
                    await asyncio.sleep(0.01)  # 10ms poll interval
                    
        except serial.SerialException as e:
            stats["serial_connected"] = False
            print(f"[SERIAL] Connection lost: {e}")
            print(f"[SERIAL] Reconnecting in 3 seconds...")
            await asyncio.sleep(3)
        except Exception as e:
            print(f"[SERIAL] Error: {e}")
            await asyncio.sleep(1)


# ===================================================================
#  WEBSOCKET HANDLER — Browser connects here
# ===================================================================
async def ws_handler(websocket):
    connected_clients.add(websocket)
    client_addr = websocket.remote_address
    print(f"[WS] Client connected: {client_addr}")
    
    try:
        # Send current state immediately
        if latest_data:
            await websocket.send(json.dumps(latest_data))
        
        # Listen for commands from dashboard
        async for message in websocket:
            try:
                cmd = json.loads(message)
                print(f"[WS] Dashboard command: {cmd}")
                
                # Forward command to tower via serial
                if serial_port and serial_port.is_open:
                    serial_port.write((json.dumps(cmd) + '\n').encode())
                    print(f"[SERIAL] Sent command: {cmd}")
            except json.JSONDecodeError:
                pass
                
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        connected_clients.discard(websocket)
        print(f"[WS] Client disconnected: {client_addr}")


# ===================================================================
#  SIMPLE HTTP SERVER — Serves dashboard HTML/CSS/JS
# ===================================================================
async def http_handler(reader, writer):
    try:
        request_line = await asyncio.wait_for(reader.readline(), timeout=5)
        request = request_line.decode()
        
        # Read headers
        while True:
            line = await asyncio.wait_for(reader.readline(), timeout=5)
            if line == b'\r\n' or line == b'\n' or line == b'':
                break
        
        # Parse path
        parts = request.split(' ')
        path = parts[1] if len(parts) > 1 else '/'
        
        # File mapping
        dashboard_dir = Path(__file__).parent
        
        file_map = {
            '/': 'index.html',
            '/index.html': 'index.html',
            '/style.css': 'style.css',
            '/app.js': 'app.js',
        }
        
        content_types = {
            '.html': 'text/html',
            '.css': 'text/css',
            '.js': 'application/javascript',
        }
        
        # API endpoint for stats
        if path == '/api/stats':
            body = json.dumps(stats).encode()
            writer.write(b'HTTP/1.1 200 OK\r\n')
            writer.write(b'Content-Type: application/json\r\n')
            writer.write(f'Content-Length: {len(body)}\r\n'.encode())
            writer.write(b'\r\n')
            writer.write(body)
            await writer.drain()
            writer.close()
            return
        
        filename = file_map.get(path)
        if filename:
            filepath = dashboard_dir / filename
            if filepath.exists():
                content = filepath.read_bytes()
                ext = filepath.suffix
                ct = content_types.get(ext, 'text/plain')
                
                writer.write(b'HTTP/1.1 200 OK\r\n')
                writer.write(f'Content-Type: {ct}; charset=utf-8\r\n'.encode())
                writer.write(f'Content-Length: {len(content)}\r\n'.encode())
                writer.write(b'\r\n')
                writer.write(content)
            else:
                writer.write(b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\n\r\nNot Found')
        else:
            writer.write(b'HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\n\r\nNot Found')
        
        await writer.drain()
        writer.close()
    except Exception:
        try:
            writer.close()
        except:
            pass


# ===================================================================
#  AUTO-DETECT SERIAL PORT
# ===================================================================
def find_serial_port():
    ports = list(serial.tools.list_ports.comports())
    if not ports:
        return None
    
    print("[SERIAL] Available ports:")
    for i, port in enumerate(ports):
        print(f"  [{i}] {port.device} — {port.description}")
    
    # Auto-select common ESP/NodeMCU identifiers
    for port in ports:
        desc = port.description.lower()
        if any(kw in desc for kw in ['cp210', 'ch340', 'ch9102', 'ftdi', 'usb serial', 'uart']):
            print(f"[SERIAL] Auto-detected: {port.device} ({port.description})")
            return port.device
    
    # Fallback to first port
    return ports[0].device


# ===================================================================
#  MAIN
# ===================================================================
async def main():
    parser = argparse.ArgumentParser(description='Train Anti-Collision Dashboard Bridge')
    parser.add_argument('--port', '-p', type=str, help='Serial port (e.g., COM3, /dev/ttyUSB0)')
    parser.add_argument('--ws-port', type=int, default=WS_PORT, help='WebSocket port')
    parser.add_argument('--http-port', type=int, default=HTTP_PORT, help='HTTP port for dashboard')
    parser.add_argument('--demo', action='store_true', help='Run in demo mode (no serial)')
    args = parser.parse_args()
    
    # Banner
    print()
    print("=" * 60)
    print("  Train Anti-Collision System -- Dashboard Bridge")
    print("=" * 60)
    print()
    
    # Find serial port
    port_name = args.port
    if not port_name and not args.demo:
        port_name = find_serial_port()
        if not port_name:
            print("[ERROR] No serial port found! Use --port or --demo flag.")
            sys.exit(1)
    
    # Start WebSocket server
    ws_server = await serve(ws_handler, WS_HOST, args.ws_port)
    print(f"[WS] WebSocket server running on ws://{WS_HOST}:{args.ws_port}")
    
    # Start HTTP server
    http_server = await asyncio.start_server(http_handler, WS_HOST, args.http_port)
    print(f"[HTTP] Dashboard: http://{WS_HOST}:{args.http_port}")
    print()
    
    if args.demo:
        print("[DEMO] Running in demo mode - generating fake data")
        asyncio.create_task(demo_data_generator())
    else:
        print(f"[SERIAL] Starting serial reader on {port_name}")
        asyncio.create_task(serial_reader(port_name))
    
    print()
    print("[OK] All services running. Open the dashboard URL in your browser.")
    print("  Press Ctrl+C to stop.\n")
    
    # Keep running
    await asyncio.Future()  # Run forever


# ===================================================================
#  DEMO MODE — Generate fake data for testing dashboard
# ===================================================================
async def demo_data_generator():
    import math
    t = 0
    while True:
        t += 0.1
        
        # Simulate two trains approaching each other
        dist = max(100, int(2000 - abs(math.sin(t * 0.3)) * 1800))
        speed_a = int(150 + math.sin(t * 0.5) * 50)
        speed_b = int(120 + math.cos(t * 0.7) * 40)
        
        alert = 0
        if dist < 200: alert = 3
        elif dist < 500: alert = 2
        elif dist < 1000: alert = 1
        
        data = {
            "t": int(t * 1000),
            "alert": alert,
            "ttc": max(500, int(dist / max(1, (speed_a + speed_b)) * 1000)),
            "dist": dist,
            "same_track": dist < 1500,
            "a": {
                "on": True,
                "spd": speed_a,
                "dir": 1,
                "pwm": min(255, speed_a),
                "us": dist,
                "ir": 6,
                "trk": 1,
                "pos": int(math.sin(t * 2) * 30),
                "brk": 3 if alert == 3 else 0,
                "pkt": int(t * 20),
                "loss": int(t * 0.1)
            },
            "b": {
                "on": True,
                "spd": speed_b,
                "dir": 1,
                "pwm": min(255, speed_b),
                "us": dist,
                "ir": 9,
                "trk": 2,
                "pos": int(math.cos(t * 1.5) * 25),
                "brk": 3 if alert == 3 else 0,
                "pkt": int(t * 18),
                "loss": int(t * 0.05)
            }
        }
        
        latest_data.update(data)
        stats["packets_received"] += 1
        
        if connected_clients:
            msg = json.dumps(data)
            await asyncio.gather(
                *[client.send(msg) for client in connected_clients],
                return_exceptions=True
            )
        
        await asyncio.sleep(0.1)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n[EXIT] Shutting down...")
