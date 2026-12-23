-- 23/12/2026, richiesta di Lorenzo: "spuntino" e "merenda" si scelgono, non li
-- decide più l'ora in cui il pasto viene registrato. tipo_pasto resta 'spuntino'
-- per entrambi (template, filtri e storico non cambiano); null = vale ancora l'ora
-- (pasti di prima). Rieseguibile, aggiunge solo una colonna.

alter table pasti add column if not exists momento text;
alter table pasti drop constraint if exists pasti_momento_check;
alter table pasti add constraint pasti_momento_check
  check (momento is null or (tipo_pasto = 'spuntino' and momento in ('spuntino-mattina', 'spuntino-pomeriggio')));
