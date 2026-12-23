-- 23/12/2026, richieste di Lorenzo:
-- 1) uscite ricorrenti modificabili: Radar le riconosce dai movimenti, qui restano le
--    correzioni (nome, importo, cadenza, prossima data, "non c'è più");
-- 2) l'assistente a voce può proporre un EVENTO: bozza tipo 'evento', dati in `evento`;
-- 3) alle 23 una notifica che chiede com'è andata la giornata e apre il Diario.
-- Rieseguibile. Richiede 043, 044 e 045. Accesso solo dal server con la service role.

create table if not exists ricorrenti_correzioni (
  id uuid primary key default gen_random_uuid(),
  -- Titolo del movimento normalizzato (normalizzaTitolo in lib/spese/ricorrenti.ts).
  chiave text not null unique check (char_length(chiave) between 1 and 200),
  nome text check (nome is null or char_length(trim(nome)) between 1 and 100),
  importo numeric(10, 2) check (importo is null or importo > 0),
  cadenza text check (cadenza is null or cadenza in ('settimanale', 'mensile', 'annuale')),
  prossima date,
  nascosta boolean not null default false,
  aggiornato_il timestamptz not null default now()
);
alter table ricorrenti_correzioni enable row level security;
revoke all on ricorrenti_correzioni from public, anon, authenticated;
grant select, insert, update, delete on ricorrenti_correzioni to service_role;

alter table assistente_bozze add column if not exists evento jsonb;
alter table assistente_bozze drop constraint if exists assistente_bozze_tipo_check;
alter table assistente_bozze add constraint assistente_bozze_tipo_check check (tipo in ('spesa', 'entrata', 'pasto', 'evento'));
alter table assistente_bozze drop constraint if exists assistente_bozze_importo_check;
alter table assistente_bozze add constraint assistente_bozze_importo_check
  check ((tipo in ('pasto', 'evento') and importo is null) or (tipo not in ('pasto', 'evento') and importo is not null and importo > 0));

alter table avvisi_impostazioni add column if not exists diario boolean not null default true;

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
