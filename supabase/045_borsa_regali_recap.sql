-- Avvisi, seconda versione (22/12/2026, richieste di Lorenzo):
-- - compleanni copiati su Google Calendar (colonna google_il) e avvisi un mese
--   prima, due settimane prima e il giorno stesso (testi nell'app);
-- - avviso all'apertura della borsa americana e controllo dei movimenti forti ogni
--   ora mentre è aperta, sull'orario vero di New York (ora legale e festività);
-- - domenica alle 19 il recap della settimana per email al posto del consiglio;
-- - niente più avviso "budget quasi finito" (il budget resta).
-- Rieseguibile. Richiede la 044.

alter table compleanni add column if not exists google_il timestamptz;

-- Giorni in cui la borsa di New York non apre o chiude prima (ora di New York).
-- Fonte: calendario ufficiale NYSE 2026-2028, https://www.nyse.com/markets/hours-calendars
-- A fine 2028 vanno aggiunti gli anni nuovi: senza, restano esclusi solo i weekend.
create table if not exists borsa_usa_giorni (
  data date primary key,
  chiusura time, -- null = chiusa tutto il giorno
  motivo text not null
);
insert into borsa_usa_giorni (data, chiusura, motivo) values
  ('2026-12-24', '13:00', 'Vigilia di Natale'),
  ('2026-12-25', null, 'Natale'),
  ('2027-01-01', null, 'Capodanno'),
  ('2027-01-18', null, 'Martin Luther King Day'),
  ('2027-02-15', null, 'Washington''s Birthday'),
  ('2027-03-26', null, 'Venerdì Santo'),
  ('2027-05-31', null, 'Memorial Day'),
  ('2027-06-18', null, 'Juneteenth'),
  ('2027-07-05', null, 'Independence Day'),
  ('2027-09-06', null, 'Labor Day'),
  ('2027-11-25', null, 'Thanksgiving'),
  ('2027-11-26', '13:00', 'Giorno dopo Thanksgiving'),
  ('2027-12-24', null, 'Natale'),
  ('2028-01-17', null, 'Martin Luther King Day'),
  ('2028-02-21', null, 'Washington''s Birthday'),
  ('2028-04-14', null, 'Venerdì Santo'),
  ('2028-05-29', null, 'Memorial Day'),
  ('2028-06-19', null, 'Juneteenth'),
  ('2028-07-03', '13:00', 'Vigilia dell''Independence Day'),
  ('2028-07-04', null, 'Independence Day'),
  ('2028-09-04', null, 'Labor Day'),
  ('2028-11-23', null, 'Thanksgiving'),
  ('2028-11-24', '13:00', 'Giorno dopo Thanksgiving'),
  ('2028-12-25', null, 'Natale')
on conflict (data) do update set chiusura = excluded.chiusura, motivo = excluded.motivo;

alter table borsa_usa_giorni enable row level security;
revoke all on borsa_usa_giorni from public, anon, authenticated;
grant select, insert, update, delete on borsa_usa_giorni to service_role;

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
