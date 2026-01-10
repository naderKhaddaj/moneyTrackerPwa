"use client";

import { useCallback, useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData =
    typeof window === "undefined"
      ? Buffer.from(base64, "base64").toString("binary")
      : window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function postJson(url: string, payload?: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Request failed");
  }
  return response.json().catch(() => ({}));
}

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    setIsSupported(supported);
    if (supported) {
      setPermission(Notification.permission);
      navigator.serviceWorker.ready
        .then((registration) => registration.pushManager.getSubscription())
        .then((subscription) => {
          setHasSubscription(Boolean(subscription));
        })
        .catch(() => {
          setHasSubscription(false);
        });
    }
  }, []);

  const fetchPublicKey = useCallback(async () => {
    if (publicKey) {
      return publicKey;
    }
    const response = await fetch("/api/notifications/public-key");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || "Unable to load push configuration");
    }
    setPublicKey(data.publicKey);
    return data.publicKey as string;
  }, [publicKey]);

  const ensureSubscription = useCallback(async () => {
    if (!isSupported) {
      throw new Error("Push notifications are not supported on this device");
    }
    setSubscribing(true);
    try {
      const permissionResult = await Notification.requestPermission();
      setPermission(permissionResult);
      if (permissionResult !== "granted") {
        throw new Error("Notification permission was not granted");
      }
      const registration = await navigator.serviceWorker.ready.catch(() => null);
      if (!registration) {
        throw new Error("Service worker unavailable. Try refreshing the app.");
      }
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const key = await fetchPublicKey();
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        });
      }
      const subscriptionData = subscription.toJSON();
      await postJson("/api/notifications/subscribe", {
        subscription: {
          endpoint: subscriptionData.endpoint,
          keys: subscriptionData.keys,
        },
        userAgent: navigator.userAgent,
      });
      setHasSubscription(true);
      return subscription;
    } finally {
      setSubscribing(false);
    }
  }, [fetchPublicKey, isSupported]);

  const sendTestNotification = useCallback(async () => {
    await ensureSubscription();
    await postJson("/api/notifications/test");
  }, [ensureSubscription]);

  return {
    isSupported,
    permission,
    hasSubscription,
    ensureSubscription,
    subscribing,
    sendTestNotification,
  };
}
