'use client';

import { useCallback, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ENV_CONFIG } from '@/constants/config';
import type { SyncActivityEvent, SyncCompleteEvent } from '@/features/sync/types';

function socketOrigin(): string {
  try {
    return new URL(ENV_CONFIG.API_BASE_URL).origin;
  } catch {
    return ENV_CONFIG.API_BASE_URL;
  }
}

/**
 * Live Database Sync progress over WebSocket — connects only while a sync
 * run is in flight (see DATABASE_SYNC_MAPPING_UI_PLAN.md §3). Scoped to the
 * Data Sync Mapping tab, not a persistent background connection: connect()
 * is called right before POST /sync/trigger, and the socket closes itself
 * as soon as sync:complete arrives (or the caller calls disconnect()).
 *
 * This is purely additive UI feedback — the HTTP POST /sync/trigger call
 * remains the authoritative source of the final result. If the socket
 * connection drops mid-run, the sync itself is unaffected.
 */
export function useSyncActivityStream() {
  const [activity, setActivity] = useState<SyncActivityEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setIsConnected(false);
  }, []);

  const connect = useCallback(
    (onComplete: (result: SyncCompleteEvent) => void) => {
      setActivity([]);
      const socket = io(`${socketOrigin()}/sync`, {
        transports: ['websocket'],
      });
      socketRef.current = socket;

      socket.on('connect', () => setIsConnected(true));
      socket.on('disconnect', () => setIsConnected(false));

      socket.on('sync:activity', (event: SyncActivityEvent) => {
        setActivity((prev) => [...prev, event]);
      });

      socket.on('sync:complete', (event: SyncCompleteEvent) => {
        onComplete(event);
        disconnect();
      });

      return socket;
    },
    [disconnect],
  );

  return { activity, isConnected, connect, disconnect };
}
