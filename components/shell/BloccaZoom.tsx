"use client";

import { useEffect } from "react";

// iOS può ingrandire l'app anche con lo zoom spento nel viewport (due dita, un campo
// a fuoco) e poi restare così, con i pulsanti fuori dallo schermo. Qui i gesti si
// fermano e, se la pagina risulta comunque ingrandita, si torna alla misura giusta
// riscrivendo il meta viewport (iOS lo rilegge solo se cambia).
export function BloccaZoom() {
  useEffect(() => {
    const ferma = (e: Event) => e.preventDefault();
    const eventi = ["gesturestart", "gesturechange"] as const;
    for (const n of eventi) document.addEventListener(n, ferma, { passive: false });

    const vv = window.visualViewport;
    let attesa = 0;
    const controlla = () => {
      window.clearTimeout(attesa);
      if (!vv || vv.scale <= 1.01) return;
      attesa = window.setTimeout(() => {
        const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
        if (!meta || vv.scale <= 1.01) return;
        const giusto = meta.content;
        meta.content = `${giusto}, minimum-scale=1`;
        requestAnimationFrame(() => (meta.content = giusto));
      }, 250);
    };
    vv?.addEventListener("resize", controlla);
    controlla();
    return () => {
      window.clearTimeout(attesa);
      for (const n of eventi) document.removeEventListener(n, ferma);
      vv?.removeEventListener("resize", controlla);
    };
  }, []);
  return null;
}
