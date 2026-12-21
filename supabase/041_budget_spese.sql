-- Budget mensile delle uscite: una sola riga (id = 1). Lo usa la home Oggi per
-- dire quanto resta al giorno fino a fine mese. Si imposta da /impostazioni.
-- Accesso solo dal server con la service role.

create table if not exists budget_spese (
  id smallint primary key default 1 check (id = 1),
  importo numeric(10, 2) not null check (importo > 0 and importo <= 1000000),
  aggiornato_il timestamptz not null default now()
);

alter table budget_spese enable row level security;
revoke all on budget_spese from public, anon, authenticated;
grant select, insert, update, delete on budget_spese to service_role;
