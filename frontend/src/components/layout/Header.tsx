'use client';

import { useState } from 'react';
import { Bell, Train, Menu, Search, X } from 'lucide-react';
import { useNotificationStore } from '@/store/useNotificationStore';
import { AnimatePresence, motion } from 'framer-motion';

export function Header() {
  const [showDrawer, setShowDrawer] = useState(false);
  const notifications = useNotificationStore(state => state.notifications);
  const unreadCount = notifications.filter(n => !n.read).length;
  const markAllAsRead = useNotificationStore(state => state.markAllAsRead);

  return (
    <>
      <header className="h-16 flex items-center justify-between px-6 border-b border-white/5 bg-zinc-900/60 backdrop-blur-md sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <button className="lg:hidden p-2 text-zinc-400 hover:text-zinc-100 transition-colors">
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Train className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold tracking-tight text-zinc-100 leading-tight">TAC System</h1>
              <p className="text-[10px] text-zinc-400 font-mono tracking-widest uppercase">v2.3.1 Enterprise</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-2 bg-zinc-800/50 border border-white/10 rounded-full px-4 py-2">
            <Search className="w-4 h-4 text-zinc-400" />
            <input 
              type="text" 
              placeholder="Search system..." 
              className="bg-transparent border-none outline-none text-sm text-zinc-200 placeholder:text-zinc-500 w-48 font-mono"
            />
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              className="relative p-2 text-zinc-400 hover:text-zinc-100 transition-colors"
              onClick={() => {
                setShowDrawer(true);
                markAllAsRead();
              }}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-zinc-900"></span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Notification Drawer Overlay */}
      <AnimatePresence>
        {showDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setShowDrawer(false)}
            />
            <motion.div 
              initial={{ x: '100%' }} 
              animate={{ x: 0 }} 
              exit={{ x: '100%' }} 
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-96 max-w-full h-full glass-panel border-l border-white/10 shadow-2xl flex flex-col"
            >
              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <h2 className="text-lg font-bold">Event History</h2>
                <button onClick={() => setShowDrawer(false)} className="text-zinc-500 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {notifications.length === 0 ? (
                  <p className="text-center text-zinc-500 mt-10 text-sm">No recent events</p>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} className="bg-zinc-800/30 border border-white/5 p-4 rounded-xl">
                      <div className="flex justify-between items-start mb-1">
                        <span className={`text-sm font-bold ${
                          n.type === 'error' ? 'text-red-400' :
                          n.type === 'warning' ? 'text-amber-400' :
                          n.type === 'success' ? 'text-emerald-400' :
                          'text-blue-400'
                        }`}>{n.title}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {new Date(n.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
