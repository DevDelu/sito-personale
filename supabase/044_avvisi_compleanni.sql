-- Avvisi (dic 2026): compleanni, promemoria prima degli eventi, pesata mensile,
-- movimenti forti degli investimenti, spese insolite, budget e consiglio settimanale.
--
-- Chi fa partire gli avvisi è Supabase (pg_cron + pg_net), non Vercel: ogni 5
-- minuti `avvisi_tick()` guarda qui nel database se c'è qualcosa da mandare e
-- SOLO in quel caso chiama Radar (/api/cron/avvisi). Senza avvisi, zero CPU su
-- Vercel (Budget Vercel). Gli orari sono italiani, ora legale compresa.
-- Rieseguibile. Accesso solo dal server con la service role.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists compleanni (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  giorno integer not null check (giorno between 1 and 31),
  mese integer not null check (mese between 1 and 12),
  anno integer check (anno between 1900 and 2100),
  created_at timestamptz not null default now()
);

-- Una riga sola (id = 1): quali avvisi sono accesi e con quali soglie.
create table if not exists avvisi_impostazioni (
  id integer primary key default 1 check (id = 1),
  eventi boolean not null default true,
  anticipo_min integer not null default 30 check (anticipo_min in (15, 30, 60, 1440)),
  compleanni boolean not null default true,
  peso boolean not null default true,
  prezzi boolean not null default true,
  soglia_pct numeric(4, 1) not null default 5 check (soglia_pct between 1 and 50),
  spese_insolite boolean not null default true,
  budget boolean not null default true,
  consiglio boolean not null default true,
  aggiornato_il timestamptz not null default now()
);
insert into avvisi_impostazioni (id) values (1) on conflict (id) do nothing;

-- Avvisi già partiti: la chiave unica evita i doppioni.
create table if not exists avvisi_inviati (
  chiave text primary key,
  inviato_il timestamptz not null default now()
);

-- Chiave con cui Supabase si fa riconoscere da Radar: nasce qui dentro a caso,
-- la legge solo il server. Nessun segreto da copiare a mano.
create table if not exists avvisi_chiave (
  id integer primary key default 1 check (id = 1),
  chiave text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into avvisi_chiave (id) values (1) on conflict (id) do nothing;

alter table compleanni enable row level security;
alter table avvisi_impostazioni enable row level security;
alter table avvisi_inviati enable row level security;
alter table avvisi_chiave enable row level security;
revoke all on compleanni, avvisi_impostazioni, avvisi_inviati, avvisi_chiave from public, anon, authenticated;
grant select, insert, update, delete on compleanni to service_role;
grant select, insert, update, delete on avvisi_impostazioni to service_role;
grant select, insert, update, delete on avvisi_inviati to service_role;
grant select, insert, update, delete on avvisi_chiave to service_role;

create or replace function avvisi_chiama(p_corpo jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://lorenzo-de-luca.com/api/cron/avvisi',
    body := p_corpo,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select c.chiave from public.avvisi_chiave c where c.id = 1)
    ),
    timeout_milliseconds := 30000
  );
end;
$$;

-- p_adesso serve solo per provarla: in produzione è sempre now().
create or replace function avvisi_tick(p_adesso timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  imp public.avvisi_impostazioni%rowtype;
  roma timestamp := p_adesso at time zone 'Europe/Rome';
  oggi text := to_char(roma, 'YYYY-MM-DD');
  ora time := roma::time;
  ids jsonb;
  appuntamento record;
  presa integer;
begin
  select * into imp from public.avvisi_impostazioni where id = 1;
  if not found then return; end if;

  -- Eventi con orario che iniziano entro l'anticipo scelto. Se l'orario di un
  -- evento cambia, la chiave cambia e l'avviso riparte.
  if imp.eventi then
    with nuovi as (
      insert into public.avvisi_inviati (chiave)
      select 'evento:' || e.id || ':' || extract(epoch from e.data_inizio)::bigint
      from public.eventi e
      where not e.tutto_il_giorno
        and e.data_inizio > p_adesso
        and e.data_inizio <= p_adesso + make_interval(mins => imp.anticipo_min)
      on conflict (chiave) do nothing
      returning chiave
    )
    select jsonb_agg(split_part(chiave, ':', 2)) into ids from nuovi;
    if ids is not null then
      perform public.avvisi_chiama(jsonb_build_object('tipo', 'eventi', 'ids', ids));
    end if;
  end if;

  -- Appuntamenti fissi: partono una volta sola, entro un'ora dall'orario.
  for appuntamento in
    select * from (values
      ('giornata', 'mattina', time '09:00', imp.compleanni or imp.peso or imp.budget),
      ('prezzi', 'pomeriggio', time '17:45', imp.prezzi),
      ('prezzi', 'sera', time '22:15', imp.prezzi),
      ('consiglio', 'domenica', time '19:00', imp.consiglio and extract(isodow from roma) = 7)
    ) as a(tipo, quando, inizio, acceso)
  loop
    if appuntamento.acceso and ora >= appuntamento.inizio and ora < appuntamento.inizio + interval '1 hour' then
      insert into public.avvisi_inviati (chiave)
      values ('giro:' || appuntamento.tipo || ':' || appuntamento.quando || ':' || oggi)
      on conflict (chiave) do nothing;
      get diagnostics presa = row_count;
      if presa = 1 then
        perform public.avvisi_chiama(jsonb_build_object('tipo', appuntamento.tipo));
      end if;
    end if;
  end loop;

  delete from public.avvisi_inviati where inviato_il < p_adesso - interval '400 days';
end;
$$;

revoke execute on function avvisi_chiama(jsonb) from public, anon, authenticated;
revoke execute on function avvisi_tick(timestamptz) from public, anon, authenticated;

select cron.schedule('radar-avvisi', '*/5 * * * *', 'select public.avvisi_tick()');
