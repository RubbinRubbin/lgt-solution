/**
 * Gestione obiezioni — settore energetico (luce, gas, mercato libero).
 *
 * Queste sono le obiezioni più frequenti raccolte da operatori del settore
 * (PDF preventivo Modulo 1: "vulnerabilità gas", "cambio gestore", ecc.).
 *
 * Vengono iniettate nel system prompt dell'agent ElevenLabs come
 * "knowledge base" + esempi di risposta. La knowledge base viene poi
 * editata dal cliente via dashboard (Fase 3) senza toccare codice.
 */

export interface Objection {
  id: string;
  /** Trigger frasi del cliente che attivano questa obiezione (matching semantico via LLM) */
  triggers: string[];
  /** Risposta consigliata in italiano, naturale, da segretario di Giuseppe */
  response: string;
  /** Tag per analytics */
  tags: string[];
}

export const OBJECTIONS_ENERGY: Objection[] = [
  {
    id: 'not-interested',
    triggers: [
      'non mi interessa',
      'non sono interessato',
      'sto bene così',
      'va bene quello che ho',
    ],
    response:
      "La capisco perfettamente. Le faccio solo una domanda veloce: quanto paga oggi a bolletta? Tante volte i clienti pensano di avere la migliore offerta e invece scopriamo che si può risparmiare anche 200 euro l'anno con un controllo gratuito. Ci mette 5 minuti.",
    tags: ['cold-objection', 'discovery'],
  },
  {
    id: 'change-supplier-recently',
    triggers: ['ho cambiato da poco', 'ho appena cambiato fornitore', 'ho appena fatto il contratto'],
    response:
      "Perfetto, allora siamo in tempo. Le ricordo che entro 14 giorni può ancora valutare se la condizione è davvero la migliore. Se vuole le mando un'analisi gratuita: se è già tutto a posto, almeno è certo. Le va?",
    tags: ['recent-switch', 'window-of-opportunity'],
  },
  {
    id: 'gas-vulnerability',
    triggers: [
      'vulnerabilità gas',
      'sono vulnerabile',
      'tutela gas',
      'sono nei vulnerabili',
    ],
    response:
      "Ottimo, allora sa già che il regime di tutela per i clienti vulnerabili continua. Noi possiamo verificare se nel mercato libero ci sono offerte dedicate ai vulnerabili più convenienti rispetto alla tutela. Servono 2 minuti, le va?",
    tags: ['regulation', 'vulnerable-customer'],
  },
  {
    id: 'send-info-by-email',
    triggers: ['mi mandi qualcosa per email', 'mi manda materiale', 'mi scriva su whatsapp'],
    response:
      "Volentieri. Per essere sicuro di mandarle qualcosa di utile, quanto paga di luce e gas adesso? Così le mando il confronto giusto, non un volantino generico.",
    tags: ['stall-tactic', 'discovery'],
  },
  {
    id: 'i-am-busy',
    triggers: ['sono al lavoro', 'sono impegnato', 'la richiamo io', 'non posso adesso'],
    response:
      "Mi scusi. Le rubo davvero un minuto solo per fissarle un appuntamento telefonico nell'orario che preferisce. Domani mattina o nel pomeriggio?",
    tags: ['callback', 'appointment'],
  },
  {
    id: 'who-gave-my-number',
    triggers: ['chi le ha dato il mio numero', 'come mai mi ha chiamato'],
    response:
      "Glielo dico subito. Il suo nominativo me l'ha dato {referrerName}, che è già nostro cliente e ha pensato che potesse interessarle. Non siamo un call center, glielo confermo.",
    tags: ['trust-building', 'gdpr'],
  },
  {
    id: 'wrong-number',
    triggers: ['ha sbagliato numero', 'non sono io', 'non lo conosco', 'non c’è nessun {firstName} qui'],
    response:
      "Mi scusi, deve essere stato un errore di trascrizione. Tolgo subito il suo numero dalla lista. Buona giornata!",
    tags: ['wrong-number', 'do-not-call'],
  },
  {
    id: 'do-not-call-me',
    triggers: ['non chiamatemi più', 'mettetemi nel registro', 'opposizioni', 'cancellatemi'],
    response:
      "Certo, capisco perfettamente. La rimuovo subito dalla nostra lista, non la chiameremo mai più. Mi scuso per il disturbo, le auguro buona giornata.",
    tags: ['do-not-call', 'gdpr-required'],
  },
];

/** Ritorna le obiezioni serializzate come knowledge base testuale per il system prompt. */
export function serializeObjectionsForPrompt(objections: Objection[] = OBJECTIONS_ENERGY): string {
  return objections
    .map((o, i) => {
      const examples = o.triggers.slice(0, 3).map((t) => `"${t}"`).join(' / ');
      return `${i + 1}. Quando il cliente dice qualcosa come ${examples}:\n   → ${o.response}`;
    })
    .join('\n\n');
}
