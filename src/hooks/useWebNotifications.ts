import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, type WebNotificationRecord } from '../lib/api.ts';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useWebNotifications(options: {
  enabled: boolean;
  lang: 'ar' | 'en';
  chatRoomCode?: string | null;
}) {
  const { enabled, lang, chatRoomCode } = options;
  const [notifications, setNotifications] = useState<WebNotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const firstFetchRef = useRef(true);

  const showNativeNotification = useCallback(
    async (notif: WebNotificationRecord) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;
      const title = lang === 'ar' ? notif.title_ar : notif.title_en || notif.title_ar;
      const body = lang === 'ar' ? notif.body_ar : notif.body_en || notif.body_ar;

      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, {
              body,
              icon: '/pwa-192x192.png',
              tag: `pczone-${notif.id}`,
              data: { url: notif.link_url || '/' },
            });
            return;
          }
        }
        new Notification(title, { body, icon: '/pwa-192x192.png' });
      } catch {
        // Fallback silently if browser disallows immediate Notification constructor
      }
    },
    [lang]
  );

  const pollNow = useCallback(async () => {
    if (!enabled) return;
    try {
      const q = chatRoomCode ? `?roomCode=${encodeURIComponent(chatRoomCode)}` : '';
      const data = await apiFetch<{ notifications: WebNotificationRecord[]; unreadCount: number }>(
        `/api/notifications/poll${q}`
      );
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      setNotifications(list);
      setUnreadCount(Number(data.unreadCount || 0));

      if (firstFetchRef.current) {
        firstFetchRef.current = false;
        list.forEach((n) => seenIdsRef.current.add(n.id));
      } else {
        for (const n of list) {
          if (!seenIdsRef.current.has(n.id)) {
            seenIdsRef.current.add(n.id);
            if (!n.is_read) {
              void showNativeNotification(n);
            }
          }
        }
      }
    } catch {
      // ignore transient network poll errors
    }
  }, [enabled, chatRoomCode, showNativeNotification]);

  useEffect(() => {
    if (!enabled) return;
    void pollNow();
    const timer = window.setInterval(() => {
      void pollNow();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [enabled, pollNow]);

  const subscribePush = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return {
        ok: false,
        error: lang === 'ar' ? 'المتصفح لا يدعم إشعارات الويب.' : 'Notifications are not supported in this browser.',
      };
    }

    setSubscribing(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        return {
          ok: false,
          error:
            lang === 'ar'
              ? 'تم رفض إذن الإشعارات. يرجى السماح بالإشعارات من إعدادات المتصفح.'
              : 'Notification permission denied.',
        };
      }

      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          const { publicKey } = await apiFetch<{ publicKey: string }>('/api/push/vapid-public-key');
          if (publicKey) {
            let sub = await reg.pushManager.getSubscription();
            if (!sub) {
              sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey),
              });
            }
            const subJson = sub.toJSON();
            await apiFetch('/api/push/subscribe', {
              method: 'POST',
              body: JSON.stringify({
                endpoint: subJson.endpoint,
                keys: subJson.keys,
                chatRoomCode: chatRoomCode || '',
              }),
            });
            setPushSubscribed(true);
          }
        }
      }
      setPushSubscribed(true);
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || (lang === 'ar' ? 'تعذر تفعيل الإشعارات.' : 'Failed to enable notifications.'),
      };
    } finally {
      setSubscribing(false);
    }
  }, [chatRoomCode, lang]);

  const markAllRead = useCallback(async () => {
    try {
      await apiFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ roomCode: chatRoomCode || '' }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }, [chatRoomCode]);

  return {
    notifications,
    unreadCount,
    permission,
    pushSubscribed,
    subscribing,
    subscribePush,
    markAllRead,
    pollNow,
  };
}
