'use client';

import { useState } from 'react';
import { Save, AlertTriangle, ShieldAlert, Zap, RefreshCw } from 'lucide-react';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('safety');
  
  const [cautionTTC, setCautionTTC] = useState(2.0);
  const [warningTTC, setWarningTTC] = useState(1.0);
  const [criticalTTC, setCriticalTTC] = useState(0.1);
  
  const hasChanges = false; // Mock

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/10 pb-4">
        {[
          { id: 'safety', label: 'Safety Parameters' },
          { id: 'network', label: 'Network' },
          { id: 'firmware', label: 'Firmware' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab.id ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'safety' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/60 border border-white/5 rounded-xl p-6">
            <h2 className="text-xl font-bold text-zinc-100 mb-6 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-blue-500" />
              Collision Thresholds
            </h2>
            
            <div className="space-y-8">
              {/* Caution */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-amber-500 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    CAUTION Threshold (TTC Seconds)
                  </label>
                  <span className="text-sm text-zinc-400">{cautionTTC.toFixed(1)}s</span>
                </div>
                <input 
                  type="range" min="1" max="5" step="0.1" 
                  value={cautionTTC} onChange={(e) => setCautionTTC(parseFloat(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              {/* Warning */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-red-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    WARNING Threshold (TTC Seconds)
                  </label>
                  <span className="text-sm text-zinc-400">{warningTTC.toFixed(1)}s</span>
                </div>
                <input 
                  type="range" min="0.5" max="3" step="0.1" 
                  value={warningTTC} onChange={(e) => setWarningTTC(parseFloat(e.target.value))}
                  className="w-full accent-red-400"
                />
              </div>

              {/* Critical */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-red-600 flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    EMERGENCY Threshold (TTC Seconds)
                  </label>
                  <span className="text-sm text-zinc-400">{criticalTTC.toFixed(2)}s</span>
                </div>
                <input 
                  type="range" min="0.05" max="1" step="0.05" 
                  value={criticalTTC} onChange={(e) => setCriticalTTC(parseFloat(e.target.value))}
                  className="w-full accent-red-600"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-4">
            <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-zinc-200 transition-colors">
              <RefreshCw className="w-4 h-4" /> Reset to Default
            </button>
            <button className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-colors ${
              hasChanges ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20' : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}>
              <Save className="w-4 h-4" /> Apply Changes
            </button>
          </div>
        </div>
      )}

      {activeTab === 'firmware' && (
        <div className="bg-zinc-900/60 border border-white/5 rounded-xl p-6">
          <h2 className="text-xl font-bold text-zinc-100 mb-6">Firmware Management</h2>
          <div className="space-y-4 text-zinc-400 text-sm">
            <p>Train A: v2.3.1 (Current)</p>
            <p>Train B: v2.3.1 (Current)</p>
            <p>Tower: v1.8.2 (Current)</p>
          </div>
        </div>
      )}
    </div>
  );
}
