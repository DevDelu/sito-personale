-- Sezioni della home Oggi in stile life planner (prototipo "Radar home giornata"):
-- obiettivi con tappe o con un salvadanaio, diario dell'umore (un giorno = un
-- quadrato), acqua bevuta. Accesso solo dal server con la service role.

create table if not exists obiettivi (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  tipo text not null default 'tappe' check (tipo in ('tappe', 'risparmio')),
  target numeric(10, 2) check (target is null or target > 0),
  accumulato numeric(10, 2) not null default 0 check (accumulato >= 0),
  scadenza date,
  ordine integer not null default 0,
  completato_il date,
  created_at timestamptz not null default now()
);

create table if not exists obiettivi_tappe (
  id uuid primary key default gen_random_uuid(),
  obiettivo_id uuid not null references obiettivi(id) on delete cascade,
  testo text not null check (char_length(trim(testo)) between 1 and 120),
  fatta boolean not null default false,
  ordine integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists obiettivi_tappe_obiettivo_idx on obiettivi_tappe (obiettivo_id, ordine);

create table if not exists diario (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  umore smallint not null check (umore between 1 and 5),
  nota text check (nota is null or char_length(nota) <= 2000),
  aggiornato_il timestamptz not null default now()
);

create table if not exists acqua_giorni (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  ml integer not null default 0 check (ml between 0 and 10000),
  aggiornato_il timestamptz not null default now()
);

alter table obiettivi enable row level security;
alter table obiettivi_tappe enable row level security;
alter table diario enable row level security;
alter table acqua_giorni enable row level security;
revoke all on obiettivi, obiettivi_tappe, diario, acqua_giorni from public, anon, authenticated;
grant select, insert, update, delete on obiettivi to service_role;
grant select, insert, update, delete on obiettivi_tappe to service_role;
grant select, insert, update, delete on diario to service_role;
grant select, insert, update, delete on acqua_giorni to service_role;
