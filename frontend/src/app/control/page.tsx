'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import ControlPanel from '@/components/ControlPanel';

export default function ControlPage() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [telemetry, setTelemetry] = useState<any>(null);

  useEffect(() => {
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

  const handleCommand = useCallback((trainId: string, command: string, value: number) => {
    if (socketRef.current) {
      socketRef.current.emit('train_command', {
        trainId,
        command,
        value
      });
    }
  }, []);

  const sendCommand = useCallback((cmd: string, target: string, extra?: any) => {
    if (socketRef.current) {
      socketRef.current.emit('command', { cmd, train: target, ...extra });
    }
  }, []);

  const handleModeChange = useCallback((train: string, mode: number) => {
    sendCommand('mode', train, { mode });
  }, [sendCommand]);

  const handleSpeedChange = useCallback((train: string, pwm: number, dir: number) => {
    sendCommand('speed', train, { pwm, dir });
  }, [sendCommand]);
  
  const handleEmergencyStop = () => {
    sendCommand('emergency', 'all');
  };

  if (!telemetry) {
    return (
      <div className="max-w-7xl mx-auto space-y-8 animate-pulse p-4 lg:p-8">
        <div className="h-12 w-64 bg-zinc-800/50 rounded-lg"></div>
        <div className="h-16 bg-zinc-800/50 rounded-2xl w-full"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="h-96 bg-zinc-800/50 rounded-3xl w-full"></div>
          <div className="h-96 bg-zinc-800/50 rounded-3xl w-full"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">Manual Control Center</h1>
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
        <div>
          <button 
            onClick={handleEmergencyStop} 
            className="px-8 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-500 rounded-lg font-bold text-lg border border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.3)] transition-all uppercase tracking-wider"
          >
            Emergency Stop All
          </button>
        </div>
      </header>

      {telemetry.alert > 0 && (
         <div className="bg-red-500/20 border border-red-500 text-red-400 p-4 rounded-xl flex items-center justify-center font-bold animate-pulse text-lg tracking-widest shadow-[0_0_20px_rgba(239,68,68,0.2)]">
            ⚠️ SAFETY OVERRIDE ACTIVE ⚠️
         </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ControlPanel 
           trainId="A"
           trainData={telemetry.a}
           onModeChange={(mode) => handleModeChange('A', mode)}
           onSpeedChange={(pwm, dir) => handleSpeedChange('A', pwm, dir)}
           themeColor="blue"
        />
        <ControlPanel 
           trainId="B"
           trainData={telemetry.b}
           onModeChange={(mode) => handleModeChange('B', mode)}
           onSpeedChange={(pwm, dir) => handleSpeedChange('B', pwm, dir)}
           themeColor="amber"
        />
      </div>
    </div>
  );
}
