// Il trainer di Radar: per ogni movimento [posizione, cosa senti lavorare, errore da
// evitare, in più]. Testi scritti qui, nessuna AI. Le chiavi sono quelle di figure.ts.
import { MOVIMENTI } from "./figure.ts";
import { aTempo, type Passo } from "./passi.ts";
import type { SchedaEsercizioConNome, TipoScheda } from "./types.ts";

export const CONSIGLI: Record<string, string[]> = {
  collo: [
    "In piedi, spalle basse e braccia pesanti lungo i fianchi.",
    "Tira il lato del collo opposto a quello verso cui pieghi.",
    "Non alzare la spalla verso l'orecchio: è la testa che scende.",
  ],
  spalle: [
    "Braccia tese ma morbide, pollici verso l'alto.",
    "Si scaldano le spalle e si apre il petto quando vai indietro.",
    "Non inarcare la schiena per alzare di più le braccia.",
  ],
  polsi: [
    "Intreccia le dita davanti al petto, gomiti larghi.",
    "Il movimento è nei polsi: devono scaldarsi, dopo li carichi.",
    "Se un polso scrocchia va bene, se punge fai cerchi più piccoli.",
  ],
  anche: [
    "Piedi larghi come le spalle, mani sui fianchi.",
    "Si sciolgono bacino e zona lombare.",
    "Testa e piedi quasi fermi: gira solo il bacino.",
  ],
  gambe: [
    "Piedi paralleli, peso su tutta la pianta.",
    "Salendo lavorano i polpacci, scendendo le cosce.",
    "Le ginocchia vanno in avanti in linea con le punte, non verso l'interno.",
  ],
  catcow: [
    "Mani sotto le spalle, dita aperte. Ginocchia sotto le anche.",
    "La schiena si muove una vertebra alla volta, dal bacino alla testa.",
    "Non piegare i gomiti: muovi la schiena, non le braccia.",
  ],
  squat: [
    "Piedi poco più larghi delle spalle, punte leggermente fuori.",
    "Spingi il pavimento con i talloni: lavorano cosce e glutei.",
    "Se i talloni si staccano, scendi un po' meno.",
  ],
  hang: [
    "Mani larghe come le spalle, pollice attorno alla sbarra.",
    "Si allungano dorsali e fianchi, lavora la presa.",
    "Spalle leggermente attive: non restare appeso sui legamenti.",
  ],
  corda: [
    "Gomiti vicini ai fianchi, mani all'altezza delle anche.",
    "Gira la corda con i polsi. Lavorano polpacci e piedi.",
    "Salta pochi centimetri e atterra morbido sugli avampiedi.",
    "Spalle rilassate e respiro regolare: trova il ritmo della musica.",
  ],
  trazioni: [
    "Presa poco più larga delle spalle, palmi in avanti.",
    "Porta i gomiti verso le tasche: devi sentire i dorsali, non solo le braccia.",
    "Prima abbassa le spalle, poi tira. Niente slancio con le gambe.",
    "Scendi in due o tre secondi: metà del lavoro è lì.",
  ],
  dip: [
    "Mani salde, polsi dritti, spalle lontane dalle orecchie.",
    "Lavorano tricipiti e parte bassa del petto.",
    "Fermati quando il braccio è parallelo a terra: più giù carichi troppo la spalla.",
    "Gomiti indietro, non verso l'esterno.",
  ],
  goblet: [
    "Tieni il manubrio in verticale contro il petto, mani sotto il disco.",
    "Lavorano cosce e glutei, l'addome tiene dritto il busto.",
    "Gomiti dentro le ginocchia, petto alto: non farti tirare in avanti dal peso.",
  ],
  pushup: [
    "Mani poco più larghe delle spalle, dita avanti e ben aperte.",
    "Lavorano petto e tricipiti. Spingi via il pavimento.",
    "Gomiti a 45 gradi dal busto, non aperti a T.",
    "Stringi i glutei: se cede il bacino, appoggia le ginocchia e continua.",
  ],
  rematore: [
    "Busto inclinato, schiena piatta, ginocchia morbide.",
    "Tira il gomito verso l'anca: lavora il dorsale, sotto l'ascella.",
    "Non ruotare il busto per aiutarti. Se succede, scendi di peso.",
  ],
  ginocchia: [
    "Presa larga come le spalle, spalle attive.",
    "Lavora la parte bassa dell'addome quando arrotoli il bacino.",
    "Se dondoli, fermati un secondo in basso prima di ripartire.",
    "Non basta alzare le ginocchia: porta il bacino verso le costole.",
  ],
  crunch: [
    "Piedi a terra, dita leggere dietro le orecchie, gomiti larghi.",
    "Lavora la parte alta dell'addome. Espira tutto mentre sali.",
    "Non tirare la testa con le mani: guarda il soffitto.",
    "Bastano pochi centimetri, in cima fermati un secondo.",
  ],
  inverso: [
    "Braccia lungo i fianchi, palmi a terra.",
    "È la parte bassa dell'addome che stacca il bacino.",
    "Non darti lo slancio con le gambe, scendi lento.",
  ],
  gambesu: [
    "Mani a terra accanto ai glutei, zona lombare schiacciata giù.",
    "Lavorano la parte bassa dell'addome e i flessori dell'anca.",
    "Appena la schiena si inarca, fermati lì e risali.",
    "Troppo duro? Piega un po' le ginocchia.",
  ],
  bici: [
    "Dita dietro le orecchie, scapole staccate da terra.",
    "Lavorano gli obliqui, sul fianco verso cui ruoti.",
    "Ruota tutto il busto, non solo il gomito.",
    "Vai lento: veloce è più facile e serve meno.",
  ],
  deadbug: [
    "Braccia verso il soffitto, ginocchia sopra le anche.",
    "Lavora l'addome profondo, quello che tiene ferma la schiena.",
    "Tra la schiena e il tappetino non deve passare una mano.",
  ],
  hollow: [
    "Schiena bassa incollata a terra, braccia vicino alle orecchie.",
    "Tutto l'addome trema un po': è giusto così.",
    "Non trattenere il fiato, fai respiri corti.",
  ],
  plank: [
    "Gomiti sotto le spalle, avambracci paralleli, mani aperte.",
    "Stringi glutei e addome come se stessi per prendere un pugno.",
    "Il bacino non scende e non sale: una linea dalla testa ai talloni.",
    "Spingi i gomiti verso i piedi: senti subito l'addome di più.",
  ],
  sideplank: [
    "Gomito sotto la spalla, piedi uno sull'altro.",
    "Lavora il fianco verso terra, l'obliquo.",
    "Spingi il bacino in alto, non farlo cadere indietro.",
    "Troppo duro? Appoggia il ginocchio sotto.",
  ],
  climber: [
    "Mani sotto le spalle, braccia tese.",
    "L'addome porta il ginocchio avanti, le spalle tengono.",
    "Non alzare il sedere: resta in posizione di plank.",
  ],
  cobra: [
    "Mani sotto le spalle, gomiti vicini al busto.",
    "Si allunga tutto l'addome.",
    "Se senti pizzicare in fondo alla schiena, sali meno.",
  ],
  crunchel: [
    "In ginocchio, mani ferme vicino alla testa.",
    "Lavora l'addome che chiude le costole verso il bacino.",
    "Non tirare con le braccia e non sederti sui talloni.",
  ],
  pallof: [
    "Piedi larghi, mani unite davanti allo sterno.",
    "Gli obliqui lavorano per non farti girare.",
    "Spalle e bacino restano frontali anche a braccia tese.",
  ],
  affondi: [
    "Passo lungo, piedi su due binari e non sulla stessa linea.",
    "Lavorano coscia e gluteo della gamba davanti.",
    "Spingi con il tallone davanti, busto dritto.",
  ],
  press: [
    "Manubri ai lati della testa, polsi sopra i gomiti.",
    "Lavorano le spalle, in alto anche i tricipiti.",
    "Stringi i glutei per non inarcare la schiena.",
  ],
  petto: [
    "Gomito all'altezza della spalla, avambraccio sul muro.",
    "Tira il petto, vicino alla spalla.",
    "Se formicola il braccio, abbassa il gomito.",
  ],
  bambino: [
    "Ginocchia larghe, alluci che si toccano, mani lontane.",
    "Si allungano dorsali e parte bassa della schiena.",
    "Espira e lascia scendere il peso. Non spingere.",
  ],
  spallecr: [
    "Braccio teso davanti al petto, l'altro lo avvicina.",
    "Tira dietro la spalla.",
    "Tieni la spalla bassa, lontana dall'orecchio.",
  ],
  flessori: [
    "Ginocchio dietro sul morbido, piede davanti ben piantato.",
    "Tira davanti all'anca della gamba dietro.",
    "Stringi il gluteo dietro: l'allungamento arriva senza inarcare.",
  ],
  quadri: [
    "Una mano al muro, con l'altra prendi il collo del piede.",
    "Tira la parte davanti della coscia.",
    "Ginocchia vicine e bacino in avanti.",
  ],
  femorali: [
    "Piedi larghi come le anche, ginocchia morbide.",
    "Tira dietro le cosce, non dietro il ginocchio.",
    "Lascia cadere la testa. Per risalire piega le ginocchia.",
  ],
  polpacci: [
    "Mani al muro, piede dietro dritto in avanti.",
    "Tira il polpaccio della gamba dietro.",
    "Il tallone dietro non si stacca mai.",
  ],
  pogo: [
    "Gambe quasi tese, gomiti piegati.",
    "Lavorano caviglie e polpacci, come due molle.",
    "Atterra leggero: se fai rumore, salta più basso.",
  ],
  twist: [
    "Piedi uniti, braccia piegate all'altezza del petto.",
    "Si sciolgono vita e schiena: sotto giri da una parte, sopra dall'altra.",
    "Salta basso e atterra morbido, ginocchia mai bloccate.",
  ],
  onda: [
    "Piegati in avanti, ginocchia morbide, braccia e testa pesanti.",
    "Srotola la schiena una vertebra alla volta, poi allunga i fianchi in alto.",
    "In cima non buttarti indietro con la zona lombare: stringi i glutei.",
  ],
  elephant: [
    "Mani verso terra o sugli stinchi, peso sugli avampiedi.",
    "Tira dietro la coscia della gamba che stendi.",
    "Appena sveglio non forzare: ginocchia un po' piegate.",
  ],
  squathold: [
    "Piedi larghi, mani unite, gomiti contro le ginocchia.",
    "Si aprono anche e interno coscia.",
    "Talloni a terra. Se si alzano, mettici sotto un asciugamano.",
  ],
  cosacco: [
    "Piedi molto larghi, mani unite davanti al petto.",
    "Tira l'interno coscia della gamba tesa.",
    "Scendi solo finché il tallone resta a terra.",
  ],
  toracica: [
    "Squat basso, talloni a terra, una mano appoggiata tra i piedi.",
    "Gira la parte alta della schiena, tra le scapole.",
    "Il bacino resta basso e fermo. Segui la mano con gli occhi.",
  ],
  ago: [
    "A quattro zampe, mano d'appoggio sotto la spalla.",
    "Sotto tira dietro la spalla, in alto si apre il petto.",
    "Non spostare il bacino di lato: gira solo la schiena.",
  ],
  wgs: [
    "Piede davanti ben piantato, ginocchio dietro a terra, mano all'interno.",
    "Scendendo col gomito si apre l'anca, salendo gira il petto.",
    "Spingi forte la mano a terra e segui l'altra con gli occhi.",
  ],
  novanta: [
    "Mani dietro, petto alto, piedi larghi.",
    "Le anche ruotano, una verso dentro e una verso fuori.",
    "Se senti dolore al ginocchio, avvicina i piedi al bacino.",
  ],
  novantafold: [
    "Gamba davanti piegata ad angolo retto, schiena lunga.",
    "Tira il gluteo della gamba davanti.",
    "Scendi con il petto, non con la testa.",
  ],
  pancake: [
    "Piedi molto larghi, punte in avanti, peso al centro.",
    "Tirano interno coscia e dietro le gambe.",
    "Piegati dai fianchi, non dalla schiena. Per risalire piega le ginocchia.",
  ],
  vapri: ["Spalle basse, lingua morbida.", "Si scioglie l'articolazione davanti alle orecchie.", "Se la mandibola scatta, apri di meno."],
  vlingua: [
    "Punta della lingua dietro i denti di sopra.",
    "Lavorano i muscoli sotto il mento.",
    "Scendi dritto, senza spostare la mandibola di lato.",
  ],
  vmento: [
    "Sguardo dritto, come contro un muro.",
    "Si allunga la nuca e lavora il collo davanti, in profondità.",
    "Il mento va indietro, non in basso.",
  ],
  vpugno: ["Pugno sotto il mento, polso dritto.", "Lavorano i muscoli sotto il mento.", "Forza leggera: la bocca quasi non si apre."],
  vmass: [
    "Due dita sulle guance, davanti alle orecchie.",
    "Sotto le dita senti il massetere che si gonfia.",
    "Solo il 30% della forza. Poi molla del tutto, denti staccati.",
  ],
  vbacio: ["Seduto dritto, spalle basse.", "Tira sotto il mento e davanti al collo.", "Vai indietro piano. Se gira la testa, fermati."],
  vplat: ["Denti staccati, sguardo avanti.", "Si tendono le corde del collo.", "Non stringere i denti e non alzare le spalle."],
  vguance: ["Labbra chiuse, denti staccati.", "Salgono e si stringono le guance.", "Occhi rilassati, non strizzarli."],
  vcollo: [
    "Sdraiato, prima porta il mento indietro.",
    "Lavorano i muscoli davanti al collo.",
    "Stacca la testa di tre centimetri, non di più.",
  ],
  vmassag: ["Due dita per lato, bocca socchiusa.", "Il muscolo si ammorbidisce a poco a poco.", "Pressione piacevole, mai dolorosa."],
  mposa: [
    "Siediti comodo, anche su una sedia. Mani sulle cosce.",
    "Lascia cadere le spalle, sciogli mandibola e fronte.",
    "Puoi chiudere gli occhi: un suono ti avvisa quando si cambia.",
  ],
  mrespiro: [
    "Inspira dal naso per quattro secondi, espira per sei.",
    "Si muove la pancia, il petto resta quasi fermo.",
    "Se ti manca l'aria, torna al tuo ritmo naturale.",
  ],
  mosserva: [
    "Respira normale e segui l'aria che entra ed esce.",
    "Ti accorgi che stai pensando? È proprio l'esercizio: torna al respiro.",
    "Non devi svuotare la mente. Basta ricominciare, ogni volta.",
    "Se ti agiti, apri gli occhi e guarda un punto fermo.",
  ],
  mrientro: [
    "Muovi piano dita, polsi e spalle.",
    "Nota come stai adesso rispetto a prima.",
    "Apri gli occhi con calma e alzati senza fretta.",
  ],
};

const ETICHETTE = ["Posizione", "Senti", "Attento", "In più"];
export type Consiglio = { titolo: string; testo: string };

// Nomi già nel catalogo di Radar, diversi da quelli di figure.ts.
const ALIAS: Record<string, string> = {
  "squat corpo libero": "squat",
  "circonduzioni braccia": "spalle",
  "rotazioni per spalle": "spalle",
  "affondi in cammino": "affondi",
  dip: "dip",
  "dead hang": "hang",
  "leg raise": "gambesu",
  "body twists": "twist",
  "body twits": "twist",
  "body waves": "onda",
  "squat holds": "squathold",
  "rotazioni toraciche": "toracica",
  "needle threads": "ago",
  "pancake fold": "pancake",
  "world greatest stretch": "wgs",
  "90/90": "novanta",
  "90/90 folds": "novantafold",
  "stretching quadricipiti in piedi": "quadri",
  "stretching pettorali al muro": "petto",
  "stretching spalle a braccio incrociato": "spallecr",
  "stretching schiena (posizione del bambino)": "bambino",
};
const pulito = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const PER_NOME = new Map<string, string>([
  ...Object.entries(MOVIMENTI).map(([k, m]) => [pulito(m.n), k] as const),
  ...Object.entries(ALIAS),
]);

/** La figura di un esercizio, dal nome in catalogo; null se non c'è (esercizi creati a mano). */
export const figuraDi = (nome: string): string | null => PER_NOME.get(pulito(nome)) ?? null;

export function consigliDi(nome: string): Consiglio[] {
  const k = figuraDi(nome);
  return (k ? (CONSIGLI[k] ?? []) : []).map((testo, i) => ({ titolo: ETICHETTE[i], testo }));
}

/** I consigli nell'ordine del giro: prima la tecnica, poi cosa senti, poi gli errori. */
export function consigliDelPasso(p: Passo): Consiglio[] {
  if (p.tipo === "riposo") return [];
  const tutti = consigliDi(p.riga.esercizio_nome);
  if (tutti.length === 0) return p.riga.note ? [{ titolo: "Nota", testo: p.riga.note }] : [];
  const n = (p.giro - 1) % tutti.length;
  const ordine = [...tutti.slice(n), ...tutti.slice(0, n)];
  if (p.giri > 1 && p.giro === p.giri) {
    ordine.splice(1, 0, { titolo: "Ultimo giro", testo: "Tieni la forma fino in fondo: meglio una in meno, ma pulita." });
  }
  return ordine;
}

export type SerieFatta = { rigaId: string; nome: string; giro: number; rip: number | null };

/** Nella pausa guarda i numeri appena fatti, altrimenti prepara all'esercizio dopo. */
export function consiglioInPausa(p: Passo, fatte: SerieFatta[], dopo: Passo | null, righe: SchedaEsercizioConNome[]): Consiglio {
  const rip = (id: string, giro: number) => fatte.find((f) => f.rigaId === id && f.giro === giro)?.rip ?? null;
  const delBlocco = righe.filter((r) => r.blocco === p.blocco && !aTempo(r));
  for (const r of p.giro > 1 ? delBlocco : []) {
    const prima = rip(r.id, p.giro - 1);
    const ora = rip(r.id, p.giro);
    if (prima && ora !== null && ora <= prima * 0.7) {
      return {
        titolo: "Il trainer",
        testo: `In ${r.esercizio_nome.toLowerCase()} sei sceso da ${prima} a ${ora}. È normale: prendi 15 secondi in più.`,
      };
    }
  }
  if (delBlocco.length > 0 && delBlocco.every((r) => r.target_rip_max !== null && (rip(r.id, p.giro) ?? 0) >= r.target_rip_max)) {
    return { titolo: "Il trainer", testo: "Giro pieno, ottimo. Respira dal naso e ripeti uguale." };
  }
  if (!dopo || dopo.tipo === "riposo") return { titolo: "Il trainer", testo: "Hai finito, respira." };
  return { titolo: "Preparati", testo: consigliDi(dopo.riga.esercizio_nome)[0]?.testo ?? "Mettiti in posizione con calma." };
}

/** Il commento finale: chi ha centrato il massimo in tutti i giri può crescere. */
export function commentoFinale(tipo: TipoScheda, righe: SchedaEsercizioConNome[], fatte: SerieFatta[]): string {
  if (tipo === "meditazione") return "Nota come stai adesso. Se ti ha fatto bene, riprova domani alla stessa ora.";
  if (tipo !== "allenamento") return "Bene così. Qui conta farlo spesso, non farlo forte.";
  const pieni = righe.filter((r) => {
    if (aTempo(r) || r.target_rip_max === null) return false;
    const serie = fatte.filter((f) => f.rigaId === r.id);
    return serie.length >= (r.giri ?? r.target_serie ?? 1) && serie.every((f) => (f.rip ?? 0) >= r.target_rip_max!);
  });
  if (pieni.length > 0)
    return `Hai centrato il massimo in: ${pieni.map((r) => r.esercizio_nome.toLowerCase()).join(", ")}. La prossima volta aggiungi una ripetizione.`;
  return "Buon lavoro. La prossima volta tieni gli stessi numeri e cerca di farli più puliti.";
}

/** Consigli generali, sulla schermata prima di iniziare. */
export const CONSIGLI_SCHEDA: Record<TipoScheda, Consiglio[]> = {
  allenamento: [
    { titolo: "Quando", testo: "Due o tre volte a settimana, mai due giorni di fila. Boxe e nuoto contano come fatica." },
    { titolo: "Quanto spingere", testo: "Fermati quando senti che ne avresti ancora una o due. Mai fino a cedere." },
    {
      titolo: "Come crescere",
      testo:
        "Se in tutti i giri arrivi al massimo delle ripetizioni, la volta dopo aggiungine una. Nelle trazioni, prima togli l'elastico.",
    },
  ],
  mobilita: [
    { titolo: "Quando", testo: "Anche tutti i giorni. Cinque minuti fatti valgono più di quindici saltati." },
    { titolo: "Quanto spingere", testo: "Devi sentire tirare, mai dolore. Respira piano e non molleggiare." },
    { titolo: "La mattina", testo: "Appena sveglio la schiena è più rigida: nei piegamenti in avanti tieni le ginocchia morbide." },
  ],
  viso: [
    {
      titolo: "Cosa aspettarti",
      testo:
        "Alleni muscoli veri, ma la linea della mascella dipende soprattutto da ossa e grasso sul viso. Non ci sono prove solide che questi esercizi la scolpiscano.",
    },
    { titolo: "Masseteri", testo: "Crescendo rendono il viso più largo e squadrato, non più affilato: qui il lavoro è poco e leggero." },
    {
      titolo: "Fermati se",
      testo: "Senti dolore o scatti alla mandibola. Se digrigni i denti di notte, salta i masseteri e parlane con il dentista.",
    },
  ],
  meditazione: [
    { titolo: "Quando", testo: "Tre o quattro sere a settimana per due settimane, poi decidi se tenerla." },
    { titolo: "Il telefono", testo: "Attiva la modalità Non disturbare. Puoi tenere gli occhi chiusi, ti guidano i suoni." },
    { titolo: "Fermati se", testo: "Ti sale ansia o ti senti peggio. Apri gli occhi, alzati e cammina un po'." },
  ],
};
