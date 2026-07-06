'use client';

import { motion } from 'framer-motion';

interface SpeedGaugeProps {
  trainId: string;
  speed: number;
  pwm: number;
  direction: number;
}

export default function SpeedGauge({ trainId, speed, pwm, direction }: SpeedGaugeProps) {
  const maxSpeed = 300; // cm/s
  const speedRatio = Math.min(speed / maxSpeed, 1);

  const isFwd = direction === 0;
  const isRev = direction === 1;
  const isStop = direction === -1;

  // Use a unique ID for the gradient based on the train to avoid conflicts
  const gradientId = `speedGradient${trainId}`;

  return (
    <div className="glass-panel border-2 border-white/5 rounded-3xl p-8 flex flex-col items-center">
      <h3 className="text-xl font-bold tracking-tight text-zinc-100 mb-8">Train {trainId} Velocity</h3>
      
      <div className="relative w-64 h-64 mb-6">
        <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#F43F5E" />
            </linearGradient>
          </defs>
          {/* Background Track */}
          <circle 
            cx="100" cy="100" r="80" 
            fill="none" 
            stroke="rgba(255,255,255,0.05)" 
            strokeWidth="16"
            strokeDasharray="377 125"
          />
          {/* Active Speed Bar */}
          <circle 
            cx="100" cy="100" r="80" 
            fill="none" 
            stroke={`url(#${gradientId})`} 
            strokeWidth="16"
            strokeDasharray={`${speedRatio * 377} 502`}
            className="transition-all duration-300 ease-out"
          />
        </svg>

        {/* Center Display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
          <span className="text-5xl font-mono font-bold text-glow font-[var(--font-mono)]">{Math.abs(speed).toFixed(0)}</span>
          <span className="text-sm font-bold text-zinc-500 uppercase tracking-widest mt-1">cm/s</span>
        </div>
      </div>

      <div className="grid grid-cols-2 w-full gap-4">
        <div className="bg-zinc-900/50 p-4 rounded-2xl flex flex-col items-center border border-white/5">
          <span className="text-xs text-zinc-500 font-bold uppercase tracking-widest mb-1">Motor PWM</span>
          <span className="text-xl font-mono font-[var(--font-mono)] text-blue-400">{pwm}</span>
        </div>
        <div className="bg-zinc-900/50 p-4 rounded-2xl flex flex-col items-center border border-white/5">
          <span className="text-xs text-zinc-500 font-bold uppercase tracking-widest mb-1">Direction</span>
          <span className={`text-xl font-mono font-bold font-[var(--font-mono)] ${
            isFwd ? 'text-emerald-400' : isRev ? 'text-amber-400' : 'text-red-400'
          }`}>
            {isFwd ? 'FWD' : isRev ? 'REV' : 'STOP'}
          </span>
        </div>
      </div>
    </div>
  );
}
