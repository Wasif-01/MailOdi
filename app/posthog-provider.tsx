"use client";

import posthog from "posthog-js";
import { PostHogProvider as Provider } from "posthog-js/react";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const isDevelopment = process.env.NODE_ENV === "development";

if (typeof window !== "undefined" && isDevelopment) {
  console.info("Mailodi PostHog diagnostics", {
    hasPublicKey: Boolean(posthogKey),
    hasHost: Boolean(posthogHost),
    hostIsUsPostHog: posthogHost === "https://us.i.posthog.com",
  });
}

if (typeof window !== "undefined" && posthogKey && !posthog.__loaded) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    capture_pageview: false,
    autocapture: false,
    disable_session_recording: true,
    loaded: (client) => {
      if (isDevelopment) {
        client.debug(false);
        console.info("Mailodi PostHog initialized", {
          hasPublicKey: true,
          hostIsUsPostHog: posthogHost === "https://us.i.posthog.com",
          autocaptureEnabled: false,
          sessionRecordingEnabled: false,
        });
      }
    },
  });
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!posthogKey || typeof window === "undefined") {
      return;
    }

    const queryString = searchParams.toString();
    const url = queryString ? `${pathname}?${queryString}` : pathname;

    posthog.capture("$pageview", {
      path: pathname,
      url,
    });

    if (isDevelopment) {
      console.info("Mailodi PostHog pageview queued", {
        event: "$pageview",
        path: pathname,
        hasQueryString: Boolean(queryString),
      });
    }
  }, [pathname, searchParams]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  if (!posthogKey) {
    return <>{children}</>;
  }

  return (
    <Provider client={posthog}>
      <Suspense fallback={null}>
        <PostHogPageView />
      </Suspense>
      {children}
    </Provider>
  );
}
