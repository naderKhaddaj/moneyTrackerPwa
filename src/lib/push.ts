import webpush from "web-push";
import { db } from "@/lib/firebase";

const SUBS_COLLECTION = "pushSubscriptions";
const DEFAULT_CONTACT = "mailto:alerts@moneytracker.app";

let webPushConfigured = false;

export type StoredPushSubscription = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
};

export type PushNotificationPayload = {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  icon?: string;
};

function ensureWebPushConfigured() {
  if (webPushConfigured) {
    return;
  }
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    throw new Error("Missing VAPID keys. Set PUSH_VAPID_PUBLIC_KEY and PUSH_VAPID_PRIVATE_KEY.");
  }
  const contact = process.env.PUSH_CONTACT_EMAIL || DEFAULT_CONTACT;
  const contactAddress = contact.startsWith("mailto:") ? contact : `mailto:${contact}`;
  webpush.setVapidDetails(contactAddress, publicKey, privateKey);
  webPushConfigured = true;
}

export function getPublicVapidKey() {
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    throw new Error("Missing PUSH_VAPID_PUBLIC_KEY env var");
  }
  return publicKey;
}

function subscriptionDocId(userId: string, endpoint: string) {
  const encoded = Buffer.from(`${userId}:${endpoint}`).toString("base64url");
  return encoded;
}

export async function savePushSubscription(
  userId: string,
  subscription: StoredPushSubscription,
  metadata?: { userAgent?: string }
) {
  const docId = subscriptionDocId(userId, subscription.endpoint);
  const now = new Date().toISOString();
  await db
    .collection(SUBS_COLLECTION)
    .doc(docId)
    .set(
      {
        userId,
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        userAgent: metadata?.userAgent,
        updatedAt: now,
        createdAt: now,
      },
      { merge: true }
    );
}

async function listUserSubscriptions(userId: string) {
  const snapshot = await db.collection(SUBS_COLLECTION).where("userId", "==", userId).get();
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    data: doc.data() as StoredPushSubscription,
  }));
}

async function deleteSubscription(docId: string) {
  await db.collection(SUBS_COLLECTION).doc(docId).delete();
}

export async function sendNotificationToUser(userId: string, payload: PushNotificationPayload) {
  ensureWebPushConfigured();
  const subscriptions = await listUserSubscriptions(userId);
  const icon = payload.icon || "/icons/icon-192.png";
  const sendPromises = subscriptions.map(async ({ id, data }) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: data.endpoint,
          keys: data.keys,
        },
        JSON.stringify({ ...payload, icon })
      );
      return { id, ok: true };
    } catch (error: unknown) {
      const statusCode = typeof error === "object" && error !== null ? (error as { statusCode?: number }).statusCode : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await deleteSubscription(id);
      }
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Unknown push error";
      return { id, ok: false, error: message };
    }
  });

  const results = await Promise.all(sendPromises);
  const failures = results.filter((result) => !result.ok).map((result) => result.error);
  return {
    attempted: subscriptions.length,
    delivered: results.filter((result) => result.ok).length,
    failures,
  };
}
