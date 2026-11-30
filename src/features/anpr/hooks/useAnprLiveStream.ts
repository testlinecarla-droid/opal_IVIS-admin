'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';

import { ENV_CONFIG } from '@/constants/config';
import { queryKeys } from '@/lib/queryKeys';

function socketOrigin(): string {
  try {
    return new URL(ENV_CONFIG.API_BASE_URL).origin;
  } catch {
    return ENV_CONFIG.API_BASE_URL;
  }
}

/**
 * Subscribes to the backend `/anpr` Socket.IO namespace and refreshes the ANPR
 * capture list whenever the camera pushes a new plate (`anpr:event`). Returns
 * whether the live socket is connected, so the UI can show a "Live" badge.
 * The list also polls (see useAnprCaptures), so a dropped socket degrades to
 * a few seconds of delay rather than a stale screen.
 */
export function useAnprLiveStream(enabled = true) {
  const queryClient = useQueryClient();
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const socket = io(`${socketOrigin()}/anpr`, {
      transports: ['websocket'],
    });

    socket.on('connect', () => setIsLive(true));
    socket.on('disconnect', () => setIsLive(false));
    socket.on('connect_error', () => setIsLive(false));
    socket.on('anpr:event', () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anprCaptures.all });
    });

    return () => {
      socket.disconnect();
      setIsLive(false);
    };
  }, [enabled, queryClient]);

  return { isLive };
}
