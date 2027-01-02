-- Integratori presi giorno per giorno (card in Salute, sotto la creatina), voluti da
-- Lorenzo il 2/1/2027: vitamine a colazione, magnesio la sera, Massigen per gli
-- allenamenti lunghi. Una riga per giorno e integratore; quantita 0 = annullato.
-- Rieseguibile. Accesso solo dal server con la service role.

create table if not exists integratori_giorni (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  integratore text not null check (integratore in ('vitamine', 'magnesio', 'massigen')),
  quantita smallint not null default 1 check (quantita between 0 and 5),
  aggiornato_il timestamptz not null default now(),
  unique (data, integratore)
);

alter table integratori_giorni enable row level security;
revoke all on integratori_giorni from public, anon, authenticated;
grant select, insert, update, delete on integratori_giorni to service_role;
