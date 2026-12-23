-- 23/12/2026, richieste di Lorenzo:
-- 1) le spese ricorrenti le sceglie lui (/spese/ricorrenti):
--    `aggiunta` = la vuole nell'elenco anche se Radar non la riconosce (la mensa),
--    `unita_a` = è la stessa spesa di un'altra chiave (l'esercente ha cambiato nome);
-- 2) passi, sonno e battito in Salute, dal Garmin (API personale, sola lettura).
-- Rieseguibile. Richiede la 047. Accesso solo dal server con la service role.

alter table ricorrenti_correzioni add column if not exists aggiunta boolean not null default false;
alter table ricorrenti_correzioni add column if not exists unita_a text check (unita_a is null or char_length(unita_a) between 1 and 200);

create table if not exists salute_giorni (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  passi integer check (passi between 0 and 200000),
  passi_obiettivo integer check (passi_obiettivo between 0 and 200000),
  -- Notte finita la mattina di `data`, in minuti (senza i riposini).
  sonno_min integer check (sonno_min between 0 and 1440),
  sonno_profondo_min integer check (sonno_profondo_min between 0 and 1440),
  sonno_rem_min integer check (sonno_rem_min between 0 and 1440),
  battito_riposo integer check (battito_riposo between 20 and 250),
  battito_min integer check (battito_min between 20 and 250),
  battito_max integer check (battito_max between 20 and 250),
  -- true = orologio prestato per una prova: scollegando si cancellano.
  prova boolean not null default false,
  aggiornato_il timestamptz not null default now()
);

-- Una riga sola. La chiave personale di Garmin è cifrata (lib/agenda/crypto.ts).
create table if not exists garmin_collegamento (
  id integer primary key default 1 check (id = 1),
  chiave_enc text not null,
  stato text not null default 'connesso' check (stato in ('connesso', 'scaduto')),
  prova boolean not null default false,
  ultimo_sync timestamptz,
  created_at timestamptz not null default now()
);

alter table salute_giorni enable row level security;
alter table garmin_collegamento enable row level security;
revoke all on salute_giorni, garmin_collegamento from public, anon, authenticated;
grant select, insert, update, delete on salute_giorni to service_role;
grant select, insert, update, delete on garmin_collegamento to service_role;

-- p_adesso serve solo per provarla: in produzione è sempre now().
create or replace function avvisi_tick(p_adesso timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  imp public.avvisi_impostazioni%rowtype;
  roma timestamp := p_adesso at time zone 'Europe/Rome';
  oggi text := to_char(roma, 'YYYY-MM-DD');
  ora time := roma::time;
  ny timestamp := p_adesso at time zone 'America/New_York';
  ora_ny time := ny::time;
  fine_ny time := time '16:00';
  borsa_oggi boolean := extract(isodow from ny) < 6;
  speciale record;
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

  select b.chiusura into speciale from public.borsa_usa_giorni b where b.data = ny::date;
  if found then
    if speciale.chiusura is null then borsa_oggi := false; else fine_ny := speciale.chiusura; end if;
  end if;

  -- Appuntamenti fissi: partono una volta sola, entro `durata` dall'orario.
  -- I primi vanno sull'ora italiana, quelli della borsa sull'ora di New York.
  for appuntamento in
    select * from (values
      ('giornata', 'mattina', ora, time '09:00', interval '1 hour', imp.compleanni or imp.peso),
      -- Finestra di 55 minuti: con un'ora intera `inizio + durata` tornerebbe a 00:00.
      ('diario', 'sera', ora, time '23:00', interval '55 minutes', imp.diario),
      -- Passi, sonno e battito da Garmin, una volta a notte (il sonno arriva poi aprendo Salute).
      ('garmin', 'notte', ora, time '03:30', interval '1 hour', exists (select 1 from public.garmin_collegamento g where g.id = 1 and g.stato = 'connesso')),
      ('settimana', 'domenica', ora, time '19:00', interval '1 hour', imp.consiglio and extract(isodow from roma) = 7),
      -- Borsa chiusa (weekend, festività): restano i due giri di prima, per le cripto.
      ('prezzi', 'pomeriggio', ora, time '17:45', interval '1 hour', imp.prezzi and not borsa_oggi),
      ('prezzi', 'sera', ora, time '22:15', interval '1 hour', imp.prezzi and not borsa_oggi),
      -- 9:35: cinque minuti dopo la campanella, quando i prezzi sono quelli di oggi.
      ('apertura', 'borsa', ora_ny, time '09:35', interval '30 minutes', imp.prezzi and borsa_oggi)
    ) as a(tipo, quando, adesso, inizio, durata, acceso)
    union all
    -- Un controllo all'ora mentre è aperta, più uno appena chiude.
    select 'prezzi', 'borsa-' || to_char(h, 'FM00'), ora_ny, make_time(h, 30, 0), interval '30 minutes', true
    from generate_series(10, 15) as h
    where imp.prezzi and borsa_oggi and make_time(h, 30, 0) < fine_ny
    union all
    select 'prezzi', 'chiusura', ora_ny, fine_ny + interval '10 minutes', interval '1 hour', imp.prezzi and borsa_oggi
  loop
    if appuntamento.acceso and appuntamento.adesso >= appuntamento.inizio
       and appuntamento.adesso < appuntamento.inizio + appuntamento.durata then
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

revoke execute on function avvisi_tick(timestamptz) from public, anon, authenticated;
