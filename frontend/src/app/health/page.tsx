'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Activity, Radio, Cpu, Network, Zap, Wifi } from 'lucide-react';

export default function HealthPage() {
  const [telemetry, setTelemetry] = useState<any>(null);
  
  useEffect(() => {
    const newSocket = io(`http://${window.location.hostname}:3001`);
    newSocket.on('telemetry', setTelemetry);
    return () => { newSocket.close(); };
  }, []);

  const calculateLinkQuality = (loss: number, rcvd: number) => {
    if (!rcvd) return 0;
    const lq = 100 - (loss / rcvd) * 100;
    return Math.max(0, Math.min(100, lq));
  };

  const lqA = calculateLinkQuality(telemetry?.a?.loss || 0, telemetry?.a?.pkt || 0);
  const lqB = calculateLinkQuality(telemetry?.b?.loss || 0, telemetry?.b?.pkt || 0);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2 flex items-center gap-3">
          <Activity className="w-8 h-8 text-blue-500" /> System Diagnostics
        </h1>
        <p className="text-zinc-400">Detailed hardware and network telemetry</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* NRF Network Quality */}
        <div className="glass-panel p-6 rounded-3xl border-t-4 border-emerald-500">
          <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <Network className="w-5 h-5 text-emerald-500" /> NRF24L01+ Link Quality
          </h2>
          
          <div className="space-y-6">
            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-bold text-zinc-300">Train A (Pipe 1)</span>
                <span className="text-2xl font-mono text-emerald-400">{lqA.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${lqA}%` }}></div>
              </div>
              <div className="flex justify-between text-xs text-zinc-500 mt-2 font-mono">
                <span>Pkts: {telemetry?.a?.pkt || 0}</span>
                <span>Loss: {telemetry?.a?.loss || 0}</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-bold text-zinc-300">Train B (Pipe 2)</span>
                <span className="text-2xl font-mono text-emerald-400">{lqB.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${lqB}%` }}></div>
              </div>
              <div className="flex justify-between text-xs text-zinc-500 mt-2 font-mono">
                <span>Pkts: {telemetry?.b?.pkt || 0}</span>
                <span>Loss: {telemetry?.b?.loss || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Engine Diagnostics */}
        <div className="glass-panel p-6 rounded-3xl border-t-4 border-blue-500">
          <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-500" /> Collision Engine
          </h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
               <span className="text-xs text-zinc-500 uppercase tracking-widest block mb-1">State</span>
               <span className="font-mono text-lg text-zinc-200">{telemetry?.alert === 0 ? 'NOMINAL' : `ALERT_${telemetry?.alert}`}</span>
            </div>
            <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
               <span className="text-xs text-zinc-500 uppercase tracking-widest block mb-1">Est Dist</span>
               <span className="font-mono text-lg text-zinc-200">{telemetry?.dist || 0} mm</span>
            </div>
            <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
               <span className="text-xs text-zinc-500 uppercase tracking-widest block mb-1">TTC</span>
               <span className="font-mono text-lg text-zinc-200">{telemetry?.ttc === 65535 ? 'INF' : `${(telemetry?.ttc / 1000).toFixed(2)}s`}</span>
            </div>
            <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
               <span className="text-xs text-zinc-500 uppercase tracking-widest block mb-1">Track Align</span>
               <span className="font-mono text-lg text-zinc-200">{telemetry?.same_track ? 'SAME' : 'DIFF'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
