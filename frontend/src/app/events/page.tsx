'use client';

import React, { useState } from 'react';
import { Search, Filter, ChevronDown, ChevronRight, Download, Play } from 'lucide-react';

const mockEvents = [
  { id: 3, time: '10:45:45.320', type: 'COLLISION', desc: 'Avoided collision. TTC: 0.28s', train: 'A, B', severity: 'critical' },
  { id: 2, time: '10:45:23.100', type: 'SPEED CHANGE', desc: 'Train A reduced to 30cm/s. Reason: Deceleration', train: 'A', severity: 'warning' },
  { id: 1, time: '10:45:01.500', type: 'SYSTEM READY', desc: 'All systems ready. Tower sync established.', train: '—', severity: 'info' },
];

const severityColors: Record<string, string> = {
  critical: 'border-red-500 bg-red-500/10 text-red-400',
  warning: 'border-amber-500 bg-amber-500/10 text-amber-400',
  info: 'border-blue-500 bg-blue-500/10 text-blue-400'
};

export default function EventLog() {
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-zinc-900/60 p-4 rounded-xl border border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-zinc-800/50 border border-white/10 rounded-lg px-3 py-2 w-full md:w-64">
            <Search className="w-4 h-4 text-zinc-400" />
            <input 
              type="text" 
              placeholder="Search event name/ID..." 
              className="bg-transparent border-none outline-none text-sm text-zinc-200 w-full"
            />
          </div>
          <button className="flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors whitespace-nowrap">
            <Filter className="w-4 h-4" /> Filters
          </button>
        </div>
        
        <div className="flex gap-2 w-full md:w-auto">
          <select className="bg-zinc-800/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-300 outline-none w-full md:w-auto cursor-pointer">
            <option>Event Type: All</option>
            <option>Collision</option>
            <option>Speed</option>
            <option>System</option>
          </select>
          <select className="bg-zinc-800/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-300 outline-none w-full md:w-auto cursor-pointer">
            <option>Severity: All</option>
            <option>Critical</option>
            <option>Warning</option>
            <option>Info</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-zinc-900/40 border border-white/5 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-800/50 border-b border-white/5 text-zinc-400 font-medium">
              <tr>
                <th className="px-6 py-4 w-12"></th>
                <th className="px-6 py-4 font-semibold tracking-wider">ID</th>
                <th className="px-6 py-4 font-semibold tracking-wider">TIME</th>
                <th className="px-6 py-4 font-semibold tracking-wider">EVENT</th>
                <th className="px-6 py-4 font-semibold tracking-wider">DESCRIPTION</th>
                <th className="px-6 py-4 font-semibold tracking-wider">TRAIN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {mockEvents.map((event) => (
                <React.Fragment key={event.id}>
                  <tr 
                    className={`hover:bg-zinc-800/30 transition-colors cursor-pointer group ${expandedRow === event.id ? 'bg-zinc-800/30' : ''}`}
                    onClick={() => setExpandedRow(expandedRow === event.id ? null : event.id)}
                  >
                    <td className="px-6 py-4 text-zinc-500 group-hover:text-zinc-300">
                      {expandedRow === event.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </td>
                    <td className="px-6 py-4 text-zinc-400 font-mono">#{event.id}</td>
                    <td className="px-6 py-4 text-zinc-300 font-mono">{event.time}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold tracking-wider border ${severityColors[event.severity]}`}>
                        {event.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-zinc-300">{event.desc}</td>
                    <td className="px-6 py-4 text-zinc-400 font-medium">{event.train}</td>
                  </tr>
                  
                  {/* Expanded Row Details */}
                  {expandedRow === event.id && (
                    <tr className="bg-black/20 border-l-2 border-blue-500">
                      <td colSpan={6} className="px-16 py-6">
                        <div className="grid grid-cols-2 gap-8 text-sm">
                          <div>
                            <h4 className="font-bold text-zinc-200 mb-2 uppercase tracking-widest text-xs">Timeline</h4>
                            <ul className="space-y-2 text-zinc-400 font-mono text-xs">
                              <li>{event.time.slice(0, -3)}100: Detection (TTC calculated)</li>
                              <li>{event.time.slice(0, -3)}200: Brake command sent</li>
                              <li>{event.time.slice(0, -3)}300: Speed reduction acknowledged</li>
                            </ul>
                          </div>
                          <div>
                            <h4 className="font-bold text-zinc-200 mb-2 uppercase tracking-widest text-xs">Telemetry Snapshot</h4>
                            <div className="bg-zinc-900 rounded p-3 text-zinc-400 font-mono text-xs border border-white/5 space-y-1">
                              <p>Train A: Speed 78 → 25 cm/s, Accel: -210</p>
                              <p>Train B: Speed 52 → 42 cm/s, Accel: -25</p>
                              <p>Distance: 110cm → 45cm</p>
                            </div>
                            <div className="mt-4 flex gap-3">
                              <button className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded text-xs transition-colors border border-white/10">
                                <Download className="w-3 h-3" /> Export Event
                              </button>
                              <button className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded text-xs transition-colors border border-blue-500/20">
                                <Play className="w-3 h-3" /> Replay
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
