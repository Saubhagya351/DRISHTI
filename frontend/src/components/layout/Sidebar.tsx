'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, LineChart, List, Settings, Cpu, ActivitySquare } from 'lucide-react';
import clsx from 'clsx';
import { motion } from 'framer-motion';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/control', label: 'Manual Control', icon: Cpu },
  { href: '/health', label: 'Diagnostics', icon: ActivitySquare },
  { href: '/analytics', label: 'Analytics', icon: LineChart },
  { href: '/events', label: 'Event Log', icon: List },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-[250px] flex-shrink-0 hidden lg:flex flex-col border-r border-white/5 bg-zinc-900/40 backdrop-blur-xl h-full">
      <div className="p-6">
        <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-widest">Navigation</h2>
      </div>
      
      <nav className="flex-1 px-4 space-y-2 relative">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          
          return (
            <Link 
              key={item.href} 
              href={item.href}
              className={clsx(
                "relative flex items-center gap-3 px-4 py-3 rounded-lg transition-colors duration-200 z-10",
                isActive 
                  ? "text-blue-400 font-bold" 
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/30"
              )}
            >
              {isActive && (
                <motion.div 
                  layoutId="active-nav-bg"
                  className="absolute inset-0 bg-blue-500/10 border border-blue-500/20 rounded-lg -z-10"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-6 border-t border-white/5 mt-auto">
        <div className="flex items-center gap-3 text-zinc-400">
          <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center border border-white/10">
            <span className="text-xs font-bold text-zinc-300">OP</span>
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium text-zinc-200">System Operator</span>
            <span className="text-xs">Admin Access</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
