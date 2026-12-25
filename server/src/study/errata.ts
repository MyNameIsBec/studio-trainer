/** content/<materia>/errata.json: dove le note sbagliano o tacciono una condizione, da dire nelle lezioni. ERRATA.md è la versione per chi le mantiene. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { SubjectProfile } from '@so/shared';

const errataSchema = ({ chapters }: SubjectProfile) => z.strictObject({
  voci: z.array(z.strictObject({
    /** Il titolo della voce in ERRATA.md, o ciò che la identifica. */
    voce: z.string().min(1),
    tipo: z.enum(['errore', 'precisazione']),
    // Mancano entrambi se la voce non riguarda una lezione: esercizi, guide, esami svolti.
    capitolo: z.number().int().min(1).max(chapters.length).optional(),
    sezioni: z.array(z.string()).min(1).optional(),
    /**
     * Che cosa scrive la nota e che cosa è giusto: brevi, con le formule fra `$`. Fra «» solo parole della nota, prese nel punto
     * sbagliato: quando non ci sono più, la lezione smette di mostrare la voce.
     */
    nota: z.string().min(1),
    giusto: z.string().min(1),
  })),
}).superRefine(({ voci }, ctx) => {
  const seen = new Set<string>();
  voci.forEach(({ voce, capitolo, sezioni }, i) => {
    const fail = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: ['voci', i, field], message: `${voce}: ${message}` });
    if (seen.has(voce)) fail('voce', 'voce ripetuta');
    seen.add(voce);
    if ((capitolo === undefined) !== (sezioni === undefined)) fail('sezioni', 'capitolo e sezioni vanno insieme');
    else if (sezioni?.some((s) => !/^\d+(\.\d+)+$/.test(s) || !s.startsWith(`${capitolo}.`))) fail('sezioni', `attese sezioni del capitolo ${capitolo}`);
  });
});

export type Erratum = z.infer<ReturnType<typeof errataSchema>>['voci'][number];

/** Il file è facoltativo; se c'è ed è guasto, lancia. */
export function loadErrata(file: string, subject: SubjectProfile): Erratum[] {
  if (!fs.existsSync(file)) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${path.basename(file)}: JSON non valido: ${(e as Error).message}`);
  }
  const parsed = errataSchema(subject).safeParse(raw);
  if (!parsed.success) throw new Error(`${path.basename(file)}: ${z.prettifyError(parsed.error)}`);
  return parsed.data.voci;
}

/** Ciò che conta di una frase: non spazi, grassetti, maiuscole, tipo di apostrofo, né graffe e spaziature del TeX. */
const essence = (text: string): string =>
  text.replace(/\\(?:left|right|text|mathrm)(?![a-zA-Z])|\\[,;:! ]/g, '').replace(/[\s*`${}«»]/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase();

const quotesOf = (nota: string): string[] => [...nota.matchAll(/«([^»]+)»/g)].map((m) => m[1]!);

/** Le citazioni fra «» di una voce che nel testo non ci sono. */
export function missingQuotes(nota: string, text: string): string[] {
  const inside = essence(text);
  return quotesOf(nota).filter((q) => !inside.includes(essence(q)));
}

/** Falso se la nota è stata corretta: delle frasi citate non ne resta nessuna. Senza citazioni non lo si può sapere, e la voce vale. */
export function stillInNote(nota: string, text: string): boolean {
  const quotes = quotesOf(nota);
  return quotes.length === 0 || missingQuotes(nota, text).length < quotes.length;
}
