-- Chiusura degli accessi diretti dei ruoli API (anon/authenticated) a tabelle,
-- viste e funzioni private. L'app legge e scrive solo dal server con la
-- service role; dal browser legge soltanto la vista pubblica quiz_leaderboard.
-- Eseguita a mano in Supabase il 21/12/2026 prima di entrare nel repo
-- (repo pubblico: prima si chiude il buco, poi lo si documenta). Idempotente.
--
-- Regole per le migration future: viste nuove con security_invoker = true,
-- funzioni nuove con `revoke execute ... from public, anon, authenticated`
-- (lib/supabase/migration-viste.test.ts lo controlla per le viste).

begin;

-- Le viste giravano con i permessi del proprietario (postgres) e quindi
-- ignoravano la RLS delle tabelle sottostanti: chi aveva la chiave anon
-- (pubblica, nel JS del sito) poteva leggerle.
alter view public.spese_con_categoria     set (security_invoker = true);
alter view public.depositi_con_categoria  set (security_invoker = true);
alter view public.movimenti_con_categoria set (security_invoker = true);
alter view public.transazioni_con_asset   set (security_invoker = true);
alter view public.v_collection_current    set (security_invoker = true);
revoke all on public.spese_con_categoria, public.depositi_con_categoria,
  public.movimenti_con_categoria, public.transazioni_con_asset,
  public.v_collection_current from public, anon, authenticated;

-- Profili del quiz: scritti e letti solo dal server (submit del quiz).
revoke all on public.profiles from public, anon, authenticated;
drop policy if exists profiles_select_public on public.profiles;
drop policy if exists profiles_insert_own    on public.profiles;
drop policy if exists profiles_update_own    on public.profiles;
alter table public.profiles drop constraint if exists profiles_nickname_max_len;
alter table public.profiles add constraint profiles_nickname_max_len
  check (char_length(nickname) <= 24) not valid;

-- Domande del quiz: solo la route server (le risposte non devono uscire).
revoke execute on function public.quiz_random_questions(int) from public, anon, authenticated;
grant  execute on function public.quiz_random_questions(int) to service_role;

-- Tutto il resto dello schema public: nessun privilegio ai ruoli API,
-- tranne la classifica pubblica del quiz. Gli oggetti delle estensioni restano.
do $$
declare r record;
begin
  for r in
    select c.oid::regclass as nome, c.relkind
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f','S')
      and c.relname <> 'quiz_leaderboard'
      and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass
                      and d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('revoke all on %s %s from public, anon, authenticated',
                   case when r.relkind = 'S' then 'sequence' else 'table' end, r.nome);
  end loop;
end $$;

-- Oggetti creati in futuro da postgres: nessun privilegio automatico ai ruoli API.
alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;

commit;
