/* ═══════════════════════════════════════════════════════════════
   TRAIN ANTI-COLLISION SYSTEM — Dashboard Logic
   Real-time WebSocket data visualization with canvas gauges
   ═══════════════════════════════════════════════════════════════ */

// ─── Configuration ───────────────────────────────────────────
const WS_URL = `ws://${window.location.hostname || 'localhost'}:8765`;
const RECONNECT_DELAY = 3000;
const MAX_LOG_ENTRIES = 100;

// ─── State ───────────────────────────────────────────────────
let ws = null;
let packetCount = 0;
let lastAlertLevel = 0;
let isConnected = false;


// ═══════════════════════════════════════════════════════════════
//  WEBSOCKET CONNECTION
// ═══════════════════════════════════════════════════════════════
function connectWebSocket() {
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
        isConnected = true;
        document.getElementById('wsIndicator').className = 'indicator connected';
        document.getElementById('wsStatus').textContent = 'Connected';
        addLog('Connected to tower bridge', 'success');
    };

    ws.onclose = () => {
        isConnected = false;
        document.getElementById('wsIndicator').className = 'indicator disconnected';
        document.getElementById('wsStatus').textContent = 'Disconnected';
        addLog('Connection lost. Reconnecting...', 'warn');
        setTimeout(connectWebSocket, RECONNECT_DELAY);
    };

    ws.onerror = () => {
        addLog('WebSocket error', 'danger');
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            packetCount++;
            document.getElementById('packetCount').textContent = packetCount;
            updateDashboard(data);
        } catch (e) {
            console.error('Parse error:', e);
        }
    };
}


// ═══════════════════════════════════════════════════════════════
//  MAIN UPDATE FUNCTION
// ═══════════════════════════════════════════════════════════════
function updateDashboard(data) {
    // Skip non-data messages
    if (data.status) return;

    // ── Update Alert Banner ──
    updateAlertBanner(data.alert);

    // ── Update Metrics ──
    updateMetrics(data);

    // ── Update Train A ──
    if (data.a) updateTrainCard('A', data.a);

    // ── Update Train B ──
    if (data.b) updateTrainCard('B', data.b);
}


// ═══════════════════════════════════════════════════════════════
//  ALERT BANNER UPDATE
// ═══════════════════════════════════════════════════════════════
function updateAlertBanner(level) {
    const banner = document.getElementById('alertBanner');
    const alertText = document.getElementById('alertLevel');
    
    const configs = {
        0: { class: 'alert-ok', icon: '✅', text: 'ALL CLEAR', color: 'value-ok' },
        1: { class: 'alert-caution', icon: '⚠️', text: 'CAUTION', color: 'value-caution' },
        2: { class: 'alert-danger', icon: '🔶', text: 'DANGER', color: 'value-danger' },
        3: { class: 'alert-emergency', icon: '🚨', text: 'EMERGENCY', color: 'value-emergency' }
    };

    const cfg = configs[level] || configs[0];
    banner.className = `alert-banner ${cfg.class}`;
    banner.querySelector('.alert-icon').textContent = cfg.icon;
    banner.querySelector('.alert-text').textContent = cfg.text;
    
    alertText.textContent = cfg.text;
    alertText.className = `metric-value ${cfg.color}`;

    // Log alert level changes
    if (level !== lastAlertLevel) {
        if (level > lastAlertLevel) {
            addLog(`Alert escalated to ${cfg.text}`, level >= 3 ? 'emergency' : level >= 2 ? 'danger' : 'warn');
        } else {
            addLog(`Alert de-escalated to ${cfg.text}`, 'success');
        }
        lastAlertLevel = level;
    }
}


// ═══════════════════════════════════════════════════════════════
//  METRICS UPDATE
// ═══════════════════════════════════════════════════════════════
function updateMetrics(data) {
    // Distance
    const distEl = document.getElementById('distValue');
    const dist = data.dist;
    if (dist !== undefined && dist < 65535) {
        distEl.textContent = `${dist} mm`;
        const distPct = Math.min(100, (dist / 2000) * 100);
        const distBar = document.querySelector('#distCard .metric-bar-fill');
        distBar.style.width = `${distPct}%`;
        
        if (dist < 200) {
            distEl.className = 'metric-value value-emergency';
            distBar.style.background = 'linear-gradient(90deg, #ef4444, #dc2626)';
        } else if (dist < 500) {
            distEl.className = 'metric-value value-danger';
            distBar.style.background = 'linear-gradient(90deg, #f97316, #ea580c)';
        } else if (dist < 1000) {
            distEl.className = 'metric-value value-caution';
            distBar.style.background = 'linear-gradient(90deg, #eab308, #ca8a04)';
        } else {
            distEl.className = 'metric-value value-ok';
            distBar.style.background = 'linear-gradient(90deg, #22c55e, #22d3ee)';
        }
    } else {
        distEl.textContent = '— mm';
        distEl.className = 'metric-value';
    }

    // TTC
    const ttcEl = document.getElementById('ttcValue');
    const ttc = data.ttc;
    if (ttc !== undefined && ttc < 65535) {
        if (ttc > 10000) {
            ttcEl.textContent = `${(ttc / 1000).toFixed(1)}s`;
        } else {
            ttcEl.textContent = `${ttc} ms`;
        }
        const ttcPct = Math.min(100, (ttc / 5000) * 100);
        const ttcBar = document.querySelector('#ttcCard .metric-bar-fill');
        ttcBar.style.width = `${ttcPct}%`;
        
        if (ttc < 1000) {
            ttcEl.className = 'metric-value value-emergency';
        } else if (ttc < 2500) {
            ttcEl.className = 'metric-value value-danger';
        } else {
            ttcEl.className = 'metric-value value-ok';
        }
    } else {
        ttcEl.textContent = 'No Risk';
        ttcEl.className = 'metric-value value-ok';
    }

    // Track status
    const trackEl = document.getElementById('trackStatus');
    if (data.same_track) {
        trackEl.textContent = '⚠ SAME TRACK';
        trackEl.className = 'metric-value value-danger';
    } else {
        trackEl.textContent = '✓ Different';
        trackEl.className = 'metric-value value-ok';
    }
}


// ═══════════════════════════════════════════════════════════════
//  TRAIN CARD UPDATE
// ═══════════════════════════════════════════════════════════════
function updateTrainCard(id, train) {
    const prefix = id === 'A' ? 'A' : 'B';
    const statusEl = document.getElementById(`train${prefix}Status`);
    const card = document.getElementById(`train${prefix}Card`);

    if (train.on) {
        statusEl.textContent = 'ONLINE';
        statusEl.className = 'train-status online';
        card.classList.remove('alert-active');

        // Speed
        document.getElementById(`speedValue${prefix}`).textContent = `${train.spd} mm/s`;
        drawGauge(`speedGauge${prefix}`, train.spd, 500, 'mm/s',
            id === 'A' ? '#6366f1' : '#22d3ee');

        // Ultrasonic distance
        document.getElementById(`distValue${prefix}`).textContent = `${train.us} mm`;
        drawGauge(`distGauge${prefix}`, train.us, 2000, 'mm',
            train.us < 150 ? '#ef4444' : train.us < 300 ? '#f97316' : '#22c55e');

        // Direction
        const dirMap = { 0: '⏹ STOP', 1: '▶ FWD', 2: '◀ REV' };
        document.getElementById(`dir${prefix}`).textContent = dirMap[train.dir] || '—';

        // PWM
        document.getElementById(`pwm${prefix}`).textContent = train.pwm;

        // Track type
        const trackMap = { 0: '❓ Unknown', 1: '━ Solid', 2: '┅ Dashed' };
        document.getElementById(`track${prefix}`).textContent = trackMap[train.trk] || '—';

        // Line position
        const pos = train.pos;
        const posEl = document.getElementById(`pos${prefix}`);
        posEl.textContent = pos > 0 ? `→${pos}` : pos < 0 ? `${pos}←` : '•0';

        // Brake state
        const brakeMap = { 0: '—', 1: 'Coast', 2: 'Active', 3: '🛑 EMERGENCY' };
        const brakeEl = document.getElementById(`brake${prefix}`);
        brakeEl.textContent = brakeMap[train.brk] || '—';
        if (train.brk === 3) {
            brakeEl.className = 'data-value value-emergency';
            card.classList.add('alert-active');
        } else {
            brakeEl.className = 'data-value';
        }

        // IR Pattern
        const irBits = (train.ir >>> 0).toString(2).padStart(4, '0');
        document.getElementById(`ir${prefix}`).textContent = irBits;

        // IR dot visualization
        for (let i = 0; i < 4; i++) {
            const dot = document.getElementById(`ir${prefix}${i + 1}`);
            if (train.ir & (1 << i)) {
                dot.classList.add('active');
            } else {
                dot.classList.remove('active');
            }
        }

        // Packets
        document.getElementById(`pkt${prefix}`).textContent = train.pkt;
        document.getElementById(`loss${prefix}`).textContent = train.loss;
    } else {
        statusEl.textContent = 'OFFLINE';
        statusEl.className = 'train-status offline';
    }
}


// ═══════════════════════════════════════════════════════════════
//  CANVAS GAUGE DRAWING
// ═══════════════════════════════════════════════════════════════
function drawGauge(canvasId, value, maxValue, unit, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const centerX = w / 2;
    const centerY = h - 10;
    const radius = Math.min(w, h) - 25;

    ctx.clearRect(0, 0, w, h);

    const startAngle = Math.PI;
    const endAngle = 2 * Math.PI;
    const pct = Math.min(1, Math.max(0, value / maxValue));
    const valueAngle = startAngle + pct * Math.PI;

    // Background arc
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, startAngle, endAngle);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Value arc
    if (pct > 0.01) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, startAngle, valueAngle);
        
        const gradient = ctx.createLinearGradient(0, centerY, w, centerY);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, shadeColor(color, 30));
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Glow effect
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, valueAngle - 0.05, valueAngle);
        ctx.strokeStyle = color;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // Center value text
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(value, centerX, centerY - 5);
}

function shadeColor(color, percent) {
    // Simple color lightening
    let r = parseInt(color.slice(1, 3), 16);
    let g = parseInt(color.slice(3, 5), 16);
    let b = parseInt(color.slice(5, 7), 16);
    r = Math.min(255, r + percent);
    g = Math.min(255, g + percent);
    b = Math.min(255, b + percent);
    return `rgb(${r},${g},${b})`;
}


// ═══════════════════════════════════════════════════════════════
//  CONTROL COMMANDS
// ═══════════════════════════════════════════════════════════════
function sendCommand(cmd) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        const msg = JSON.stringify({ cmd: cmd });
        ws.send(msg);
        addLog(`Sent command: ${cmd.toUpperCase()}`,
            cmd === 'emergency' ? 'emergency' : 'success');
    } else {
        addLog('Cannot send: not connected', 'danger');
    }
}

function sendSpeedCommand() {
    const val = document.getElementById('speedSlider').value;
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ cmd: 'speed', val: parseInt(val) }));
        addLog(`Speed override: PWM ${val}`, 'info');
    }
}


// ═══════════════════════════════════════════════════════════════
//  EVENT LOG
// ═══════════════════════════════════════════════════════════════
function addLog(message, level = 'info') {
    const container = document.getElementById('logContainer');
    const entry = document.createElement('div');
    
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    entry.className = `log-entry log-${level}`;
    entry.textContent = `[${time}] ${message}`;
    
    container.appendChild(entry);
    
    // Remove old entries
    while (container.children.length > MAX_LOG_ENTRIES) {
        container.removeChild(container.firstChild);
    }
    
    // Auto-scroll
    container.scrollTop = container.scrollHeight;
}


// ═══════════════════════════════════════════════════════════════
//  INITIALIZATION
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    // Speed slider live value
    const slider = document.getElementById('speedSlider');
    const sliderVal = document.getElementById('speedSliderVal');
    slider.addEventListener('input', () => {
        sliderVal.textContent = slider.value;
    });

    // IR dot labels
    const labels = ['L-Out', 'L-In', 'R-In', 'R-Out'];
    ['A', 'B'].forEach(prefix => {
        for (let i = 0; i < 4; i++) {
            const dot = document.getElementById(`ir${prefix}${i + 1}`);
            if (dot) dot.setAttribute('data-label', labels[i]);
        }
    });

    // Draw initial empty gauges
    ['speedGaugeA', 'distGaugeA', 'speedGaugeB', 'distGaugeB'].forEach(id => {
        drawGauge(id, 0, 500, '', '#333');
    });

    // Connect WebSocket
    connectWebSocket();

    addLog('Dashboard loaded. Connecting to tower bridge...', 'info');
});
