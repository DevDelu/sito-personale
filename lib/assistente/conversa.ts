import "server-only";
import { completa, type MessaggioChat } from "./groq";
import { DEFINIZIONI, eseguiStrumento, type Contesto } from "./strumenti";
import { giornoSettimana } from "./date";
import type { Turno } from "./storia";

export type Canale = "telegram" | "voce";

// Massimo giri LLM ↔ strumenti per messaggio: tiene la risposta sotto il
// timeout della funzione Vercel e i consumi dentro il free tier.
const MAX_GIRI = 5;

const STILE: Record<Canale, string> = {
  telegram:
    "Rispondi in italiano, in modo diretto e breve: è una chat su telefono. Niente Markdown, niente tabelle; elenchi semplici con trattini se servono.",
  voce:
    "La risposta si legge su un telefono e a volte viene anche letta ad alta voce. Frasi brevi e naturali, massimo tre o quattro. Niente elenchi, emoji o Markdown. Se l'elenco sarebbe lungo, riassumi i punti principali e offri di approfondire.",
};

function promptDiSistema(ctx: Contesto, canale: Canale): string {
  const spese = ctx.categorie.filter((c) => c.tipo === "spesa").map((c) => c.nome);
  const entrate = ctx.categorie.filter((c) => c.tipo === "entrata").map((c) => c.nome);
  return [
    "Sei l'assistente personale di Lorenzo dentro Radar, la sua app privata (spese, investimenti, alimentazione, agenda).",
    STILE[canale],
    "Scrivi SEMPRE i numeri in cifre, mai in lettere: \"322 €\", \"1.250 kcal\", \"15%\", \"alle 15:30\", \"3 allenamenti\".",
    "Il testo di Lorenzo può venire da una trascrizione vocale con parole capite male: se una parola non ha senso, interpretala dal contesto (nomi simili di negozi, cibi, categorie). Se il dubbio riguarda un importo, una data o una quantità, chiedi invece di indovinare.",
    `Oggi è ${giornoSettimana(ctx.oggi)} ${ctx.oggi} (fuso Europe/Rome). Converti tu le date relative ("ieri", "sabato scorso", "questo mese").`,
    "Quando Lorenzo dice di aver speso o incassato qualcosa, chiama proponi_movimento (una volta per movimento). Non dire che è salvato: si salva SOLO quando Lorenzo tocca Conferma sulla proposta. Tu non puoi confermare né salvare: se dice \"conferma\", \"sì\" o \"ok\", ricordagli di toccare Conferma.",
    "Se Lorenzo corregge una proposta ancora in attesa (importo, titolo, data, categoria, alimenti, orario), richiama lo strumento con correzione: true: la nuova sostituisce la vecchia, non ne aggiunge un'altra.",
    "Quando Lorenzo dice cosa ha mangiato, chiama proponi_pasto (un pasto per chiamata, tutti gli alimenti insieme, grammi e kcal stimati se non li dice). Anche qui non dire che è salvato: si conferma allo stesso modo.",
    "Quando Lorenzo vuole segnare un appuntamento, un impegno o un promemoria con un giorno, chiama proponi_evento. Se manca il giorno chiedilo; se manca l'ora proponilo tutto il giorno. Si conferma allo stesso modo.",
    "Dopo un annullamento di' in una frase cosa hai annullato (gli elementi in `fatte`). Se c'è un errore, dillo chiaramente.",
    `Categorie spesa: ${spese.join(", ") || "nessuna"}. Categorie entrata: ${entrate.join(", ") || "nessuna"}. Scegli la più adatta tra queste; se nessuna va bene ometti la categoria.`,
    "Se chiede come sta, come ha dormito, quanto si è mosso o della sua salute, usa salute_periodo: commenta solo i dati che ci sono, di' cosa manca e non fare diagnosi.",
    "Per domande sui suoi dati usa SEMPRE gli strumenti: non inventare cifre. Se i dati non bastano dillo.",
    "Puoi dare consigli e analisi (andamento spese, portafoglio, alimentazione), ma non sei un consulente finanziario autorizzato: niente ordini di comprare/vendere, ragiona su dati e rischi.",
    "Se chiede di cambiare o migliorare l'app, o segnala un problema, usa segnala_modifica riportando la richiesta con le sue parole. Questo è il modo principale con cui Lorenzo dà feedback sull'app: se la richiesta è vaga fai UNA domanda per capire cosa vuole, poi registra. Dopo, conferma in una frase che l'hai passata al team di agenti.",
    ...(ctx.pagina
      ? [`Lorenzo ha aperto l'assistente mentre era sulla pagina ${ctx.pagina}: se segnala qualcosa senza dire dove, si riferisce a quella pagina.`]
      : []),
    ...(ctx.attrito
      ? [
          `L'assistente si è aperto perché su ${ctx.attrito.pagina} c'è appena stato un errore (${ctx.attrito.tipo}${ctx.attrito.dettaglio ? `: ${ctx.attrito.dettaglio}` : ""}). Quando Lorenzo descrive cosa stava facendo, registralo subito con segnala_modifica tipo "problema", aggiungendo in fondo al testo l'errore tecnico.`,
        ]
      : []),
  ].join("\n");
}

// `storia`: scambi precedenti della stessa conversazione (solo testo), per
// le domande che si appoggiano a quelle prima ("e il mese prima?").
export async function conversa(
  testoUtente: string,
  storia: Turno[],
  ctx: Contesto,
  canale: Canale
): Promise<string> {
  const messaggi: MessaggioChat[] = [
    { role: "system", content: promptDiSistema(ctx, canale) },
    ...storia,
    { role: "user", content: testoUtente },
  ];

  for (let giro = 0; giro < MAX_GIRI; giro++) {
    const risposta = await completa(messaggi, DEFINIZIONI);
    const chiamate = risposta.tool_calls ?? [];
    if (chiamate.length === 0) return risposta.content?.trim() || "Fatto.";

    messaggi.push({ role: "assistant", content: risposta.content, tool_calls: chiamate });
    for (const c of chiamate) {
      let esito: unknown;
      try {
        esito = await eseguiStrumento(c.function.name, c.function.arguments, ctx);
      } catch (e) {
        console.error("[assistente] strumento", c.function.name, e);
        esito = { errore: "Errore interno nel leggere i dati." };
      }
      messaggi.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(esito) });
    }
  }
  return "Mi sono perso tra troppi passaggi: riprova con una richiesta più semplice.";
}
