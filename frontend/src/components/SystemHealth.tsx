import { Activity, Radio, Cpu, Battery, Zap } from 'lucide-react';

interface SystemHealthProps {
  telemetry: any;
  isConnected: boolean;
}

export function SystemHealth({ telemetry, isConnected }: SystemHealthProps) {
  const trainA = telemetry?.a || {};
  const trainB = telemetry?.b || {};
  
  return (
    <div className="glass-panel border-2 border-white/5 rounded-2xl p-6 mb-8">
      <h3 className="text-sm font-bold tracking-widest text-zinc-400 uppercase flex items-center gap-2 mb-6">
        <Activity className="w-4 h-4" /> Global System Health
      </h3>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        
        {/* Network Health */}
        <div className="space-y-1">
          <span className="text-xs text-zinc-500 uppercase tracking-widest block font-bold">Tower Uplink</span>
          <div className="flex items-center gap-2 text-white">
            <Radio className={`w-5 h-5 ${isConnected ? 'text-emerald-500' : 'text-red-500'}`} />
            <span className="font-mono text-lg">{isConnected ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
        </div>
        
        {/* Collision Engine */}
        <div className="space-y-1">
          <span className="text-xs text-zinc-500 uppercase tracking-widest block font-bold">Collision Engine</span>
          <div className="flex items-center gap-2 text-white">
            <Cpu className={`w-5 h-5 ${telemetry.alert > 0 ? 'text-amber-500 animate-pulse' : 'text-emerald-500'}`} />
            <span className="font-mono text-lg">{telemetry.alert === 0 ? 'ACTIVE' : `ALERT L${telemetry.alert}`}</span>
          </div>
        </div>

        {/* Train A Status */}
        <div className="space-y-1">
          <span className="text-xs text-zinc-500 uppercase tracking-widest block font-bold">TRN-A Link</span>
          <div className="flex items-center gap-2 text-white">
            <Zap className={`w-5 h-5 ${trainA.on ? 'text-blue-500' : 'text-zinc-600'}`} />
            <span className="font-mono text-lg">
              {trainA.on ? `${trainA.mode === 1 ? 'MANUAL' : 'AUTO'}` : 'N/A'}
            </span>
          </div>
        </div>

        {/* Train B Status */}
        <div className="space-y-1">
          <span className="text-xs text-zinc-500 uppercase tracking-widest block font-bold">TRN-B Link</span>
          <div className="flex items-center gap-2 text-white">
            <Zap className={`w-5 h-5 ${trainB.on ? 'text-amber-500' : 'text-zinc-600'}`} />
            <span className="font-mono text-lg">
              {trainB.on ? `${trainB.mode === 1 ? 'MANUAL' : 'AUTO'}` : 'N/A'}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
