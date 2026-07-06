'use client';

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import SpeedGauge from './SpeedGauge';
import AlertBanner from './AlertBanner';
import { TrackCanvas } from './TrackCanvas';
import { SystemHealth } from './SystemHealth';

export default function Dashboard() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [telemetry, setTelemetry] = useState<any>(null);

  useEffect(() => {
    // Connect to the backend on port 3001 using the exact same IP you loaded the page from
    const newSocket = io(`http://${window.location.hostname}:3001`);
    socketRef.current = newSocket;

    newSocket.on('connect', () => setIsConnected(true));
    newSocket.on('disconnect', () => setIsConnected(false));
    
    newSocket.on('telemetry', (data) => {
      setTelemetry(data);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const sendCommand = (cmd: string, val?: number) => {
    if (socketRef.current) {
      socketRef.current.emit('command', { cmd, val });
    }
  };

  if (!telemetry) {
    return (
      <div className="max-w-7xl mx-auto space-y-8 animate-pulse p-8">
        <div className="h-20 bg-zinc-800/50 rounded-2xl w-full"></div>
        <div className="h-64 bg-zinc-800/50 rounded-2xl w-full"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="h-80 bg-zinc-800/50 rounded-2xl w-full"></div>
          <div className="h-80 bg-zinc-800/50 rounded-2xl w-full"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Train Command Center</h1>
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              {isConnected && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
              <span className={`relative inline-flex rounded-full h-3 w-3 ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
            </span>
            <span className="text-sm text-zinc-400 font-medium">
              {isConnected ? 'Telemetry Link Active' : 'Connecting to Tower...'}
            </span>
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={() => sendCommand('resume')} className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium transition-colors border border-white/10">
            Resume Operations
          </button>
          <button onClick={() => sendCommand('emergency')} className="px-6 py-2 bg-red-600/20 hover:bg-red-600/40 text-red-500 rounded-lg font-bold border border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)] transition-all">
            EMERGENCY STOP
          </button>
        </div>
      </header>

      {/* Alert Banner */}
      <div className="mb-8">
        <AlertBanner level={telemetry.alert} ttc={telemetry.ttc} distance={telemetry.dist} />
      </div>

      {/* System Health */}
      <SystemHealth telemetry={telemetry} isConnected={isConnected} />

      {/* Live Track Canvas */}
      <div className="mb-8">
        <TrackCanvas 
          trainA={{ speed: telemetry.a?.spd || 0, distance: telemetry.a?.us || 0, on: telemetry.a?.on || false }}
          trainB={{ speed: telemetry.b?.spd || 0, distance: telemetry.b?.us || 0, on: telemetry.b?.on || false }}
          alertLevel={telemetry.alert}
          ttc={telemetry.ttc}
          globalDistance={telemetry.dist}
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Train A */}
        <div className={`transition-opacity duration-500 ${telemetry.a?.on ? 'opacity-100' : 'opacity-50 grayscale'}`}>
          <SpeedGauge 
            trainId="A" 
            speed={telemetry.a?.spd || 0} 
            pwm={telemetry.a?.pwm || 0}
            direction={telemetry.a?.dir || 0}
          />
        </div>

        {/* Train B */}
        <div className={`transition-opacity duration-500 ${telemetry.b?.on ? 'opacity-100' : 'opacity-50 grayscale'}`}>
          <SpeedGauge 
            trainId="B" 
            speed={telemetry.b?.spd || 0} 
            pwm={telemetry.b?.pwm || 0}
            direction={telemetry.b?.dir || 0}
          />
        </div>
      </div>
    </div>
  );
}
