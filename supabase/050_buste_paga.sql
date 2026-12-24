-- 24/12/2026, richiesta di Lorenzo: buste paga spiegate e controllate (/altro/buste-paga).
-- Il PDF si legge nel browser e non arriva mai qui: `dati` contiene solo gli importi e le
-- presenze (lib/buste-paga/tipi.ts), senza IBAN, codice fiscale, nome o indirizzo.
-- Rieseguibile. Accesso solo dal server con la service role.

create table if not exists buste_paga (
  id uuid primary key default gen_random_uuid(),
  mese date not null check (extract(day from mese) = 1),
  tipo text not null check (tipo in ('mensile', 'tredicesima', 'aggiuntiva')),
  dati jsonb not null check (jsonb_typeof(dati) = 'object'),
  aggiornata_il timestamptz not null default now(),
  -- Una busta riemessa (capita dopo una correzione) sostituisce la precedente.
  unique (mese, tipo)
);

alter table buste_paga enable row level security;
revoke all on buste_paga from public, anon, authenticated;
grant select, insert, update, delete on buste_paga to service_role;
