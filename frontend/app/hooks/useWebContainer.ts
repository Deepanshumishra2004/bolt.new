"use client";

import { useEffect, useState } from "react";
import { WebContainer } from "@webcontainer/api";

// A WebContainer can only be booted once per page, so the instance is kept
// in a module level promise and shared by every consumer of this hook.
let bootPromise: Promise<WebContainer> | null = null;

function bootWebContainer(): Promise<WebContainer> {
  if (!bootPromise) {
    bootPromise = WebContainer.boot().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }

  return bootPromise;
}

export function useWebContainer() {
  const [webcontainer, setWebcontainer] = useState<WebContainer>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;

    if (typeof window !== "undefined" && !window.crossOriginIsolated) {
      setError(
        "The page is not cross-origin isolated, so WebContainer cannot start. " +
          "Make sure the COOP/COEP headers from next.config.ts are being served.",
      );
      return;
    }

    bootWebContainer()
      .then((instance) => {
        if (!cancelled) setWebcontainer(instance);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to boot WebContainer");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { webcontainer, error };
}
