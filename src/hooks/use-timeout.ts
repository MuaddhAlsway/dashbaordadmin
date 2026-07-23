"use client";

import { useState, useCallback } from "react";

interface UseTimeoutReturn {
  isPending: boolean;
  start: (callback: () => void) => void;
  cancel: () => void;
}

export function useTimeout(ms: number): UseTimeoutReturn {
  const [isPending, setIsPending] = useState(false);

  const start = useCallback(
    (callback: () => void) => {
      setIsPending(true);
      const timer = setTimeout(() => {
        setIsPending(false);
        callback();
      }, ms);

      return () => clearTimeout(timer);
    },
    [ms]
  );

  const cancel = useCallback(() => {
    setIsPending(false);
  }, []);

  return { isPending, start, cancel };
}

export function useInactivityTimer(
  onInactive: () => void,
  timeoutMs: number = 30 * 60 * 1000
) {
  const resetTimer = useCallback(() => {
    const timer = setTimeout(onInactive, timeoutMs);

    const handleActivity = () => {
      clearTimeout(timer);
      resetTimer();
    };

    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("keypress", handleActivity);
    window.addEventListener("click", handleActivity);
    window.addEventListener("scroll", handleActivity);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("keypress", handleActivity);
      window.removeEventListener("click", handleActivity);
      window.removeEventListener("scroll", handleActivity);
    };
  }, [onInactive, timeoutMs]);

  useState(() => {
    return resetTimer();
  });
}
