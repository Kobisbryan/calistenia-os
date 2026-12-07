'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', listener: () => void): void;
  removeEventListener?(type: 'release', listener: () => void): void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

export interface UseWakeLockResult {
  isSupported: boolean;
  isActive: boolean;
  error: string | null;
  request: () => Promise<boolean>;
  release: () => Promise<void>;
}

/**
 * Hook React para Screen Wake Lock API com re-aquisição automática em `visibilitychange`.
 * Mantém a tela acesa durante holds isométricos e descansos no Modo Treino PWA,
 * degradando graciosamente em navegadores sem suporte.
 */
export function useWakeLock(enabled: boolean): UseWakeLockResult {
  const [isSupported, setIsSupported] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    const supported =
      typeof navigator !== 'undefined' &&
      Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock);
    setIsSupported(supported);
  }, []);

  const release = useCallback(async () => {
    const current = sentinelRef.current;
    sentinelRef.current = null;
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Ignora erro se o navegador já liberou o sentinel
      }
    }
    setIsActive(false);
  }, []);

  const request = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock) return false;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return false;
    }

    try {
      if (sentinelRef.current && !sentinelRef.current.released) {
        setIsActive(true);
        return true;
      }

      const sentinel = await nav.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsActive(true);
      setError(null);

      sentinel.addEventListener?.('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
        setIsActive(false);
      });

      return true;
    } catch (err) {
      setIsActive(false);
      setError(err instanceof Error ? err.message : 'Wake Lock indisponível');
      return false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      void release();
      return;
    }

    void request();

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && enabled) {
        void request();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      void release();
    };
  }, [enabled, request, release]);

  return {
    isSupported,
    isActive,
    error,
    request,
    release,
  };
}
