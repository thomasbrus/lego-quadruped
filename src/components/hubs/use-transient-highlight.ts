import { useEffect, useState } from "react";

import type { HardwareHighlight } from "@/hubs";

export function useTransientHighlight() {
  const [hovered, setHovered] = useState<HardwareHighlight | null>(null);
  const [pressed, setPressed] = useState<HardwareHighlight | null>(null);

  useEffect(() => {
    if (!pressed) return;
    const clearPressed = () => setPressed(null);
    window.addEventListener("pointerup", clearPressed);
    window.addEventListener("pointercancel", clearPressed);
    window.addEventListener("blur", clearPressed);
    return () => {
      window.removeEventListener("pointerup", clearPressed);
      window.removeEventListener("pointercancel", clearPressed);
      window.removeEventListener("blur", clearPressed);
    };
  }, [pressed]);

  const clear = () => {
    setHovered(null);
    setPressed(null);
  };

  return {
    highlight: pressed ?? hovered,
    setHovered,
    setPressed,
    clear,
  };
}
