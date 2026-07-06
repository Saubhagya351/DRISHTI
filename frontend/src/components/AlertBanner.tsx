'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ShieldCheck, AlertOctagon } from 'lucide-react';

interface AlertBannerProps {
  level: number;
  ttc: number;
  distance: number;
}

export default function AlertBanner({ level, ttc, distance }: AlertBannerProps) {
  let config = {
    color: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    icon: <ShieldCheck className="w-8 h-8" />,
    title: 'SYSTEM CLEAR',
    pulse: false,
  };

  if (level === 1) {
    config = {
      color: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
      icon: <AlertTriangle className="w-8 h-8" />,
      title: 'CAUTION: PROXIMITY ALERT',
      pulse: true,
    };
  } else if (level === 2) {
    config = {
      color: 'bg-orange-500/20 border-orange-500/50 text-orange-500',
      icon: <AlertTriangle className="w-8 h-8" />,
      title: 'DANGER: COLLISION IMMINENT',
      pulse: true,
    };
  } else if (level >= 3) {
    config = {
      color: 'bg-red-500/20 border-red-500/50 text-red-500 shadow-[0_0_50px_rgba(239,68,68,0.2)]',
      icon: <AlertOctagon className="w-8 h-8" />,
      title: 'EMERGENCY BRAKE ENGAGED',
      pulse: true,
    };
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={level}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className={`glass-panel border-2 rounded-2xl p-6 flex items-center justify-between ${config.color}`}
      >
        <div className="flex items-center gap-6">
          <motion.div
            animate={config.pulse ? { scale: [1, 1.2, 1], opacity: [1, 0.7, 1] } : {}}
            transition={{ repeat: Infinity, duration: 1 }}
          >
            {config.icon}
          </motion.div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-glow">{config.title}</h2>
            <p className="text-sm opacity-80 mt-1">Autonomous collision avoidance active</p>
          </div>
        </div>

        {level > 0 && (
          <div className="flex gap-8 text-right">
            <div>
              <span className="block text-xs uppercase opacity-70 mb-1">Distance</span>
              <span className="text-2xl font-mono font-bold">{distance} mm</span>
            </div>
            {ttc !== 65535 && (
              <div>
                <span className="block text-xs uppercase opacity-70 mb-1">Time to Impact</span>
                <span className="text-2xl font-mono font-bold text-glow">{(ttc / 1000).toFixed(2)}s</span>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
