-- Rate limit condiviso tra tutte le istanze Vercel (prima era solo in memoria:
-- ogni istanza aveva il suo conteggio e si azzerava a ogni avvio a freddo).
-- Una riga per chiave e finestra. La chiave arriva già come hash SHA-256
-- (contiene IP ed email: in chiaro non si salvano).
-- Accesso solo dal server con la service role (RLS senza policy = nessun
-- accesso per anon/authenticated). Nessun cron: le righe scadute si
-- cancellano dentro la funzione, una volta ogni tanto.

create table if not exists rate_limit (
  chiave text not null,
  finestra_inizio timestamptz not null,
  contatore integer not null default 0,
  scadenza timestamptz not null,
  primary key (chiave, finestra_inizio)
);

create index if not exists rate_limit_scadenza_idx on rate_limit (scadenza);

alter table rate_limit enable row level security;

revoke all on rate_limit from public, anon, authenticated;
grant select, insert, update, delete on rate_limit to service_role;

-- Conta una richiesta e dice se è ancora entro la soglia, in un solo giro
-- (insert ... on conflict è atomico anche con richieste in parallelo).
-- Finestra fissa allineata (es. il minuto corrente per windowMs = 60000).
create or replace function rate_limit_conta(p_chiave text, p_max integer, p_finestra_ms integer)
returns table (consentito boolean, riprova_tra_ms integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  v_inizio_ms bigint := v_ms - (v_ms % p_finestra_ms);
  v_inizio timestamptz := to_timestamp(v_inizio_ms / 1000.0);
  v_scadenza timestamptz := to_timestamp((v_inizio_ms + p_finestra_ms) / 1000.0);
  v_conto integer;
begin
  insert into rate_limit (chiave, finestra_inizio, contatore, scadenza)
  values (p_chiave, v_inizio, 1, v_scadenza)
  on conflict (chiave, finestra_inizio)
  do update set contatore = rate_limit.contatore + 1
  returning contatore into v_conto;

  -- Pulizia opportunistica: circa una chiamata su cinquanta.
  if random() < 0.02 then
    delete from rate_limit where scadenza < clock_timestamp() - interval '1 hour';
  end if;

  consentito := v_conto <= p_max;
  riprova_tra_ms := case when consentito then 0 else (v_inizio_ms + p_finestra_ms - v_ms)::integer end;
  return next;
end;
$$;

revoke execute on function rate_limit_conta(text, integer, integer) from public, anon, authenticated;
grant execute on function rate_limit_conta(text, integer, integer) to service_role;
