'use client';

import { motion } from 'framer-motion';

interface TrackCanvasProps {
  trainA: { speed: number; distance: number; on: boolean };
  trainB: { speed: number; distance: number; on: boolean };
  alertLevel: number;
  ttc?: number;
  globalDistance?: number;
}

export function TrackCanvas({ trainA, trainB, alertLevel, ttc, globalDistance }: TrackCanvasProps) {
  // SVG viewBox
  const width = 800;
  const height = 400;
  
  // Track geometry (simple oval for demonstration)
  const trackRx = 300;
  const trackRy = 120;
  const cx = width / 2;
  const cy = height / 2;

  // Simulate train position on the oval based on their distance/speed logic
  // For a real system, you'd map distance to an angle (0 to 360).
  // Here we use a fake animated angle for demonstration if data isn't perfect.
  // We'll just position them statically based on the distance variable for now.
  
  // Fake positions for visualization (if you want real mapping, you need real coordinates)
  // eslint-disable-next-line react-hooks/purity
  const angleA = (Date.now() / 1000) * (trainA.speed / 100) % (2 * Math.PI);
  const angleB = angleA + Math.PI; // Opposite side for safety

  const getPosition = (angle: number) => ({
    x: cx + trackRx * Math.cos(angle),
    y: cy + trackRy * Math.sin(angle),
  });

  const posA = getPosition(angleA);
  const posB = getPosition(angleB);

  // Dynamic collision zone overlay
  const isDanger = alertLevel >= 2;

  return (
    <div className="w-full bg-zinc-900/40 border border-white/5 rounded-2xl overflow-hidden shadow-2xl relative">
      <div className="absolute top-4 left-4 z-10">
        <h3 className="text-sm font-bold tracking-widest text-zinc-400 uppercase">Live Track Feed</h3>
      </div>
      
      <div className="w-full h-[400px] flex items-center justify-center">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          {/* Background grid */}
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="1"/>
          </pattern>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          <defs>
            <radialGradient id="radarA">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="radarB">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* The Track */}
          <ellipse
            cx={cx}
            cy={cy}
            rx={trackRx}
            ry={trackRy}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="16"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={trackRx}
            ry={trackRy}
            fill="none"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="2"
            strokeDasharray="10 10"
          />

          {/* Collision Zone Warning */}
          {isDanger && (
            <ellipse
              cx={cx}
              cy={cy}
              rx={trackRx + 20}
              ry={trackRy + 20}
              fill="none"
              stroke="rgba(239, 68, 68, 0.2)"
              strokeWidth="40"
              className="animate-pulse"
            />
          )}

          {/* Train A */}
          {trainA.on && (
            <motion.g
              animate={{ x: posA.x, y: posA.y }}
              transition={{ type: 'spring', bounce: 0, duration: 0.1 }}
            >
              {/* Radar Sweep / Sensor Halo */}
              <circle 
                r={Math.max(12, Math.min(100, trainA.distance / 10))} 
                fill="url(#radarA)" 
                opacity="0.2" 
                className="animate-pulse"
              />
              <circle r="12" fill="#3B82F6" className="shadow-[0_0_15px_#3B82F6]" />
              <circle r="4" fill="#FFFFFF" />
              <text y="-20" textAnchor="middle" fill="#3B82F6" fontSize="12" className="font-mono font-bold font-glow">
                TRN-A
              </text>
            </motion.g>
          )}

          {/* Train B */}
          {trainB.on && (
            <motion.g
              animate={{ x: posB.x, y: posB.y }}
              transition={{ type: 'spring', bounce: 0, duration: 0.1 }}
            >
              {/* Radar Sweep / Sensor Halo */}
              <circle 
                r={Math.max(12, Math.min(100, trainB.distance / 10))} 
                fill="url(#radarB)" 
                opacity="0.2" 
                className="animate-pulse"
              />
              <circle r="12" fill="#F59E0B" className="shadow-[0_0_15px_#F59E0B]" />
              <circle r="4" fill="#FFFFFF" />
              <text y="-20" textAnchor="middle" fill="#F59E0B" fontSize="12" className="font-mono font-bold font-glow">
                TRN-B
              </text>
            </motion.g>
          )}

          {/* Collision Prediction Line */}
          {alertLevel > 0 && ttc && ttc !== 65535 && trainA.on && trainB.on && (
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <line 
                x1={posA.x} y1={posA.y} 
                x2={posB.x} y2={posB.y} 
                stroke="rgba(239, 68, 68, 0.5)" 
                strokeWidth="2" 
                strokeDasharray="5 5" 
                className="animate-pulse"
              />
              <rect 
                x={cx - 40} y={cy - 12} 
                width="80" height="24" 
                fill="#18181B" 
                stroke="rgba(239, 68, 68, 0.5)" 
                rx="4" 
              />
              <text x={cx} y={cy + 4} textAnchor="middle" fill="#FCA5A5" fontSize="12" className="font-mono font-bold font-glow">
                {(ttc / 1000).toFixed(1)}s
              </text>
            </motion.g>
          )}

        </svg>
      </div>
    </div>
  );
}
