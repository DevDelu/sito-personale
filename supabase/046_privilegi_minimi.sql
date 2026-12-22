-- Privilegi al minimo (22/12/2026), dagli avvisi di sicurezza di Supabase.
-- Nessun dato cambia. Ripetibile senza effetti.

-- La classifica del quiz è l'unica cosa leggibile da anon/authenticated: solo
-- lettura. I permessi di scrittura c'erano di default (inutilizzabili, la vista
-- non è modificabile), ma non devono esistere.
revoke all on public.quiz_leaderboard from anon, authenticated;
grant select on public.quiz_leaderboard to anon, authenticated;

-- search_path fisso: le funzioni non possono essere dirottate su oggetti
-- omonimi creati in un altro schema.
alter function public.set_updated_at() set search_path = '';
alter function public.feedback_touch_updated_at() set search_path = '';
alter function public.quiz_random_questions(integer) set search_path = public;

-- Sono funzioni di trigger: nessuno le chiama dall'API.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.feedback_touch_updated_at() from public, anon, authenticated;
