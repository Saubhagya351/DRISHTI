'use client';

import { useState } from 'react';
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Download, Calendar as CalendarIcon, TrendingUp, TrendingDown } from 'lucide-react';

// Mock Data
const generateMockData = () => {
  const data = [];
  let time = new Date('2026-07-04T10:00:00Z').getTime();
  for(let i=0; i<60; i++) {
    data.push({
      time: new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      speedA: 50 + Math.random() * 40 + Math.sin(i/5) * 20,
      speedB: 45 + Math.random() * 30 + Math.cos(i/5) * 15,
      distance: 100 + Math.random() * 50 + Math.sin(i/3) * 40,
      events: Math.random() > 0.8 ? 1 : 0
    });
    time += 60000; // 1 min intervals
  }
  return data;
};

const mockData = generateMockData();

const KPI = ({ title, value, trend, isGood }: any) => (
  <div className="bg-zinc-800/50 border border-white/5 rounded-xl p-6 relative overflow-hidden">
    <div className={`absolute left-0 top-0 bottom-0 w-1 ${isGood ? 'bg-emerald-500' : 'bg-amber-500'}`} />
    <h3 className="text-zinc-400 text-sm font-medium mb-2">{title}</h3>
    <div className="flex items-end gap-3">
      <span className="text-3xl font-bold font-mono text-zinc-100">{value}</span>
      <div className={`flex items-center gap-1 text-sm font-medium mb-1 ${isGood ? 'text-emerald-400' : 'text-amber-400'}`}>
        {isGood ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
        {trend}
      </div>
    </div>
  </div>
);

export default function Analytics() {
  const [timeRange, setTimeRange] = useState('1H');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between bg-zinc-900/60 p-4 rounded-xl border border-white/5 backdrop-blur-md">
        <div className="flex gap-2">
          {['1H', '1D', '1W', '1M'].map(range => (
            <button 
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                timeRange === range ? 'bg-blue-500 text-white' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              {range}
            </button>
          ))}
          <button className="flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors">
            <CalendarIcon className="w-4 h-4" /> Custom
          </button>
        </div>
        
        <button className="flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium bg-zinc-100 text-zinc-900 hover:bg-white transition-colors">
          <Download className="w-4 h-4" /> Export Report
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPI title="Collisions Avoided" value="3" trend="2% (WoW)" isGood={true} />
        <KPI title="Avg TTC at Risk" value="1.8s" trend="5% (WoW)" isGood={true} />
        <KPI title="Max Distance" value="245cm" trend="3% (WoW)" isGood={false} />
        <KPI title="Min Distance" value="32cm" trend="8% (WoW)" isGood={true} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Speed Chart */}
        <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-6">
          <h3 className="text-lg font-bold text-zinc-100 mb-6 tracking-tight">Speed Profile (cm/s)</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer>
              <LineChart data={mockData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="time" stroke="#6B7280" fontSize={12} tickMargin={10} />
                <YAxis stroke="#6B7280" fontSize={12} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#F3F4F6' }}
                  itemStyle={{ color: '#F3F4F6' }}
                />
                <Legend />
                <Line type="monotone" dataKey="speedA" name="Train A" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="speedB" name="Train B" stroke="#F59E0B" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distance Chart */}
        <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-6">
          <h3 className="text-lg font-bold text-zinc-100 mb-6 tracking-tight">Distance Over Time (cm)</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer>
              <AreaChart data={mockData}>
                <defs>
                  <linearGradient id="colorDistance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="time" stroke="#6B7280" fontSize={12} tickMargin={10} />
                <YAxis stroke="#6B7280" fontSize={12} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#F3F4F6' }}
                />
                <Area type="monotone" dataKey="distance" name="Separation" stroke="#10B981" fillOpacity={1} fill="url(#colorDistance)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
