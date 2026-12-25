import { useCallback, useEffect, useState } from 'react';
import type { RiskLevel, WatchedLocation } from '@shared/types';
import { api } from '../services/api';

const STORAGE_KEY = 'daluyong_watchlist_v1';

const DEFAULT_WATCHLIST: WatchedLocation[] = [
  {
    id: 'navotas-default',
    name: 'Navotas / Manila Bay',
    latitude: 14.6667,
    longitude: 120.9417,
    addedAt: new Date().toISOString(),
  },
];

const RISK_ORDER: Record<RiskLevel, number> = {
  normal: 0,
  watch: 1,
  advisory: 2,
  danger: 3,
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useWatchlist() {
  const [items, setItems] = useState<WatchedLocation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as WatchedLocation[];
    } catch {
      // ignore storage errors
    }
    return DEFAULT_WATCHLIST;
  });

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  // Check existing push subscription on mount
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) {
          setPushEnabled(true);
          setPushEndpoint(sub.endpoint);
        }
      })
      .catch(() => undefined);
  }, []);

  const refreshAll = useCallback(async () => {
    if (items.length === 0) return;
    setRefreshing(true);
    try {
      const updated = await Promise.all(
        items.map(async (item) => {
          try {
            const report = await api.getLocation(item.latitude, item.longitude, item.name);
            const prevRank = item.lastRiskLevel ? RISK_ORDER[item.lastRiskLevel] : 0;
            const nextRank = RISK_ORDER[report.risk.level];

            if (
              nextRank >= 2 &&
              nextRank > prevRank &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              new Notification(`${report.risk.level.toUpperCase()}: ${item.name}`, {
                body: report.risk.summaryEn,
                icon: '/icon.svg',
              });
            }

            return {
              ...item,
              lastRiskLevel: report.risk.level,
              lastScore: report.risk.score,
              lastSeaLevelM: report.current.seaLevelMsl,
              lastCheckedAt: report.fetchedAt,
            };
          } catch {
            return item;
          }
        })
      );
      setItems(updated);
    } finally {
      setRefreshing(false);
    }
  }, [items]);

  // Auto-refresh watchlist every 10 minutes
  useEffect(() => {
    const timer = setInterval(() => {
      void refreshAll();
    }, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  const addLocation = useCallback((name: string, latitude: number, longitude: number) => {
    setItems((prev) => {
      const exists = prev.some(
        (p) => Math.abs(p.latitude - latitude) < 0.01 && Math.abs(p.longitude - longitude) < 0.01
      );
      if (exists) return prev;
      return [
        {
          id: `${latitude.toFixed(3)},${longitude.toFixed(3)}`,
          name,
          latitude,
          longitude,
          addedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, []);

  const removeLocation = useCallback((id: string) => {
    setItems((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const isSaved = useCallback(
    (latitude: number, longitude: number) =>
      items.some(
        (p) => Math.abs(p.latitude - latitude) < 0.01 && Math.abs(p.longitude - longitude) < 0.01
      ),
    [items]
  );

  const enablePushAlerts = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Push notifications are not supported in this browser.');
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      throw new Error('Notification permission was denied.');
    }
    const { publicKey } = await api.getVapidPublicKey();
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
    await api.subscribePush(sub.toJSON(), items);
    setPushEnabled(true);
    setPushEndpoint(sub.endpoint);
  }, [items]);

  const sendTestPush = useCallback(async () => {
    if (pushEndpoint) {
      await api.testPush(pushEndpoint);
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('Daluyong Alert Test', {
        body: 'Browser alerts are active for your watched locations.',
        icon: '/icon.svg',
      });
    }
  }, [pushEndpoint]);

  return {
    items,
    refreshing,
    pushEnabled,
    pushEndpoint,
    addLocation,
    removeLocation,
    isSaved,
    refreshAll,
    enablePushAlerts,
    sendTestPush,
  };
}
