'use client';

import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useNotificationStore } from '@/store/useNotificationStore';

export function TelemetryListener() {
  const addNotification = useNotificationStore(state => state.addNotification);

  useEffect(() => {
    const socket = io(`http://${window.location.hostname}:3001`);
    
    let lastAlert = 0;

    socket.on('telemetry', (data: any) => {
      if (data.alert > 0 && lastAlert === 0) {
        addNotification({
          title: 'Collision Engine Active',
          message: `Alert Level ${data.alert} triggered! TTC: ${(data.ttc / 1000).toFixed(1)}s`,
          type: data.alert >= 3 ? 'error' : 'warning',
        });
      }
      lastAlert = data.alert;
    });

    socket.on('connect', () => {
      addNotification({
        title: 'Tower Connected',
        message: 'Telemetry uplink established.',
        type: 'success',
      });
    });

    socket.on('disconnect', () => {
      addNotification({
        title: 'Tower Disconnected',
        message: 'Lost telemetry uplink.',
        type: 'error',
      });
    });

    return () => {
      socket.close();
    };
  }, [addNotification]);

  return null; // Component does not render anything
}
