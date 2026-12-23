import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { optionOrder } from '../src/option-order.ts';

interface Q { id: string; type: 'mcq' | 'tf'; options: string[]; stem: string; spiegazione: string; correct: number[] }
const dir = path.join(import.meta.dirname, '../../content/theory');
const bank = fs.readdirSync(dir).flatMap((f) => (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { questions: Q[] }).questions);
const PRESENTATIONS = Array.from({ length: 50 }, (_, i) => i);
const same = (q: { options: string[] }) => q.options.map((_, i) => i);
const q = (options: string[], id = 'c01-q001', type: 'mcq' | 'tf' = 'mcq') => ({ id, type, options });

test('tutta la banca: ogni ordine è una permutazione degli indici originali, stabile e senza toccare le opzioni', () => {
  expect(bank.length).toBeGreaterThan(400);
  for (const item of bank) {
    for (const n of PRESENTATIONS) {
      const order = optionOrder(item, n);
      expect([...order].sort((a, b) => a - b), item.id).toEqual(same(item));
      expect(optionOrder(structuredClone(item), n)).toEqual(order);
    }
    expect(optionOrder(item, null)).toEqual(same(item));
  }
});

test('tutta la banca: i vero/falso non si muovono; le scelte multiple cambiano posto da una presentazione all’altra', () => {
  for (const item of bank) {
    const orders = PRESENTATIONS.map((n) => optionOrder(item, n));
    if (item.type === 'tf') for (const o of orders) expect(o, item.id).toEqual([0, 1]);
    else for (let i = 0; i < 4; i++) expect(new Set(orders.map((o) => o[i])).size, `${item.id} posizione ${i}`).toBe(4);
  }
});

test('nella banca nessuna domanda ha opzioni, testo o spiegazione che contano sulla posizione', () => {
  // Se un giorno ne arriva una: resta ferma da sola se è un'opzione; una spiegazione così va riscritta.
  const fixed = bank.filter((item) => item.type === 'mcq' && PRESENTATIONS.every((n) => optionOrder(item, n).join() === '0,1,2,3'));
  expect(fixed.map((x) => x.id)).toEqual([]);
  const ordinal = /\b(prim|second|terz|quart|ultim)[aoei]\s+(opzion|rispost|alternativ)/i;
  const letter = /\b([Oo]pzion[ei]|[Rr]ispost[ae]|[Aa]lternativ[ae])\s+(\([a-dA-D]\)|[A-D]\b)/;
  expect(bank.filter((x) => [ordinal, letter].some((re) => re.test(`${x.stem}\n${x.spiegazione}`))).map((x) => x.id))
    // «alla prima risposta» di un processo: non è un'opzione.
    .toEqual(['c13-q008']);
});

test('un’opzione che parla delle altre tiene ferma tutta la domanda', () => {
  for (const special of [
    'Tutte le precedenti', 'Nessuna delle precedenti', 'Nessuna delle altre', 'Tutte le altre', 'Entrambe le precedenti',
    'Tutte le risposte sono corrette', 'Nessuna di queste', 'La prima e la terza', 'Sia la a che la c', 'Le prime due', 'Le risposte A e B',
    'Come la risposta precedente, ma con fork', 'Nessuna delle alternative proposte', 'Tutte le affermazioni sopra',
  ]) {
    for (const at of [0, 3]) {
      const options = ['uno', 'due', 'tre'];
      options.splice(at, 0, special);
      for (const n of PRESENTATIONS) expect(optionOrder(q(options), n), special).toEqual([0, 1, 2, 3]);
    }
  }
});

test('parole che somigliano ma parlano d’altro non fermano niente', () => {
  for (const plain of [
    'Tutte le partizioni hanno la stessa dimensione', 'Che il comando precedente è terminato con errore', 'Tutti e quattro i file',
    'La prima esegue un processo per volta, la seconda più processi insieme', 'Nessuno dei due, perché hanno dimensione fissa',
    'Entrambi verso l’alto, uno sopra l’altro', 'Tutti gli utenti del sistema', 'Attende la fine del precedente',
    'Tutte le pagine del processo presenti sul disco', 'Alterna i processi A e B',
  ]) {
    const options = [plain, 'uno', 'due', 'tre'];
    expect(new Set(PRESENTATIONS.map((n) => optionOrder(q(options), n).join())).size, plain).toBeGreaterThan(10);
  }
});
