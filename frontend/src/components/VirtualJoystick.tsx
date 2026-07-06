'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';

interface VirtualJoystickProps {
  onChange: (value: number) => void;
  disabled?: boolean;
  colorClass: string;
}

export default function VirtualJoystick({ onChange, disabled, colorClass }: VirtualJoystickProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const [isDragging, setIsDragging] = useState(false);
  
  // PWM mapping:
  // Center (0) = 0 PWM
  // Top (-120px) = +255 PWM (FWD)
  // Bottom (+120px) = -255 PWM (REV)
  
  // We transform the pixel value (-120 to 120) to PWM (-255 to 255)
  const pwmValue = useTransform(y, [-120, 120], [255, -255]);

  useEffect(() => {
    const unsubscribe = pwmValue.on('change', (latest) => {
      if (isDragging) {
        // Dead zone of roughly 30 PWM (-15px to 15px) to easily hit STOP
        if (Math.abs(latest) < 30) {
          onChange(0);
        } else {
          onChange(Math.round(latest));
        }
      }
    });
    return () => unsubscribe();
  }, [pwmValue, isDragging, onChange]);

  const handleDragStart = () => {
    if (!disabled) setIsDragging(true);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
    // Snap back to center
    y.set(0);
    onChange(0);
  };

  // Convert color string like "blue-500" into a safe class prefix since we use it dynamically
  // If we just use shadow-${colorClass} it's already generated safely by Tailwind if it exists.
  
  return (
    <div className="relative h-[300px] w-24 flex justify-center py-4" ref={containerRef}>
      {/* Track */}
      <div className="absolute inset-y-4 w-2 bg-zinc-800 rounded-full flex flex-col justify-between py-2 items-center">
        {/* Markers */}
        <div className="w-4 h-[2px] bg-white/20"></div>
        <div className="w-6 h-[2px] bg-white/40"></div>
        <div className="w-4 h-[2px] bg-white/20"></div>
      </div>
      
      {/* Draggable Thumb */}
      <motion.div
        className={`w-16 h-16 rounded-full bg-zinc-800 border-2 flex items-center justify-center shadow-xl cursor-grab active:cursor-grabbing z-20 ${
          disabled ? 'opacity-50 border-zinc-700' : `border-${colorClass} shadow-[0_0_20px_var(--tw-shadow-color)] shadow-${colorClass}`
        }`}
        style={{ y }}
        drag={disabled ? false : "y"}
        dragConstraints={{ top: -120, bottom: 120 }}
        dragElastic={0.1}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        animate={{ scale: isDragging ? 1.1 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      >
        <div className="flex flex-col gap-1 items-center justify-center pointer-events-none">
          <div className="w-4 h-[2px] bg-zinc-500 rounded-full"></div>
          <div className="w-4 h-[2px] bg-zinc-500 rounded-full"></div>
          <div className="w-4 h-[2px] bg-zinc-500 rounded-full"></div>
        </div>
      </motion.div>
      
      {/* Visual Feedback text */}
      <div className="absolute -right-8 top-1/2 -translate-y-1/2 flex flex-col items-center opacity-30">
        <span className="text-[10px] uppercase font-bold text-zinc-400 mb-8 tracking-widest">FWD</span>
        <span className="text-[10px] uppercase font-bold text-zinc-400 mt-8 tracking-widest">REV</span>
      </div>
    </div>
  );
}
