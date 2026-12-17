import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { z } from 'zod';

/**
 * Risultato scritto da `Harness.esegui` (content/monitor/_lib/Harness.java) nel file `-Dso.risultato=<percorso>`.
 *
 * Autenticazione: il codice dello studente gira nella stessa JVM del harness e può scrivere file e stdout, quindi
 * il risultato è firmato. Chi lancia la JVM genera una chiave con `newHarnessKey()` e la passa **solo sullo stdin**
 * (prima riga); il harness la legge come prima istruzione di `esegui`, prima che una classe dello studente sia
 * inizializzata, la tiene solo in variabili locali (mai campi, proprietà, ambiente o argomenti, leggibili da
 * riflessione, `System.getenv` o `/proc/self/cmdline`) e sostituisce lo stdin con uno vuoto. Il file contiene il
 * JSON del risultato con in coda il campo `"firma"` = HMAC-SHA256(chiave, JSON senza la firma): leggere il file
 * non rivela la chiave, e senza chiave non si produce una firma valida.
 */
export interface HarnessCheck { name: string; passed: boolean; message: string }
export interface HarnessResult {
  esito: 'pass' | 'fail' | 'deadlock' | 'error';
  checks: HarnessCheck[];
  avvisi: string[];
  /** Ultimi 40 eventi prima della prima violazione, formato `#seq thread TIPO id dati…`. */
  eventi: string[];
  /** Stato e primi 6 frame dei thread bloccati; vuoto salvo deadlock/thread non terminati. */
  dump: string;
}

const HarnessResultSchema = z.object({
  esito: z.enum(['pass', 'fail', 'deadlock', 'error']),
  checks: z.array(z.object({ name: z.string(), passed: z.boolean(), message: z.string() })),
  avvisi: z.array(z.string()),
  eventi: z.array(z.string()),
  dump: z.string(),
});

/** Chiave nuova per un'esecuzione del harness (64 cifre esadecimali), da passare sullo stdin come `${key}\n`. */
export function newHarnessKey(): string {
  return randomBytes(32).toString('hex');
}

// Il harness scrive la firma come ultimo campo: `{…},"firma":"<hex>"}` → corpo firmato = `{…}`.
const SIGNED = /^(\{[\s\S]*),"firma":"([0-9a-f]{64})"\}\n?$/;

/**
 * Legge e autentica il risultato: null se il file non è un file regolare (lstat: niente symlink o FIFO lasciati
 * dal codice dello studente), se la firma non corrisponde alla chiave o se la forma non è quella attesa.
 * null va trattato come esito mancante (harness ucciso, scaduto o risultato alterato), mai come pass.
 */
export async function readHarnessResult(path: string, key: string): Promise<HarnessResult | null> {
  const st = await lstat(path).catch(() => null);
  if (!st?.isFile()) return null;
  const text = await readFile(path, 'utf8').catch(() => null);
  if (text === null) return null;
  const m = SIGNED.exec(text);
  if (!m) return null;
  const body = `${m[1]}}`;
  const expected = createHmac('sha256', key).update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(m[2]!, 'hex'))) return null;
  let data: unknown;
  try { data = JSON.parse(body); } catch { return null; }
  const parsed = HarnessResultSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
