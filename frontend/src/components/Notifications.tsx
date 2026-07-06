'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useNotificationStore } from '@/store/useNotificationStore';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';
import { useEffect } from 'react';

export function ToastContainer() {
  const notifications = useNotificationStore(state => state.notifications);
  const markAsRead = useNotificationStore(state => state.markAsRead);
  
  // Only show the 3 most recent unread toasts
  const toasts = notifications.filter(n => !n.read).slice(0, 3);

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map(toast => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.9 }}
            className={`pointer-events-auto p-4 rounded-xl border flex items-start gap-3 shadow-2xl w-80 glass-panel ${
              toast.type === 'error' ? 'bg-red-500/10 border-red-500/30' :
              toast.type === 'warning' ? 'bg-amber-500/10 border-amber-500/30' :
              toast.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30' :
              'bg-blue-500/10 border-blue-500/30'
            }`}
          >
            <div className="mt-0.5">
              {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-red-400" />}
              {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
              {toast.type === 'info' && <Info className="w-5 h-5 text-blue-400" />}
            </div>
            <div className="flex-1">
              <h4 className={`text-sm font-bold ${
                toast.type === 'error' ? 'text-red-400' :
                toast.type === 'warning' ? 'text-amber-400' :
                toast.type === 'success' ? 'text-emerald-400' :
                'text-blue-400'
              }`}>{toast.title}</h4>
              <p className="text-xs text-zinc-300 mt-1">{toast.message}</p>
            </div>
            <button 
              onClick={() => markAsRead(toast.id)}
              className="text-zinc-500 hover:text-zinc-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
