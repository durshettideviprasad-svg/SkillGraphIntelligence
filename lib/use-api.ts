"use client";

import type { Dispatch, SetStateAction } from "react";
import { useEffect, useState } from "react";

interface UseApiResult<T> {
  data: T;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setData: Dispatch<SetStateAction<T>>;
}

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

async function fetchWithRetry(url: string, attempt = 1): Promise<Response> {
  const response = await fetch(url, {
    cache: "no-store",
    credentials: "include"
  });

  if (!response.ok && attempt < MAX_RETRIES) {
    await new Promise(r => setTimeout(r, RETRY_DELAY * attempt));
    return fetchWithRetry(url, attempt + 1);
  }

  return response;
}

export function useApi<T>(url: string, initialData: T, enabled = true): UseApiResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!enabled) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetchWithRetry(url);
      const payload = (await response.json()) as T & { error?: string };

      if (!response.ok) {
        if (response.status === 401) {
          window.location.href = "/auth/signin";
          return;
        }
        throw new Error(payload.error ?? `Request failed for ${url}`);
      }

      setData(payload);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Request failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [enabled, url]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void load();
      }
    }

    function handleOnline() {
      void load();
    }

    window.addEventListener("focus", handleOnline);
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("focus", handleOnline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, url]);

  return {
    data,
    loading,
    error,
    refresh: load,
    setData
  };
}
