"use server";

import { Resend } from "resend";
import { getClientIp } from "@/lib/rate-limit";
import { limiteCondiviso } from "@/lib/rate-limit-condiviso";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { componiEmailContatto } from "@/lib/contatti/email";
import { esitoInvio } from "@/lib/email/esito-invio";

export type ContactState = { error?: string; success?: boolean } | undefined;

const ERRORS = {
  it: {
    required: "Compila tutti i campi.",
    invalidEmail: "Inserisci un'email valida.",
    unavailable: "Servizio momentaneamente non disponibile, riprova più tardi.",
    sendFailed: "Invio non riuscito, riprova più tardi.",
    botCheck: "Verifica anti-spam non superata, riprova.",
  },
  en: {
    required: "Please fill in all fields.",
    invalidEmail: "Enter a valid email address.",
    unavailable: "Service temporarily unavailable, please try again later.",
    sendFailed: "Sending failed, please try again later.",
    botCheck: "Anti-spam check failed, please try again.",
  },
} as const;

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const MIN_SUBMIT_MS = 1500;

export async function sendContactMessage(
  _prevState: ContactState,
  formData: FormData
): Promise<ContactState> {
  const locale = String(formData.get("locale") ?? "it") === "en" ? "en" : "it";
  const errors = ERRORS[locale];

  if (String(formData.get("azienda") ?? "").trim() !== "") {
    return { success: true };
  }

  const renderedAt = Number(formData.get("ts") ?? 0);
  if (!renderedAt || Date.now() - renderedAt < MIN_SUBMIT_MS) {
    return { success: true };
  }

  const ip = await getClientIp();
  if (!(await limiteCondiviso("contact", ip, { max: 3, windowMs: 60_000 })).allowed) {
    return { error: errors.unavailable };
  }

  const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
  if (!turnstileToken || !(await verifyTurnstileToken(turnstileToken, ip))) {
    return { error: errors.botCheck };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!name || !email || !message) {
    return { error: errors.required };
  }
  if (!isValidEmail(email)) {
    return { error: errors.invalidEmail };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL || process.env.AGENDA_ALERT_EMAIL;
  if (!apiKey || !to) {
    console.error("Contatti: impossibile inviare il messaggio (RESEND_API_KEY o CONTACT_TO_EMAIL non impostate).");
    return { error: errors.unavailable };
  }

  const resend = new Resend(apiKey);
  const esito = await esitoInvio(() =>
    resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "Portfolio <onboarding@resend.dev>",
      to,
      replyTo: email,
      ...componiEmailContatto(name, email, message),
    })
  );
  if (!esito.ok) {
    console.error("Contatti: invio email fallito.", esito.motivo);
    return { error: errors.sendFailed };
  }

  return { success: true };
}
