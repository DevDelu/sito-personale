"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeroCards } from "./HeroCards";
import { ElencoCarte } from "./ElencoCarte";
import { CardEditModal } from "./CardEditModal";
import { CardDetailModal } from "./CardDetailModal";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { useCarteMutations } from "@/hooks/useCarteMutations";
import type { ModificaCartaPatch } from "@/app/(private)/carte/actions";
import type { CollectionCard } from "@/lib/carte/types";
import { mostraToast } from "@/lib/toast/bus";

export function CollectionSections({ carte }: { carte: CollectionCard[] }) {
  const router = useRouter();
  const { updateCarta, deleteCarta, pending, error } = useCarteMutations();
  const [viewing, setViewing] = useState<CollectionCard | null>(null);
  const [editing, setEditing] = useState<CollectionCard | null>(null);
  const [deleting, setDeleting] = useState<CollectionCard | null>(null);

  async function handleSave(patch: ModificaCartaPatch) {
    if (!editing) return;
    try {
      await updateCarta(editing.id, editing.card_id, patch);
    } catch {
      return; // l'errore è già in `error` e il modale lo mostra
    }
    setEditing(null);
    router.refresh();
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteCarta(deleting.id);
    } catch {
      return; // l'errore è già in `error` e il dialog lo mostra
    }
    setDeleting(null);
    router.refresh();
    mostraToast({ testo: "Carta eliminata" });
  }

  return (
    <>
      {/* Le tre più care, solo la figura; sotto tutte le carte, dalla più cara (24/12/2026). */}
      <section data-fb-area="oggi.collezione.podio" aria-label="Le tre carte più care">
        <HeroCards carte={carte.slice(0, 3)} onView={setViewing} />
      </section>

      {carte.length > 0 && (
        <section data-fb-area="oggi.collezione.elenco" aria-label="Tutte le carte">
          <ElencoCarte carte={carte} onView={setViewing} onEdit={setEditing} onDelete={setDeleting} />
        </section>
      )}

      {viewing && (
        <CardDetailModal
          carta={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
          onDelete={() => {
            setDeleting(viewing);
            setViewing(null);
          }}
        />
      )}

      {editing && (
        <CardEditModal
          carta={editing}
          pending={pending}
          error={error}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      )}

      {deleting && (
        <DeleteConfirmDialog
          titolo={deleting.name}
          title="Eliminare questa carta?"
          description={
            <>
              &ldquo;{deleting.name}&rdquo; verrà rimossa dalla collezione. L&apos;operazione non è reversibile.
            </>
          }
          pending={pending}
          error={error}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
