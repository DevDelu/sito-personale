-- L'assistente (voce e Telegram) può proporre un EVENTO dell'Agenda: stessa tabella
-- delle bozze, tipo 'evento', importo vuoto e i dati in `evento` (jsonb). Si salva in
-- `eventi` solo alla conferma. Nessun dato esistente cambia; ripetibile.
alter table assistente_bozze drop constraint if exists assistente_bozze_tipo_check;
alter table assistente_bozze add constraint assistente_bozze_tipo_check
  check (tipo in ('spesa', 'entrata', 'pasto', 'evento'));
alter table assistente_bozze drop constraint if exists assistente_bozze_importo_check;
alter table assistente_bozze add constraint assistente_bozze_importo_check
  check ((tipo in ('pasto', 'evento') and importo is null)
      or (tipo not in ('pasto', 'evento') and importo is not null and importo > 0));
alter table assistente_bozze add column if not exists evento jsonb;
