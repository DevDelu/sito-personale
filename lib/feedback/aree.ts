// Aree nominate dell'area privata: id usato nell'attributo
// `data-fb-area="modulo.pagina.sezione"` → etichetta leggibile in italiano.
// È l'UNICO posto dove vivono le etichette (sheet di feedback, pagina
// /feedback, issue su GitHub). `npm run check:fb-aree` fallisce se una
// pagina privata non ha almeno un'area o se un'area usata nel codice non è
// qui. Nessun import: letto anche dallo script di controllo e dai test.
//
// Convenzione: sezioni principali delle pagine con un wrapper
// `<div data-fb-area="..." className="contents">` (nessun effetto sul
// layout), sheet e modali con `area` su <Sheet> o `data-fb-area` sul
// `.modal-panel`. Sugli elementi che rappresentano un dato:
// `data-fb-entita="tipo:id"` (solo tipo e id, nient'altro).
export const AREE_FEEDBACK = {
  // Spese
  "spese.overview.filtri": "Spese › Overview › Periodo",
  "spese.overview.pagina": "Spese",
  "spese.overview.riepilogo": "Spese › Overview › Entrate e uscite",
  "spese.overview.grafici": "Spese › Grafici",
  "spese.overview.movimenti": "Spese › Movimenti del giorno",
  "spese.overview.calendario": "Spese › Giorno per giorno",
  "spese.overview.categorie": "Spese › Per categoria",
  "spese.overview.ricorrenti": "Spese › Overview › Ricorrenti",
  "spese.ricorrente": "Spese › Ricorrente",
  "spese.ricorrenti.elenco": "Spese › Ricorrenti › Elenco",
  "oggi.salute.passi": "Salute › Passi",
  "oggi.salute.sonno": "Salute › Sonno",
  "oggi.salute.battito": "Salute › Battito",
  "spese.overview.trend": "Spese › Overview › Andamento giornaliero",
  "spese.overview.categorie-trend": "Spese › Overview › Andamento per categoria",
  "spese.overview.torta": "Spese › Overview › Movimenti per categoria",
  "spese.overview.filtro-categorie": "Spese › Overview › Filtro categorie",
  "spese.gestione.filtri": "Spese › Gestione › Filtri",
  "spese.gestione.tabella": "Spese › Gestione › Tabella movimenti",
  "spese.gestione.paginazione": "Spese › Gestione › Paginazione",
  "spese.importa.form": "Spese › Importa › Caricamento file",
  "spese.nuovo.form": "Spese › Nuovo movimento",
  "spese.modifica-movimento": "Spese › Modifica movimento",
  "spese.dettaglio-movimento": "Spese › Dettaglio movimento",
  "spese.modifica-multipla": "Spese › Modifica in blocco",
  "spese.filtri-gestione": "Spese › Gestione › Filtri (pannello)",
  "spese.periodo-personalizzato": "Spese › Overview › Periodo personalizzato",
  "spese.scegli-categoria": "Spese › Scegli categoria",
  "spese.dettaglio-giorno": "Spese › Dettaglio giorno",

  // Investimenti
  "investimenti.overview.aggiorna-prezzi": "Investimenti › Overview › Aggiornamento prezzi",
  "investimenti.overview.riepilogo": "Investimenti › Overview › Riepilogo",
  "investimenti.periodo": "Investimenti › Overview › Scegli le date",
  "investimenti.overview.grafici": "Investimenti › Overview › Grafici",
  "investimenti.posizioni": "Investimenti › Overview › Posizioni",
  "investimenti.gestione.riconciliazione": "Investimenti › Gestione › Riconciliazione",
  "investimenti.gestione.tabella": "Investimenti › Gestione › Tabella transazioni",
  "investimenti.importa.form": "Investimenti › Importa › Caricamento file",
  "investimenti.transazione-form": "Investimenti › Transazione (modifica)",
  "investimenti.modifica-costo-multipla": "Investimenti › Qualità del costo in blocco",

  // Carte
  "collezione.metriche": "Carte › Valore e numero carte",
  "collezione.griglia": "Carte › Collezione",
  "collezione.nuova.form": "Carte › Aggiungi carta",
  "collezione.dettaglio-carta": "Carte › Dettaglio carta",
  "collezione.modifica-carta": "Carte › Modifica carta",

  // Allenamenti
  "allenamenti.overview.pagina": "Allenamento",
  "allenamenti.overview.oggi": "Allenamento › Oggi e settimana",
  "allenamenti.overview.metriche": "Allenamento › Overview › Riepilogo",
  "allenamenti.overview.schede": "Allenamento › Overview › Avvia allenamento",
  "allenamenti.schede.lista": "Allenamento › Le mie schede",
  "allenamenti.scheda.editor": "Allenamento › Modifica scheda",
  "allenamenti.sessione.runner": "Allenamento › Sessione in corso",
  "allenamenti.storico.sessioni": "Allenamento › Storico › Sessioni",
  "allenamenti.storico.progressi": "Allenamento › Storico › Progressi",
  "allenamenti.storico.dettaglio": "Allenamento › Storico › Dettaglio sessione",
  "allenamenti.nuova-scheda": "Allenamento › Nuova scheda",
  "allenamenti.rinomina-blocco": "Allenamento › Rinomina blocco",
  "allenamenti.nuovo-blocco": "Allenamento › Nuovo blocco",
  "allenamenti.esercizio-scheda": "Allenamento › Esercizio della scheda",
  "allenamenti.impegno-fisso": "Allenamento › Nuovo impegno fisso",
  "allenamenti.modifica-sessioni-multipla": "Allenamento › Modifica sessioni in blocco",
  "allenamenti.sessione.conferma": "Allenamento › Sessione › Conferma",

  // Agenda
  "agenda.board": "Agenda › Calendario e giorno",
  "agenda.nuovo-rapido": "Agenda › Nuovo evento",
  "agenda.dettaglio": "Agenda › Dettaglio evento",
  "agenda.evento-form": "Agenda › Evento",

  // Alimentazione
  "alimentazione.overview.giorno": "Alimentazione › Overview › Scelta del giorno",
  "alimentazione.overview.giorni-scorsi": "Alimentazione › Overview › Giorni prima",
  "alimentazione.overview.macro-trend": "Alimentazione › Overview › Macro e trend",
  "alimentazione.overview.aderenza": "Alimentazione › Overview › Aderenza",
  "alimentazione.overview.pagina": "Alimentazione",
  "alimentazione.overview.giornata": "Alimentazione › Oggi hai mangiato",
  "alimentazione.overview.pasti-oggi": "Alimentazione › Overview › Pasti del giorno",
  "alimentazione.gestione.filtri": "Alimentazione › Gestione › Filtri",
  "alimentazione.gestione.tabella": "Alimentazione › Gestione › Tabella pasti",
  "alimentazione.gestione.paginazione": "Alimentazione › Gestione › Paginazione",
  "alimentazione.aggiungi.form": "Alimentazione › Aggiungi pasto",
  "alimentazione.overview.peso": "Alimentazione › Peso",
  "alimentazione.template.griglia": "Alimentazione › Template settimanale",
  "alimentazione.modifica-template": "Alimentazione › Modifica template",
  "alimentazione.scanner": "Alimentazione › Scanner codice a barre",
  "alimentazione.modifica-pasto": "Alimentazione › Modifica pasto",

  // Scuola di trading
  "trading.corso.progressi": "Trading › Corso › Progressi",
  "trading.corso.lezioni": "Trading › Corso › Elenco lezioni",
  "trading.lezione.contenuto": "Trading › Lezione › Contenuto",
  "trading.lezione.quiz": "Trading › Lezione › Verifica",
  "trading.laboratorio.grafico": "Trading › Laboratorio › Grafico",
  "trading.laboratorio.esercizi": "Trading › Laboratorio › Esercizi",
  "trading.glossario.elenco": "Trading › Glossario",
  "trading.ripasso.quiz": "Trading › Ripasso",

  // Impostazioni, Altro, shell
  "impostazioni.promemoria-pasti": "Impostazioni › Promemoria dei pasti",
  "impostazioni.avvisi": "Impostazioni › Altri avvisi",
  "agenda.compleanni.pagina": "Agenda › Compleanni",
  "agenda.compleanni.aggiungi": "Agenda › Compleanni › Aggiungi",
  "agenda.compleanni.elenco": "Agenda › Compleanni › I prossimi",
  "impostazioni.notifiche": "Impostazioni › Notifiche",
  "impostazioni.vibrazione": "Impostazioni › Vibrazione",
  "impostazioni.backup": "Impostazioni › Backup",
  "altro.menu": "Altro",
  "altro.profilo.dati": "Altro › Profilo",
  "altro.buste-paga.pagina": "Altro › Buste paga",
  "altro.buste-paga.carica": "Altro › Buste paga › Carica",
  "altro.buste-paga.soldi": "Altro › Buste paga › Netto, RAL e tasse",
  "altro.buste-paga.tempo": "Altro › Buste paga › Ferie, permessi e presenze",
  "altro.buste-paga.oltre": "Altro › Buste paga › TFR, buoni pasto e welfare",
  "altro.buste-paga.note": "Altro › Buste paga › Note",
  "altro.buste-paga.andamento": "Altro › Buste paga › Andamento",
  "altro.buste-paga.avvisi": "Altro › Buste paga › Da guardare",
  "altro.buste-paga.dettaglio": "Altro › Buste paga › Dettaglio del mese",
  "altro.collegamenti.garmin": "Altro › Chiavi e collegamenti › Garmin",
  "altro.collegamenti.google": "Altro › Chiavi e collegamenti › Google",
  "altro.collegamenti.servizi": "Altro › Chiavi e collegamenti › Altri servizi",
  "oggi.giornata.barra": "Oggi › Barra in alto",
  "oggi.giornata.hero": "Oggi › Saluto e orologio",
  "oggi.giornata.tessere": "Oggi › Riquadri",
  "oggi.giornata.spese": "Oggi › Ultimi movimenti",
  "oggi.giornata.portafoglio": "Oggi › Portafoglio",
  "oggi.giornata.agenda": "Oggi › La tua giornata",
  "oggi.giornata.pagina": "Oggi",
  "oggi.salute.titolo": "Salute › Titolo",
  "oggi.salute.acqua": "Salute › Acqua",
  "oggi.salute.peso": "Salute › Peso",
  "oggi.collezione.titolo": "Collezione › Titolo",
  "oggi.collezione.vetrina": "Collezione › Vetrina",
  "oggi.collezione.numeri": "Collezione › Numeri",
  "oggi.diario.titolo": "Diario › Titolo",
  "oggi.diario.anno": "Diario › Anno in pixel",
  "oggi.diario.giorno": "Diario › Giorno scelto",
  "oggi.diario.conteggi": "Diario › Le tue giornate",
  "oggi.diario.serie": "Diario › Serie e giorni senza spese",

  // Assistente
  "assistente.pagina": "Assistente",
  "assistente.conversazione": "Assistente › Conversazione",
  "assistente.controlli": "Assistente › Microfono e controlli",
  "assistente.bozza": "Assistente › Movimento da confermare",
  "shell.assistente": "Assistente (pulsante Parla)",
  "comune.conferma-eliminazione": "Conferma eliminazione",

  // Feedback
  "feedback.riepilogo": "Feedback › Riepilogo",
  "feedback.lista": "Feedback › Elenco",
  "feedback.dettaglio": "Feedback › Dettaglio",
  "spese.regole.elenco": "Spese › Regole",
  "spese.attesi.elenco": "Spese › Attesi › Bollette e abbonamenti",
  // Prompt Builder
  "prompt.componi.modulo": "Prompt Builder › Componi",
  "prompt.componi.risultato": "Prompt Builder › Il tuo prompt",
  "prompt.migliora.modulo": "Prompt Builder › Migliora",
  "prompt.contesti.progetti": "Prompt Builder › Progetti",
  "prompt.contesti.editor": "Prompt Builder › Progetto",
  "prompt.cronologia.elenco": "Prompt Builder › Cronologia",
  // Lo sheet di feedback stesso: mai catturato come area di un feedback.
  "feedback.sheet": "Feedback › Scrivi",
} as const;

export type AreaFeedback = keyof typeof AREE_FEEDBACK;

export function isAreaFeedback(v: unknown): v is AreaFeedback {
  return typeof v === "string" && Object.hasOwn(AREE_FEEDBACK, v);
}

export function etichettaArea(area: string | null | undefined): string | null {
  return isAreaFeedback(area) ? AREE_FEEDBACK[area] : null;
}

// Ultimo pezzo dell'etichetta, per il chip "Punto: Tabella movimenti › Modifica".
export function etichettaAreaBreve(area: string | null | undefined): string | null {
  const e = etichettaArea(area);
  return e ? (e.split(" › ").at(-1) ?? e) : null;
}
