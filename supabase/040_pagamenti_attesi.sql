-- Bollette e abbonamenti attesi (/spese/attesi), idea da Firefly III e Wallos:
-- Lorenzo dice cosa aspetta (nome, testo da cercare nel titolo del movimento,
-- importo, cadenza, prossima scadenza) e la pagina mostra se è stato pagato,
-- se è in arrivo, in ritardo o se l'importo è cambiato. Nessun cron: lo stato
-- si calcola quando si apre la pagina (Budget Vercel).
-- Accesso solo dal server con la service role.

create table if not exists pagamenti_attesi (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 100),
  contiene text not null check (char_length(trim(contiene)) between 2 and 100),
  importo numeric(10, 2) not null check (importo > 0),
  tolleranza_pct integer not null default 10 check (tolleranza_pct between 0 and 100),
  cadenza text not null default 'mensile'
    check (cadenza in ('mensile', 'bimestrale', 'trimestrale', 'semestrale', 'annuale')),
  prima_scadenza date not null,
  attivo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table pagamenti_attesi enable row level security;
revoke all on pagamenti_attesi from public, anon, authenticated;
grant select, insert, update, delete on pagamenti_attesi to service_role;
