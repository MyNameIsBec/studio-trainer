import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, expect, test } from 'vitest';

afterEach(cleanup);
import type { GradeReport } from '@so/shared';
import { GradeReportView } from '../src/components/GradeReportView.tsx';

const base: GradeReport = {
  exerciseId: 'x', kind: 'script', outcome: 'fail', durationMs: 12,
  checks: [
    { name: 'ok: stdout', passed: true, severity: 'error', message: 'ok' },
    { name: 'stdout caso 2', passed: false, severity: 'error', message: 'diverso', expected: 'tre\n', actual: 'due\n' },
  ],
  warnings: ['warning: variabile non usata'], notices: ['nota del correttore'],
};

test('mostra atteso e ottenuto, avvisi e note', () => {
  render(<GradeReportView report={{ ...base, compileOutput: 'errore di compilazione' }} />);
  expect(screen.getByText('Non superato')).toBeTruthy();
  expect(screen.getByText('tre', { exact: false }).textContent).toContain('tre');
  expect(screen.getByText('due', { exact: false }).textContent).toContain('due');
  expect(screen.getByText('Atteso')).toBeTruthy();
  expect(screen.getByText('Ottenuto')).toBeTruthy();
  expect(screen.getByText('nota del correttore')).toBeTruthy();
  expect(screen.getByText('warning: variabile non usata')).toBeTruthy();
  expect(screen.getByText('errore di compilazione').tagName).toBe('PRE');
});

test('la gravità colora solo i controlli falliti: uno superato non è mai "error"', () => {
  render(<GradeReportView report={{ ...base, checks: [...base.checks, { name: 'stile', passed: false, severity: 'warning', message: 'm' }] }} />);
  const cls = (name: string) => [...screen.getByText(name).closest('li')!.classList].sort();
  expect(cls('ok: stdout')).toEqual(['check', 'ok']);
  expect(cls('stdout caso 2')).toEqual(['check', 'error', 'ko']);
  expect(cls('stile')).toEqual(['check', 'ko', 'warning']);
});

test('i controlli falliti compaiono prima di quelli superati', () => {
  render(<GradeReportView report={base} />);
  const failed = screen.getByText('stdout caso 2');
  const passed = screen.getByText('ok: stdout');
  expect(failed.compareDocumentPosition(passed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('badge per i tre esiti', () => {
  const { rerender } = render(<GradeReportView report={{ ...base, outcome: 'pass' }} />);
  expect(screen.getByText('Superato')).toBeTruthy();
  rerender(<GradeReportView report={{ ...base, outcome: 'error' }} />);
  expect(screen.getByText('Errore')).toBeTruthy();
});

test('stdout troncato mostra la nota a 64 KB (flag, anche con 65534 byte)', () => {
  const stdout = 'a'.repeat(65534);
  render(<GradeReportView report={{ ...base, stdout, stdoutTruncated: true }} />);
  expect(screen.getByText('(output troncato a 64 KB)')).toBeTruthy();
});

test('stdout breve non mostra la nota', () => {
  render(<GradeReportView report={{ ...base, stdout: 'ciao\n' }} />);
  expect(screen.queryByText('(output troncato a 64 KB)')).toBeNull();
  expect(screen.getByText('ciao', { exact: false })).toBeTruthy();
});

test('65536 byte senza flag: nessuna nota', () => {
  render(<GradeReportView report={{ ...base, stdout: 'a'.repeat(65536) }} />);
  expect(screen.queryByText('(output troncato a 64 KB)')).toBeNull();
});

test('eventi e dump dei thread restano riga per riga in un riquadro, fuori dal paragrafo', () => {
  const message = 'Deadlock: nessun progresso\nThread fermi (stato e chiamate in corso):\nCliente1 WAITING\n    at Piscina.entra(Piscina.java:9)\nUltimi eventi (#seq thread TIPO id dati):\n#1 Cliente1 ENTRA 1';
  const { container } = render(<GradeReportView report={{ ...base, checks: [{ name: 'deadlock', passed: false, severity: 'error', message }] }} />);
  expect(container.querySelector('.check > p')!.textContent).toBe('Deadlock: nessun progresso');
  expect(container.querySelector('pre.check-detail')!.textContent).toBe(message.split('\n').slice(1).join('\n'));
});

test('causa probabile: resta nel testo con il codice in evidenza, lo stack va nel riquadro', () => {
  const message = 'Eccezione nel thread T0: X\nCausa probabile: `if` al posto di `while`\n    at Mutex.entra(Mutex.java:3)';
  const { container } = render(<GradeReportView report={{ ...base, checks: [{ name: 'eccezione', passed: false, severity: 'error', message }] }} />);
  expect([...container.querySelectorAll('.check > p code')].map((c) => c.textContent)).toEqual(['if', 'while']);
  expect(container.querySelector('pre.check-detail')!.textContent).toContain('at Mutex.entra');
});

test('un esito superato con un avviso lo mostra prima dei controlli', () => {
  render(<GradeReportView report={{ ...base, outcome: 'pass', warnings: ['Il monitor funziona, ma non evita la posticipazione indefinita.'] }} />);
  const warning = screen.getByText(/non evita la posticipazione/);
  expect(warning.compareDocumentPosition(screen.getByText('ok: stdout')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('Attenzione')).toBeTruthy();
});
