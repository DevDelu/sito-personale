-- 1) L'assistente a voce può proporre un PASTO, oltre a spese ed entrate: stessa
--    tabella delle bozze (assistente_bozze), con tipo 'pasto', importo vuoto e le
--    voci del pasto in `pasto` (jsonb). Si salva in `pasti` solo alla conferma.
-- 2) Promemoria dei pasti da accendere o spegnere uno per uno da Impostazioni.
-- Accesso solo dal server con la service role.

alter table assistente_bozze drop constraint if exists assistente_bozze_tipo_check;
alter table assistente_bozze add constraint assistente_bozze_tipo_check check (tipo in ('spesa', 'entrata', 'pasto'));
alter table assistente_bozze alter column importo drop not null;
alter table assistente_bozze drop constraint if exists assistente_bozze_importo_check;
alter table assistente_bozze add constraint assistente_bozze_importo_check
  check ((tipo = 'pasto' and importo is null) or (tipo <> 'pasto' and importo is not null and importo > 0));
alter table assistente_bozze add column if not exists pasto jsonb;

create table if not exists promemoria_pasti (
  id uuid primary key default gen_random_uuid(),
  momento text not null unique
    check (momento in ('colazione', 'spuntino-mattina', 'pranzo', 'spuntino-pomeriggio', 'cena')),
  attivo boolean not null default true,
  aggiornato_il timestamptz not null default now()
);
alter table promemoria_pasti enable row level security;
revoke all on promemoria_pasti from public, anon, authenticated;
grant select, insert, update, delete on promemoria_pasti to service_role;
