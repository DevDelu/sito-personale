import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./reset-password-form";
import { appViewport } from "@/lib/app-viewport";
import { getUser } from "@/lib/supabase/dal";
import { isOwner } from "@/lib/supabase/owner";

export const metadata: Metadata = { title: "Reimposta password" };
export const viewport = appViewport;

export default async function ResetPasswordPage() {
  // Stessa condizione che updatePassword controlla al salvataggio: serve solo a
  // dirlo prima di far compilare il modulo. Il controllo nell'azione resta.
  // La sessione di recupero arriva nei cookie da /auth/callback.
  const user = await getUser();

  return (
    <main className="app-shell flex min-h-[100dvh] flex-1 flex-col items-center justify-center gap-8 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <h1 className="font-display text-2xl font-semibold tracking-tight">
        Reimposta password
      </h1>
      {isOwner(user?.email) ? (
        <ResetPasswordForm />
      ) : (
        <div className="flex w-full max-w-sm animate-slide-up flex-col items-center gap-4 text-center">
          <p className="text-sm text-muted">
            Il link per reimpostare la password è scaduto o non è valido.
          </p>
          <Link href="/login/recupera-password" className="btn-primary min-h-11 w-full">
            Richiedi un nuovo link
          </Link>
          <Link href="/login" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-fg md:min-h-0">
            Torna al login
          </Link>
        </div>
      )}
    </main>
  );
}
