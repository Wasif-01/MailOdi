"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

async function getPublicKey() {
  const response = await fetch("/api/push/public-key", { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Push keys are not configured yet.");
  }

  const data = (await response.json()) as { publicKey: string };
  return data.publicKey;
}

export function PushNotificationSetup() {
  const [status, setStatus] = useState<"checking" | "unsupported" | "ready" | "enabled" | "blocked" | "error">("checking");
  const [message, setMessage] = useState("Checking notification support...");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setStatus("unsupported");
      setMessage("Browser alerts are not supported on this device yet.");
      return;
    }

    if (Notification.permission === "granted") {
      setStatus("enabled");
      setMessage("Browser alerts are enabled for urgent Mailodi emails.");
      return;
    }

    if (Notification.permission === "denied") {
      setStatus("blocked");
      setMessage("Browser alerts are blocked. Enable notifications from browser settings to use this.");
      return;
    }

    setStatus("ready");
    setMessage("Enable outside-app alerts for important emails.");
  }, []);

  async function enableNotifications() {
    try {
      setStatus("checking");
      setMessage("Preparing browser alerts...");

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "ready");
        setMessage(permission === "denied" ? "Browser alerts are blocked in this browser." : "Notification permission was not enabled.");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      const publicKey = await getPublicKey();
      const existingSubscription = await registration.pushManager.getSubscription();
      const subscription = existingSubscription ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });

      if (!response.ok) {
        throw new Error("Could not save this browser for alerts.");
      }

      setStatus("enabled");
      setMessage("Browser alerts are enabled for urgent Mailodi emails.");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Could not enable browser alerts.";
      setStatus("error");
      setMessage(errorMessage);
    }
  }

  return (
    <div className={`pushSetup ${status}`}>
      <div>
        <strong>Outside-app alerts</strong>
        <p>{message}</p>
      </div>
      {status === "ready" || status === "error" ? (
        <button type="button" onClick={enableNotifications}>Enable alerts</button>
      ) : null}
    </div>
  );
}
