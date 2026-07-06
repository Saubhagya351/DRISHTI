'use client';

import { useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Power, ArrowUp, ArrowDown, Hand, Zap } from 'lucide-react';
import VirtualJoystick from './VirtualJoystick';

interface ControlPanelProps {
  trainId: string;
  trainData: any;
  onModeChange: (mode: number) => void;
  onSpeedChange: (pwm: number, dir: number) => void;
  themeColor: 'blue' | 'amber';
}

export default function ControlPanel({ trainId, trainData, onModeChange, onSpeedChange, themeColor }: ControlPanelProps) {
  const isAuto = trainData?.mode === 0;
  const isManual = trainData?.mode === 1;
  const isConnected = trainData?.on;
  
  const colorMap = {
    blue: 'blue-500',
    amber: 'amber-500'
  };
  const colorClass = colorMap[themeColor];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      if (e.code === 'Space') {
        e.preventDefault();
        onSpeedChange(0, -1); // Emergency stop
      }
      if (e.key.toLowerCase() === 'm') {
        onModeChange(isManual ? 0 : 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isManual, onModeChange, onSpeedChange]);

  const handleJoystickMove = useCallback((value: number) => {
    if (!isManual) return;
    
    let pwm = Math.abs(value);
    let dir = 0; // FWD
    
    if (value === 0) {
      dir = -1; // STOP
      pwm = 0;
    } else if (value < 0) {
      dir = 1; // REV
    }
    
    onSpeedChange(pwm, dir);
  }, [isManual, onSpeedChange]);

  const handlePreset = useCallback((pwm: number, dir: number) => {
    if (isManual) {
      onSpeedChange(pwm, dir);
    }
  }, [isManual, onSpeedChange]);

  return (
    <div className={`glass-panel rounded-3xl p-6 border-t-4 border-${colorClass}`}>
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
          <span className={`w-4 h-4 rounded-full bg-${colorClass} shadow-[0_0_10px_currentColor] text-${colorClass}`}></span>
          Train {trainId}
        </h2>
        
        {/* Mode Toggle */}
        <div className="flex bg-zinc-800/50 p-1 rounded-xl border border-white/5">
          <button
            onClick={() => onModeChange(0)}
            className={`px-6 py-2 rounded-lg font-bold text-sm transition-all duration-300 ${isAuto ? `bg-emerald-500/20 text-emerald-400 border border-emerald-500/30` : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            AUTO
          </button>
          <button
            onClick={() => onModeChange(1)}
            className={`px-6 py-2 rounded-lg font-bold text-sm transition-all duration-300 ${isManual ? `bg-${colorClass}/20 text-${colorClass} border border-${colorClass}/30` : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            MANUAL
          </button>
        </div>
      </div>
      
      {/* Opacity wrapper for offline state */}
      <div className={`transition-opacity duration-300 ${!isConnected ? 'opacity-30 pointer-events-none' : ''}`}>
        
        <div className="grid grid-cols-2 gap-8">
          {/* Status Display */}
          <div className="space-y-6">
            <div className="bg-zinc-900/50 rounded-2xl p-6 border border-white/5 flex flex-col items-center justify-center">
               <span className="text-zinc-500 uppercase tracking-widest text-xs font-bold mb-2">Live Speed</span>
               <span className={`text-5xl font-mono font-bold text-white text-glow shadow-${colorClass}`}>{Math.abs(trainData?.spd || 0)}</span>
               <span className="text-zinc-600 font-mono text-sm mt-1">cm/s</span>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div className="bg-zinc-900/50 rounded-xl p-4 border border-white/5">
                 <span className="text-zinc-500 text-xs uppercase block mb-1">PWM</span>
                 <span className="text-xl font-mono text-zinc-200">{trainData?.pwm || 0}</span>
               </div>
               <div className="bg-zinc-900/50 rounded-xl p-4 border border-white/5">
                 <span className="text-zinc-500 text-xs uppercase block mb-1">DIR</span>
                 <span className="text-xl font-mono text-zinc-200">
                   {trainData?.dir === -1 ? 'STOP' : trainData?.dir === 0 ? 'FWD' : 'REV'}
                 </span>
               </div>
            </div>

            {/* Presets (Only active in manual) */}
            <div className={`space-y-2 pt-4 ${isAuto ? 'opacity-30 pointer-events-none' : ''}`}>
               <span className="text-xs font-bold text-zinc-600 uppercase tracking-wider mb-2 block">Quick Presets</span>
               <div className="grid grid-cols-3 gap-2">
                 <button onClick={() => handlePreset(80, 0)} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg py-2 text-xs font-bold">SLOW</button>
                 <button onClick={() => handlePreset(150, 0)} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg py-2 text-xs font-bold">CRUISE</button>
                 <button onClick={() => handlePreset(220, 0)} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg py-2 text-xs font-bold">FAST</button>
               </div>
               <button onClick={() => handlePreset(0, -1)} className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg py-3 text-sm font-bold uppercase mt-2">
                 Stop Train
               </button>
            </div>
          </div>

          {/* Joystick Area */}
          <div className="flex items-center justify-center bg-zinc-900/30 rounded-3xl border border-white/5 p-4 relative overflow-hidden">
             {isAuto && (
               <div className="absolute inset-0 z-10 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center flex-col">
                 <Zap className="w-8 h-8 text-emerald-500 mb-2" />
                 <span className="text-emerald-500 font-bold tracking-widest text-sm uppercase text-glow">Auto Pilot</span>
               </div>
             )}
             <VirtualJoystick 
               onChange={handleJoystickMove} 
               disabled={isAuto || !isConnected} 
               colorClass={colorMap[themeColor]} 
             />
          </div>
        </div>
      </div>
      
      {!isConnected && (
         <div className="mt-4 text-center text-red-400 text-sm font-bold animate-pulse tracking-widest uppercase">
           Train Offline
         </div>
      )}
    </div>
  );
}
