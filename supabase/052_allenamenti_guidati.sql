-- Allenamenti guidati (voluti da Lorenzo il 2/1/2027): schede a circuito con giri,
-- esercizi per lato, tipo di scheda (allenamento, mobilità, viso, meditazione) e le
-- sei schede nuove. Rieseguibile: le schede si creano solo se il nome non c'è.
-- Le schede e le sessioni già registrate non cambiano; la vecchia "Mobilità" viene
-- archiviata (aveva le ripetizioni scritte come serie), non cancellata.

alter table schede
  add column if not exists tipo text not null default 'allenamento',
  add column if not exists momento text;
alter table schede drop constraint if exists schede_tipo_check;
alter table schede add constraint schede_tipo_check check (tipo in ('allenamento', 'mobilita', 'viso', 'meditazione'));
alter table schede drop constraint if exists schede_momento_check;
alter table schede add constraint schede_momento_check check (momento in ('mattina', 'sera'));

alter table scheda_esercizi
  add column if not exists giri integer check (giri between 1 and 30),
  add column if not exists pausa_giro_sec integer check (pausa_giro_sec between 0 and 600),
  add column if not exists per_lato boolean not null default false;

-- Refuso nel catalogo.
update esercizi set nome = 'Body Twists' where nome = 'Body Twits';

insert into esercizi (nome, tipo_metrica, attrezzatura)
select v.nome, v.metrica, v.attrezzatura from (values
  ('Mobilità del collo', 'tempo', null),
  ('Rotazioni per spalle', 'tempo', null),
  ('Polsi e gomiti', 'tempo', null),
  ('Cerchi con le anche', 'tempo', null),
  ('Ginocchia e caviglie', 'tempo', null),
  ('Cat Cow', 'tempo', 'Tappetino'),
  ('Squat corpo libero', 'tempo', null),
  ('Dead hang', 'tempo', 'Sbarra'),
  ('Corda', 'tempo', 'Corda'),
  ('Trazioni', 'serie_rip', 'Sbarra'),
  ('Dip', 'serie_rip', 'Parallele'),
  ('Goblet squat', 'serie_rip_peso', 'Manubri'),
  ('Push up', 'serie_rip', 'Tappetino'),
  ('Ginocchia al petto alla sbarra', 'serie_rip', 'Sbarra'),
  ('Hollow hold', 'tempo', 'Tappetino'),
  ('Plank laterale', 'tempo', 'Tappetino'),
  ('Stretching pettorali al muro', 'tempo', null),
  ('Stretching schiena (posizione del bambino)', 'tempo', 'Tappetino'),
  ('Stretching spalle a braccio incrociato', 'tempo', null),
  ('Flessori dell''anca', 'tempo', 'Tappetino'),
  ('Stretching quadricipiti in piedi', 'tempo', null),
  ('Femorali', 'tempo', null),
  ('Polpacci al muro', 'tempo', null),
  ('Crunch', 'serie_rip', 'Tappetino'),
  ('Leg raise', 'serie_rip', 'Tappetino'),
  ('Bicicletta', 'serie_rip', 'Tappetino'),
  ('Plank', 'tempo', 'Tappetino'),
  ('Addome, posizione del cobra', 'tempo', 'Tappetino'),
  ('Pogo Jumps', 'tempo', null),
  ('Body Twists', 'tempo', null),
  ('Body Waves', 'tempo', null),
  ('Elephant Walk', 'tempo', null),
  ('Squat holds', 'tempo', null),
  ('Rotazioni toraciche', 'tempo', null),
  ('Squat cosacchi', 'tempo', null),
  ('Pancake fold', 'tempo', null),
  ('World Greatest Stretch', 'tempo', 'Tappetino'),
  ('Needle thread', 'tempo', 'Tappetino'),
  ('90/90', 'tempo', 'Tappetino'),
  ('90/90 folds', 'tempo', 'Tappetino'),
  ('Rematore con manubrio', 'serie_rip_peso', 'Manubri'),
  ('Crunch inverso', 'serie_rip', 'Tappetino'),
  ('Dead bug', 'serie_rip', 'Tappetino'),
  ('Mountain climber', 'tempo', 'Tappetino'),
  ('Crunch con elastico', 'serie_rip', 'Elastici'),
  ('Pallof press', 'serie_rip', 'Elastici'),
  ('Affondi', 'serie_rip', null),
  ('Shoulder press', 'serie_rip_peso', 'Manubri'),
  ('Siediti e lascia andare', 'tempo', null),
  ('Respiro guidato', 'tempo', null),
  ('Segui il respiro', 'tempo', null),
  ('Torna piano', 'tempo', null),
  ('Apri e chiudi la bocca', 'tempo', null),
  ('Lingua al palato', 'tempo', null),
  ('Mento indietro', 'tempo', null),
  ('Apertura con resistenza', 'tempo', null),
  ('Masseteri, stringi e molla', 'tempo', null),
  ('Bacio al soffitto', 'tempo', null),
  ('Platisma', 'tempo', null),
  ('Guance, sorriso largo', 'tempo', null),
  ('Collo da sdraiato', 'tempo', null),
  ('Massaggio della mandibola', 'tempo', null)
) as v(nome, metrica, attrezzatura)
where not exists (select 1 from esercizi e where lower(e.nome) = lower(v.nome));

with nuove as (
  insert into schede (nome, tipo, momento, descrizione)
  select v.nome, v.tipo, v.momento, v.descrizione from (values
    ('Palestra a casa', 'allenamento', null, 'Corda all''inizio, tre giri brevi, addome e stretching'),
    ('Addome in camera', 'allenamento', null, 'Tutto a corpo libero, basta un tappetino'),
    ('Mobilità del mattino', 'mobilita', 'mattina', 'Dieci minuti per svegliare articolazioni e muscoli'),
    ('Mobilità della sera', 'mobilita', 'sera', 'Un quarto d''ora per sciogliersi, senza salti'),
    ('Viso e mandibola', 'viso', null, 'Mandibola, sotto il mento e collo'),
    ('Meditazione', 'meditazione', null, 'Dieci minuti per staccare e recuperare')
  ) as v(nome, tipo, momento, descrizione)
  where not exists (select 1 from schede s where s.nome = v.nome)
  returning id, nome
), righe (scheda, ordine, blocco, esercizio, rip_min, rip_max, tempo, giri, pausa, per_lato) as (values
  ('Palestra a casa', 1, 'Riscaldamento', 'Mobilità del collo', null::int, null::int, 40, 1, 0, false),
  ('Palestra a casa', 2, 'Riscaldamento', 'Rotazioni per spalle', null, null, 40, 1, 0, false),
  ('Palestra a casa', 3, 'Riscaldamento', 'Polsi e gomiti', null, null, 40, 1, 0, false),
  ('Palestra a casa', 4, 'Riscaldamento', 'Cerchi con le anche', null, null, 40, 1, 0, false),
  ('Palestra a casa', 5, 'Riscaldamento', 'Ginocchia e caviglie', null, null, 40, 1, 0, false),
  ('Palestra a casa', 6, 'Riscaldamento', 'Cat Cow', null, null, 60, 1, 0, false),
  ('Palestra a casa', 7, 'Riscaldamento', 'Squat corpo libero', null, null, 60, 1, 0, false),
  ('Palestra a casa', 8, 'Riscaldamento', 'Dead hang', null, null, 20, 1, 0, false),
  ('Palestra a casa', 9, 'Corda', 'Corda', null, null, 40, 10, 50, false),
  ('Palestra a casa', 10, 'Calisthenics', 'Trazioni', 4, 6, null, 3, 90, false),
  ('Palestra a casa', 11, 'Calisthenics', 'Dip', 8, 10, null, 3, 90, false),
  ('Palestra a casa', 12, 'Calisthenics', 'Goblet squat', 12, 12, null, 3, 90, false),
  ('Palestra a casa', 13, 'Calisthenics', 'Push up', 10, 12, null, 3, 90, false),
  ('Palestra a casa', 14, 'Addome', 'Ginocchia al petto alla sbarra', 8, 10, null, 3, 45, false),
  ('Palestra a casa', 15, 'Addome', 'Hollow hold', null, null, 20, 3, 45, false),
  ('Palestra a casa', 16, 'Addome', 'Plank laterale', null, null, 20, 3, 45, true),
  ('Palestra a casa', 17, 'Stretching', 'Stretching pettorali al muro', null, null, 30, 1, 0, true),
  ('Palestra a casa', 18, 'Stretching', 'Stretching schiena (posizione del bambino)', null, null, 40, 1, 0, false),
  ('Palestra a casa', 19, 'Stretching', 'Stretching spalle a braccio incrociato', null, null, 30, 1, 0, true),
  ('Palestra a casa', 20, 'Stretching', 'Flessori dell''anca', null, null, 30, 1, 0, true),
  ('Palestra a casa', 21, 'Stretching', 'Stretching quadricipiti in piedi', null, null, 30, 1, 0, true),
  ('Palestra a casa', 22, 'Stretching', 'Femorali', null, null, 40, 1, 0, false),
  ('Palestra a casa', 23, 'Stretching', 'Polpacci al muro', null, null, 30, 1, 0, true),
  ('Addome in camera', 1, 'Riscaldamento', 'Cat Cow', null, null, 45, 1, 0, false),
  ('Addome in camera', 2, 'Addome', 'Crunch', 12, 15, null, 3, 40, false),
  ('Addome in camera', 3, 'Addome', 'Leg raise', 10, 12, null, 3, 40, false),
  ('Addome in camera', 4, 'Addome', 'Bicicletta', 8, 10, null, 3, 40, true),
  ('Addome in camera', 5, 'Addome', 'Plank', null, null, 30, 3, 40, false),
  ('Addome in camera', 6, 'Addome', 'Plank laterale', null, null, 20, 3, 40, true),
  ('Addome in camera', 7, 'Stretching', 'Addome, posizione del cobra', null, null, 30, 1, 0, false),
  ('Addome in camera', 8, 'Stretching', 'Stretching schiena (posizione del bambino)', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 1, 'In piedi', 'Pogo Jumps', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 2, 'In piedi', 'Body Twists', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 3, 'In piedi', 'Body Waves', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 4, 'In piedi', 'Elephant Walk', null, null, 40, 1, 0, false),
  ('Mobilità del mattino', 5, 'Squat e gambe', 'Squat holds', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 6, 'Squat e gambe', 'Rotazioni toraciche', null, null, 40, 1, 0, false),
  ('Mobilità del mattino', 7, 'Squat e gambe', 'Squat cosacchi', null, null, 40, 1, 0, false),
  ('Mobilità del mattino', 8, 'Squat e gambe', 'Pancake fold', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 9, 'A terra', 'World Greatest Stretch', null, null, 25, 1, 0, true),
  ('Mobilità del mattino', 10, 'A terra', 'Cat Cow', null, null, 40, 1, 0, false),
  ('Mobilità del mattino', 11, 'A terra', 'Needle thread', null, null, 20, 1, 0, true),
  ('Mobilità del mattino', 12, 'A terra', '90/90', null, null, 30, 1, 0, false),
  ('Mobilità del mattino', 13, 'A terra', '90/90 folds', null, null, 25, 1, 0, true),
  ('Mobilità del mattino', 14, 'Chiusura', 'Rotazioni per spalle', null, null, 30, 1, 0, false),
  ('Mobilità della sera', 1, 'In piedi', 'Mobilità del collo', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 2, 'In piedi', 'Rotazioni per spalle', null, null, 30, 1, 0, false),
  ('Mobilità della sera', 3, 'In piedi', 'Polsi e gomiti', null, null, 30, 1, 0, false),
  ('Mobilità della sera', 4, 'In piedi', 'Body Waves', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 5, 'In piedi', 'Elephant Walk', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 6, 'Squat e gambe', 'Squat holds', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 7, 'Squat e gambe', 'Rotazioni toraciche', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 8, 'Squat e gambe', 'Squat cosacchi', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 9, 'Squat e gambe', 'Pancake fold', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 10, 'Squat e gambe', 'Polpacci al muro', null, null, 20, 1, 0, true),
  ('Mobilità della sera', 11, 'A terra', 'World Greatest Stretch', null, null, 30, 1, 0, true),
  ('Mobilità della sera', 12, 'A terra', 'Cat Cow', null, null, 45, 1, 0, false),
  ('Mobilità della sera', 13, 'A terra', 'Needle thread', null, null, 25, 1, 0, true),
  ('Mobilità della sera', 14, 'A terra', '90/90', null, null, 40, 1, 0, false),
  ('Mobilità della sera', 15, 'A terra', '90/90 folds', null, null, 30, 1, 0, true),
  ('Mobilità della sera', 16, 'A terra', 'Flessori dell''anca', null, null, 30, 1, 0, true),
  ('Mobilità della sera', 17, 'A terra', 'Stretching schiena (posizione del bambino)', null, null, 60, 1, 0, false),
  ('Viso e mandibola', 1, 'Sciogli', 'Apri e chiudi la bocca', null, null, 30, 1, 0, false),
  ('Viso e mandibola', 2, 'Sciogli', 'Lingua al palato', null, null, 30, 1, 0, false),
  ('Viso e mandibola', 3, 'Allena', 'Mento indietro', null, null, 30, 2, 20, false),
  ('Viso e mandibola', 4, 'Allena', 'Apertura con resistenza', null, null, 30, 2, 20, false),
  ('Viso e mandibola', 5, 'Allena', 'Masseteri, stringi e molla', null, null, 24, 2, 20, false),
  ('Viso e mandibola', 6, 'Allena', 'Bacio al soffitto', null, null, 30, 2, 20, false),
  ('Viso e mandibola', 7, 'Allena', 'Platisma', null, null, 24, 2, 20, false),
  ('Viso e mandibola', 8, 'Allena', 'Guance, sorriso largo', null, null, 24, 2, 20, false),
  ('Viso e mandibola', 9, 'Collo e rilascio', 'Collo da sdraiato', null, null, 20, 1, 0, false),
  ('Viso e mandibola', 10, 'Collo e rilascio', 'Massaggio della mandibola', null, null, 40, 1, 0, false),
  ('Meditazione', 1, 'Arriva', 'Siediti e lascia andare', null, null, 60, 1, 0, false),
  ('Meditazione', 2, 'Respira', 'Respiro guidato', null, null, 180, 1, 0, false),
  ('Meditazione', 3, 'Osserva', 'Segui il respiro', null, null, 300, 1, 0, false),
  ('Meditazione', 4, 'Torna', 'Torna piano', null, null, 60, 1, 0, false)
)
insert into scheda_esercizi
  (scheda_id, esercizio_id, blocco, ordine, tipo_riga, target_rip_min, target_rip_max, target_tempo_sec, giri, pausa_giro_sec, per_lato)
select n.id, (select e.id from esercizi e where lower(e.nome) = lower(r.esercizio) order by e.id limit 1),
  r.blocco, r.ordine, 'normale', r.rip_min, r.rip_max, r.tempo, r.giri, r.pausa, r.per_lato
from righe r join nuove n on n.nome = r.scheda;

update schede set tipo = 'mobilita', is_archiviata = true where nome = 'Mobilità';
