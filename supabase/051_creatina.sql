-- Creatina presa giorno per giorno (card in Salute, sotto l'acqua), voluta da
-- Lorenzo il 2/1/2027. Una riga al giorno con i grammi: se un domani la dose
-- cambia, lo storico resta giusto. Rieseguibile. Accesso solo dal server con la
-- service role.

create table if not exists creatina_giorni (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  grammi smallint not null default 0 check (grammi between 0 and 20),
  aggiornato_il timestamptz not null default now()
);

alter table creatina_giorni enable row level security;
revoke all on creatina_giorni from public, anon, authenticated;
grant select, insert, update, delete on creatina_giorni to service_role;
