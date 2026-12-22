// Email della domenica: com'è andata la settimana, cosa arriva e a cosa stare
// attento. Logica pura (testata): i dati li raccoglie settimana-dati.ts. I
// consigli nascono solo dai numeri di Radar, mai su cosa comprare o vendere.

export type DatiSettimana = {
  da: string;
  a: string;
  // null = dato non disponibile (errore o migration mancante): la sezione lo dice.
  spese: {
    totale: number;
    entrate: number;
    mediaSettimane: number;
    categorie: { nome: string; settimana: number; media: number }[];
    piuAlta: { titolo: string; importo: number; data: string } | null;
    giorniDalCaricamento: number | null;
    budget: { residuo: number; perGiorno: number; scarto: number } | null;
  } | null;
  investimenti: {
    valore: number;
    // Variazione al netto di quanto versato o venduto in settimana.
    mercato: number;
    mercatoPct: number | null;
    versato: number;
    migliore: { nome: string; pct: number } | null;
    peggiore: { nome: string; pct: number } | null;
  } | null;
  allenamenti: { sessioni: { data: string; durata: number | null }[]; mediaSettimane: number } | null;
  alimentazione: { giorniSegnati: number; kcalMedia: number; proteineMedia: number; target: number | null; peso: { kg: number; differenza: number | null } | null } | null;
  agenda: { passati: number; prossimi: { titolo: string; quando: string }[]; compleanni: { nome: string; mancano: number; data: string }[] } | null;
};

export type ConsiglioSettimana = { tono: "attento" | "bene" | "idea"; testo: string };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
const euro0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" });
const intero = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0, useGrouping: "always" });
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1).replace(".", ",")}%`;
const segno = (n: number) => `${n >= 0 ? "+" : "−"}${euro0.format(Math.abs(n))}`;
const plurale = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`;
const giornoMese = (iso: string) => new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

// Al massimo cinque, prima quello a cui stare attento.
export function consigliSettimana(d: DatiSettimana): ConsiglioSettimana[] {
  const attento: string[] = [];
  const bene: string[] = [];
  const idea: string[] = [];
  const s = d.spese;
  if (s) {
    const sopra = s.categorie
      .filter((c) => c.media > 0 && c.settimana - c.media >= 20 && c.settimana >= c.media * 1.4)
      .sort((x, y) => y.settimana - y.media - (x.settimana - x.media))[0];
    if (sopra) attento.push(`Hai speso troppo in ${sopra.nome}: ${euro0.format(sopra.settimana)}, di solito ${euro0.format(sopra.media)} a settimana.`);
    if (s.budget && s.budget.residuo <= 0) attento.push(`Il budget del mese è finito: sei sopra di ${euro0.format(-s.budget.residuo)}.`);
    else if (s.budget && s.budget.scarto > 0) attento.push(`Stai spendendo più veloce del budget: per rientrare restano ${euro0.format(s.budget.perGiorno)} al giorno.`);
    if (s.giorniDalCaricamento !== null && s.giorniDalCaricamento > 3) idea.push(`Carica gli estratti: l'ultimo caricamento è di ${s.giorniDalCaricamento} giorni fa, quindi le spese qui sopra possono essere incomplete.`);
    else if (s.mediaSettimane > 0 && s.totale <= s.mediaSettimane * 0.8) bene.push(`Hai speso ${euro0.format(s.mediaSettimane - s.totale)} meno del solito.`);
  }
  const al = d.allenamenti;
  if (al) {
    const n = al.sessioni.length;
    if (n === 0) attento.push("Nessun allenamento registrato: scegli già adesso il giorno per il prossimo.");
    else if (n >= al.mediaSettimane && al.mediaSettimane > 0) bene.push(`${plurale(n, "allenamento", "allenamenti")} in settimana: sei in linea o sopra la tua media.`);
  }
  const m = d.alimentazione;
  if (m) {
    if (m.giorniSegnati >= 3 && m.target) {
      const scarto = (m.kcalMedia - m.target) / m.target;
      if (scarto > 0.1) attento.push(`In media ${intero.format(m.kcalMedia - m.target)} kcal al giorno sopra il tuo obiettivo.`);
      else if (scarto < -0.1) attento.push(`In media ${intero.format(m.target - m.kcalMedia)} kcal al giorno sotto il tuo obiettivo.`);
      else bene.push("Con le calorie sei rimasto vicino al tuo obiettivo.");
    }
    if (m.giorniSegnati < 4) idea.push(`Hai segnato i pasti ${plurale(m.giorniSegnati, "giorno", "giorni")} su 7: con più giorni i numeri diventano affidabili.`);
  }
  const reg = d.agenda?.compleanni.find((c) => c.mancano <= 31);
  if (reg) idea.push(reg.mancano <= 14 ? `Pensa al regalo per ${reg.nome}: il compleanno è ${reg.mancano === 1 ? "domani" : `tra ${reg.mancano} giorni`}.` : `Il ${giornoMese(reg.data)} è il compleanno di ${reg.nome}: hai tempo per scegliere il regalo.`);
  if ((d.agenda?.prossimi.length ?? 0) >= 8) attento.push(`Settimana piena: ${d.agenda!.prossimi.length} impegni in arrivo. Tieni libero almeno un momento per te.`);
  return [
    ...attento.map((testo) => ({ tono: "attento" as const, testo })),
    ...idea.map((testo) => ({ tono: "idea" as const, testo })),
    ...bene.map((testo) => ({ tono: "bene" as const, testo })),
  ].slice(0, 5);
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Riga = { testo: string; valore?: string; colore?: string };
type Sezione = { titolo: string; grande?: string; sotto?: string; righe: Riga[]; link: string; etichettaLink: string };

function sezioni(d: DatiSettimana, sito: string): Sezione[] {
  const no: Riga[] = [{ testo: "Dati non disponibili questa settimana." }];
  const VERDE = "#5fd3a6";
  const ROSSO = "#ff8a98";
  const { spese: s, investimenti: i, allenamenti: al, alimentazione: m, agenda: ag } = d;
  const diff = s && s.mediaSettimane > 0 ? s.totale - s.mediaSettimane : null;
  const minuti = al?.sessioni.reduce((t, x) => t + (x.durata ?? 0), 0) ?? 0;
  return [
    {
      titolo: "Spese",
      grande: s ? euro.format(s.totale) : undefined,
      sotto: s ? (diff === null ? "Spesi in settimana" : Math.abs(diff) < 1 ? "Come le tue ultime settimane" : `${euro0.format(Math.abs(diff))} ${diff > 0 ? "più" : "meno"} della tua media settimanale`) : undefined,
      righe: s
        ? [
            ...[...s.categorie].filter((c) => c.settimana > 0).sort((x, y) => y.settimana - x.settimana).slice(0, 4).map((c) => ({ testo: c.nome, valore: euro.format(c.settimana), colore: c.media > 0 && c.settimana >= c.media * 1.4 && c.settimana - c.media >= 20 ? ROSSO : undefined })),
            ...(s.piuAlta ? [{ testo: `La più alta: ${s.piuAlta.titolo}`, valore: euro.format(s.piuAlta.importo) }] : []),
            ...(s.entrate > 0 ? [{ testo: "Entrate", valore: euro.format(s.entrate), colore: VERDE }] : []),
          ]
        : no,
      link: `${sito}/spese`,
      etichettaLink: "Apri le spese",
    },
    {
      titolo: "Investimenti",
      grande: i ? euro0.format(i.valore) : undefined,
      sotto: i ? `${segno(i.mercato)}${i.mercatoPct === null ? "" : ` (${pct(i.mercatoPct)})`} dal mercato in sette giorni` : undefined,
      righe: i
        ? [
            ...(i.migliore ? [{ testo: `Il migliore: ${i.migliore.nome}`, valore: pct(i.migliore.pct), colore: i.migliore.pct >= 0 ? VERDE : ROSSO }] : []),
            ...(i.peggiore ? [{ testo: `Il peggiore: ${i.peggiore.nome}`, valore: pct(i.peggiore.pct), colore: i.peggiore.pct >= 0 ? VERDE : ROSSO }] : []),
            ...(i.versato ? [{ testo: i.versato > 0 ? "Versato in settimana" : "Venduto in settimana", valore: euro0.format(Math.abs(i.versato)) }] : []),
          ]
        : no,
      link: `${sito}/investimenti`,
      etichettaLink: "Apri gli investimenti",
    },
    {
      titolo: "Allenamento",
      grande: al ? plurale(al.sessioni.length, "sessione", "sessioni") : undefined,
      sotto: al && minuti > 0 ? `${minuti} minuti in tutto` : undefined,
      righe: al ? al.sessioni.map((x) => ({ testo: giornoMese(x.data), valore: x.durata ? `${x.durata} min` : "" })) : no,
      link: `${sito}/allenamenti`,
      etichettaLink: "Apri l'allenamento",
    },
    {
      titolo: "Alimentazione",
      grande: m && m.giorniSegnati > 0 ? `${intero.format(m.kcalMedia)} kcal` : undefined,
      sotto: m && m.giorniSegnati > 0 ? `in media al giorno${m.target ? `, obiettivo ${intero.format(m.target)}` : ""}` : undefined,
      righe: m
        ? [
            { testo: "Giorni segnati", valore: `${m.giorniSegnati} su 7` },
            ...(m.giorniSegnati > 0 ? [{ testo: "Proteine al giorno", valore: `${intero.format(m.proteineMedia)} g` }] : []),
            ...(m.peso ? [{ testo: "Peso", valore: `${m.peso.kg.toFixed(1).replace(".", ",")} kg${m.peso.differenza ? ` (${m.peso.differenza > 0 ? "+" : "−"}${Math.abs(m.peso.differenza).toFixed(1).replace(".", ",")})` : ""}` }] : []),
          ]
        : no,
      link: `${sito}/alimentazione`,
      etichettaLink: "Apri l'alimentazione",
    },
    {
      titolo: "Agenda: cosa arriva",
      sotto: ag ? `${plurale(ag.passati, "impegno", "impegni")} in settimana, ${plurale(ag.prossimi.length, "impegno", "impegni")} nei prossimi sette giorni` : undefined,
      righe: ag
        ? [
            ...ag.prossimi.slice(0, 12).map((e) => ({ testo: e.titolo, valore: e.quando })),
            ...(ag.prossimi.length > 12 ? [{ testo: `Altri ${ag.prossimi.length - 12} in agenda` }] : []),
            ...ag.compleanni.map((c) => ({ testo: `🎂 ${c.nome}`, valore: giornoMese(c.data) })),
          ]
        : no,
      link: `${sito}/agenda`,
      etichettaLink: "Apri l'agenda",
    },
  ];
}

// Sfondo nero su ogni tabella e cella (bgcolor più stile): i client di posta
// ignorano gli sfondi messi su body e div.
export function emailSettimana(d: DatiSettimana, sito: string): { subject: string; html: string; text: string } {
  const consigli = consigliSettimana(d);
  const parti = sezioni(d, sito);
  const periodo = `${giornoMese(d.da)} – ${giornoMese(d.a)}`;
  const NERO = 'bgcolor="#000000" style="background-color:#000000;';
  const CARTA = 'bgcolor="#141414" style="background-color:#141414;';
  const FONT = "font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;";
  const SERIF = "font-family:Georgia,'Times New Roman',serif;";
  const spazio = `<tr><td ${NERO}height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>`;
  const TONO = { attento: ["Attenzione", "#ff8a98"], idea: ["Da fare", "#f2b33d"], bene: ["Bene", "#5fd3a6"] } as const;

  const blocco = (interno: string) =>
    `<tr><td ${CARTA}border-radius:18px;padding:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" ${CARTA}">${interno}</table></td></tr>${spazio}`;
  const cella = (stile: string, testo: string, extra = "") => `<td ${extra} ${CARTA}${stile}">${testo}</td>`;

  const bloccoConsigli = consigli.length
    ? blocco(
        `<tr>${cella(`${SERIF}font-size:22px;color:#f5f5f5;padding-bottom:6px;`, "A cosa stare attento")}</tr>` +
          consigli
            .map((c) => `<tr>${cella(`${FONT}font-size:15px;line-height:1.45;color:#e6e6e6;padding:8px 0;`, `<b style="color:${TONO[c.tono][1]}">${TONO[c.tono][0]}.</b> ${esc(c.testo)}`)}</tr>`)
            .join("")
      )
    : "";
  const blocchi = parti
    .map((p) =>
      blocco(
        `<tr>${cella(`${SERIF}font-size:22px;color:#f5f5f5;`, esc(p.titolo), 'colspan="2"')}</tr>` +
          (p.grande ? `<tr>${cella(`${SERIF}font-size:34px;line-height:1.2;color:#ffffff;padding-top:6px;`, esc(p.grande), 'colspan="2"')}</tr>` : "") +
          (p.sotto ? `<tr>${cella(`${FONT}font-size:14px;color:#a3a3a3;padding:2px 0 10px;`, esc(p.sotto), 'colspan="2"')}</tr>` : "") +
          p.righe
            .map(
              (r) =>
                `<tr>${cella(`${FONT}font-size:15px;color:#e6e6e6;padding:8px 12px 8px 0;border-top:1px solid #2a2a2a;`, esc(r.testo))}${cella(`${FONT}font-size:15px;color:${r.colore ?? "#f5f5f5"};padding:8px 0;border-top:1px solid #2a2a2a;white-space:nowrap;`, esc(r.valore ?? ""), 'align="right"')}</tr>`
            )
            .join("") +
          `<tr>${cella(`${FONT}font-size:14px;padding-top:14px;`, `<a href="${esc(p.link)}" style="color:#e0708a;text-decoration:none;font-weight:600;">${esc(p.etichettaLink)}</a>`, 'colspan="2"')}</tr>`
      )
    )
    .join("");

  const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body ${NERO}margin:0;padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" ${NERO}"><tr><td align="center" ${NERO}padding:24px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" ${NERO}max-width:560px;"><tr><td ${NERO}${FONT}font-size:14px;color:#e0708a;font-weight:700;">Radar</td></tr><tr><td ${NERO}${SERIF}font-size:36px;line-height:1.1;color:#ffffff;padding:4px 0;">La tua settimana</td></tr><tr><td ${NERO}${FONT}font-size:15px;color:#a3a3a3;">${esc(periodo)}</td></tr>${spazio}${bloccoConsigli}${blocchi}<tr><td ${NERO}${FONT}font-size:12px;color:#8a8a8a;">Si spegne da Impostazioni, Altri avvisi.</td></tr></table></td></tr></table></body></html>`;
  const text = [
    `La tua settimana, ${periodo}`,
    ...(consigli.length ? ["", "A COSA STARE ATTENTO", ...consigli.map((c) => `- ${c.testo}`)] : []),
    ...parti.flatMap((p) => ["", p.titolo.toUpperCase(), ...[p.grande, p.sotto].filter((x): x is string => !!x), ...p.righe.map((r) => `- ${r.testo}${r.valore ? `: ${r.valore}` : ""}`)]),
    "",
    sito,
  ].join("\n");
  return { subject: `La tua settimana, ${periodo}`, html, text };
}
