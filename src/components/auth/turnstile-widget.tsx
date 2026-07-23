"use client";

import React, { useEffect, useRef, useCallback } from "react";

interface TurnstileWidgetProps {
  siteKey: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "compact";
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: (error: string) => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: string | HTMLElement, options: Record<string, unknown>) => string;
      remove: (widgetId: string) => void;
      reset: (widgetId: string) => void;
    };
    onTurnstileLoad?: () => void;
  }
}

export function TurnstileWidget({
  siteKey,
  action,
  theme = "auto",
  size = "normal",
  onVerify,
  onExpire,
  onError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const handleVerify = useCallback(
    (token: string) => {
      onVerify(token);
    },
    [onVerify]
  );

  const handleExpire = useCallback(() => {
    onExpire?.();
  }, [onExpire]);

  const handleError = useCallback(
    (err: unknown) => {
      onError?.(String(err));
    },
    [onError]
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const loadTurnstile = () => {
      if (!window.turnstile || !containerRef.current) return;

      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        action,
        theme,
        size,
        callback: handleVerify,
        "expired-callback": handleExpire,
        "error-callback": handleError,
      });
    };

    if (window.turnstile) {
      loadTurnstile();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = loadTurnstile;
    script.onerror = () => onError?.("Failed to load Turnstile");
    document.head.appendChild(script);

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
    };
  }, [siteKey, action, theme, size, handleVerify, handleExpire, handleError]);

  return <div ref={containerRef} className="cf-turnstile" />;
}

export function TurnstileHiddenField({ token }: { token: string }) {
  return <input type="hidden" name="cf-turnstile-response" value={token} />;
}
