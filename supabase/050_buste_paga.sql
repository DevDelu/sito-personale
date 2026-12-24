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

-- Le note scritte da Lorenzo, legate a una busta. Senza chiave esterna: se la busta si
-- elimina e si ricarica dal PDF, le note restano.
create table if not exists buste_paga_note (
  id uuid primary key default gen_random_uuid(),
  mese date not null check (extract(day from mese) = 1),
  tipo text not null check (tipo in ('mensile', 'tredicesima', 'aggiuntiva')),
  testo text not null check (char_length(testo) between 1 and 500),
  creata_il timestamptz not null default now()
);

alter table buste_paga enable row level security;
alter table buste_paga_note enable row level security;
revoke all on buste_paga, buste_paga_note from public, anon, authenticated;
grant select, insert, update, delete on buste_paga to service_role;
grant select, insert, update, delete on buste_paga_note to service_role;
