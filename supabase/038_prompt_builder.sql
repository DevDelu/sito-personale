-- Prompt Builder (area privata /prompt): progetti di lavoro, persone,
-- documenti (solo testo, estratto nel browser), cronologia dei prompt e
-- profilo "Chi sei, per l'AI". Accesso solo dal server con la service role,
-- come tutte le altre tabelle (RLS senza policy = nessun accesso ai ruoli API).
-- id_esterno: id dell'artefatto "Prompt Builder PMO", rende l'import del
-- backup ripetibile senza doppioni.

create table if not exists pb_progetti (
  id uuid primary key default gen_random_uuid(),
  id_esterno text unique,
  nome text not null check (char_length(nome) between 1 and 200),
  cliente text,
  riservato boolean not null default false,
  obiettivo_perimetro text,
  fase_stato text,
  vincoli text,
  glossario text,
  stile_cliente text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists pb_persone (
  id uuid primary key default gen_random_uuid(),
  id_esterno text unique,
  progetto_id uuid not null references pb_progetti(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 200),
  ruolo text,
  organizzazione text,
  rapporto text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists pb_persone_progetto_idx on pb_persone (progetto_id);

create table if not exists pb_documenti (
  id uuid primary key default gen_random_uuid(),
  id_esterno text unique,
  progetto_id uuid not null references pb_progetti(id) on delete cascade,
  nome text not null,
  testo text not null check (char_length(testo) <= 60000),
  caratteri integer generated always as (char_length(testo)) stored,
  created_at timestamptz not null default now()
);
create index if not exists pb_documenti_progetto_idx on pb_documenti (progetto_id);

create table if not exists pb_cronologia (
  id uuid primary key default gen_random_uuid(),
  id_esterno text unique,
  progetto_id uuid references pb_progetti(id) on delete cascade,
  deliverable text not null default '',
  target text not null check (target in ('gemini', 'claude')),
  richiesta text not null default '' check (char_length(richiesta) <= 300),
  prompt text not null check (char_length(prompt) <= 50000),
  created_at timestamptz not null default now()
);
create index if not exists pb_cronologia_created_idx on pb_cronologia (created_at desc);

create table if not exists pb_profilo (
  id boolean primary key default true check (id),
  testo text not null,
  updated_at timestamptz not null default now()
);

alter table pb_progetti enable row level security;
alter table pb_persone enable row level security;
alter table pb_documenti enable row level security;
alter table pb_cronologia enable row level security;
alter table pb_profilo enable row level security;

revoke all on pb_progetti, pb_persone, pb_documenti, pb_cronologia, pb_profilo from public, anon, authenticated;
grant select, insert, update, delete on pb_progetti to service_role;
grant select, insert, update, delete on pb_persone to service_role;
grant select, insert, update, delete on pb_documenti to service_role;
grant select, insert, update, delete on pb_cronologia to service_role;
grant select, insert, update, delete on pb_profilo to service_role;
