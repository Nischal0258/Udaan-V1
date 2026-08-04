"use client";

import { useEffect, useRef } from "react";
import { liquidGlass, LiquidGlassOptions } from "@/lib/liquid-glass";

export function useLiquidGlass(options?: LiquidGlassOptions) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const glass = liquidGlass(ref.current, options);
    
    return () => {
      if (glass) glass.destroy();
    };
  }, [options]);

  return ref;
}
