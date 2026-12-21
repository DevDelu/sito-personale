-- Regole di categorizzazione scritte da Lorenzo dall'app (/spese/regole), in
-- stile Firefly III / Actual: condizione "il testo contiene ..." (più tipo e
-- fonte facoltativi) → azione "metti la categoria X" oppure "scarta la riga".
-- Valgono nell'import grezzo PRIMA delle regole scritte nel codice
-- (lib/categorization/rules.ts), nell'ordine di `ordine`.
-- Accesso solo dal server con la service role.

create table if not exists regole_categorie (
  id uuid primary key default gen_random_uuid(),
  ordine integer not null default 0,
  contiene text not null check (char_length(trim(contiene)) between 2 and 200),
  tipo text not null default 'tutti' check (tipo in ('spesa', 'entrata', 'tutti')),
  fonte text check (fonte in ('crypto', 'intesa', 'traderepublic')),
  azione text not null default 'categoria' check (azione in ('categoria', 'escludi')),
  categoria_id uuid references categorie(id) on delete cascade,
  titolo text check (titolo is null or char_length(titolo) <= 200),
  attiva boolean not null default true,
  created_at timestamptz not null default now(),
  check (azione = 'escludi' or categoria_id is not null)
);
create index if not exists regole_categorie_ordine_idx on regole_categorie (ordine, created_at);

alter table regole_categorie enable row level security;
revoke all on regole_categorie from public, anon, authenticated;
grant select, insert, update, delete on regole_categorie to service_role;
