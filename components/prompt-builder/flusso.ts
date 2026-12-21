"use client";

// Chiamata a /api/prompt-builder/rifinisci con lettura del testo in streaming.
export async function rifinisciInStreaming(
  corpo: Record<string, unknown>,
  onTesto: (testoFinora: string) => void,
  segnale: AbortSignal,
): Promise<string> {
  const res = await fetch("/api/prompt-builder/rifinisci", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corpo),
    signal: segnale,
  });
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(j?.error ?? "Groq non ha risposto.");
  }
  const lettore = res.body.getReader();
  const decoder = new TextDecoder();
  let testo = "";
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    testo += decoder.decode(value, { stream: true });
    onTesto(testo);
  }
  return testo;
}
