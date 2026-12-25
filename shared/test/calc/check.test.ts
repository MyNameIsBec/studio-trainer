import { describe, expect, test } from 'vitest';
import { checkPart, expectedText, formatNumber, needsUnit, type CalcPart } from '../../src/index.ts';

const field: CalcPart = {
  id: 'a', label: 'campo', value: 6.6437e6, unit: 'N/C',
  wrong: [{ value: 6.74e8, message: 'puntiforme' }, { value: 6.9e8, message: 'altro' }],
};
const state = (part: CalcPart, text: string) => checkPart(part, text).state;

test('la stessa risposta scritta in tanti modi è giusta', () => {
  for (const text of ['6,64·10^6 N/C', '6.64e6 N/C', '6,64 MN/C', '6640 kV/m', '6,64×10⁶ V/m', '6.640.000 N/C', '6,6·10^6 N/C', 'E = 6,65 MV/m'])
    expect(state(field, text), text).toBe('giusta');
});

test('tolleranza del 2% e arrotondamento a tre cifre', () => {
  expect(state({ ...field, value: 100 }, '102 N/C')).toBe('giusta');
  expect(state({ ...field, value: 100 }, '102,1 N/C')).toBe('sbagliata');
  const strict: CalcPart = { id: 'p', label: 'z', value: 1.95996, unit: '', tol: 1e-6 };
  expect(state(strict, '1,96')).toBe('giusta');
  expect(state(strict, '1,960')).toBe('giusta');
  expect(state(strict, '1,95')).toBe('sbagliata');
  // la terza cifra si conta nell'unità di chi scrive
  expect(state({ id: 'k', label: 'K', value: 1.20240e-15, unit: 'J', tol: 1e-6 }, '7,52 keV')).toBe('giusta');
});

test('manca l\'unità: da riscrivere, non sbagliata', () => {
  expect(checkPart(field, '6,64e6')).toEqual({ state: 'da-riscrivere', message: expect.stringMatching(/manca l'unità/i) });
  expect(state(field, 'boh')).toBe('da-riscrivere');
  expect(state(field, '6,64e6 foo')).toBe('da-riscrivere');
  expect(state(field, '  ')).toBe('sbagliata');
});

test('unità di un\'altra grandezza', () => {
  const r = checkPart(field, '6,64e6 J');
  expect(r.state).toBe('sbagliata');
  expect(r.message).toMatch(/«J» misura un'altra grandezza/);
});

test('errori riconosciuti: il più vicino, poi segno e potenza di dieci', () => {
  expect(checkPart(field, '6,75e8 N/C').message).toBe('puntiforme');
  expect(checkPart(field, '6,88e8 N/C').message).toBe('altro');
  expect(checkPart(field, '-6,64e6 N/C').message).toMatch(/segno/);
  expect(checkPart(field, '6,64e4 N/C').message).toMatch(/potenza di dieci/);
  expect(checkPart(field, '5 N/C').message).toMatch(/ricontrolla la formula/);
});

test('errori diversi con lo stesso valore: un messaggio solo, con tutte le cause', () => {
  const part = { ...field, wrong: [{ value: 5e6, message: 'Prima.' }, { value: 5.05e6, message: 'Seconda.' }, { value: 5e6, message: 'Prima.' }, { value: 9e6, message: 'Terza.' }] };
  const { message } = checkPart(part, '5,02e6 N/C');
  expect(message).toMatch(/errori diversi.*Prima\..*Seconda\./);
  expect(message.match(/Prima/g)).toHaveLength(1);
  expect(message).not.toMatch(/Terza/);
  expect(checkPart(part, '9e6 N/C').message).toBe('Terza.');
  // anche il segno opposto è una causa, se nessuno l'ha già scritta
  expect(checkPart({ ...field, wrong: [{ value: -field.value, message: 'Verso.' }] }, '-6,64e6 N/C').message).toBe('Verso.');
  const both = checkPart({ ...field, wrong: [{ value: -6.6e6, message: 'Altra carica.' }] }, '-6,64e6 N/C').message;
  expect(both).toMatch(/Altra carica/);
  expect(both).toMatch(/segno/);
});

test('Gm è gigametri o gauss per metro: decide la dimensione', () => {
  expect(state({ ...field, value: 6.13e10, unit: 'm/s²' }, '61,3 Gm/s²')).toBe('giusta');
  expect(state({ ...field, value: 2e-4, unit: 'T·m' }, '2 Gm')).toBe('giusta');
  expect(state({ ...field, value: 3e12, unit: 'm' }, '3 Tm')).toBe('giusta');
  expect(state({ ...field, value: 3, unit: 'T·m' }, '3 Tm')).toBe('giusta');
  expect(state({ ...field, value: 3, unit: 'Wb·s/m²' }, '3 Ts')).toBe('giusta');
  expect(state({ ...field, value: 3e9, unit: 's' }, '3 Gs')).toBe('giusta');
});

test('il verso scritto a parole: si spiega di usare il segno', () => {
  for (const text of ['46,7 N verso sinistra', '46,7 N a destra', "5 N/C verso l'alto", '5 N/C uscente', '3 N (attrattiva)']) {
    const r = checkPart(field, text);
    expect(r.state, text).toBe('da-riscrivere');
    expect(r.message, text).toMatch(/segno/);
    expect(r.message, text).not.toMatch(/Non riconosco/);
  }
});

test('una risposta giusta vince su un errore tipico vicino', () => {
  expect(state({ ...field, wrong: [{ value: 6.65e6, message: 'no' }] }, '6,65e6 N/C')).toBe('giusta');
});

describe('valore atteso nullo', () => {
  const zero: CalcPart = { id: 'z', label: 'flusso', value: 0, unit: 'N·m²/C', wrong: [{ value: 1.98e6, message: 'normale' }] };
  test('zero, con o senza unità, e un residuo numerico del coseno', () => {
    for (const text of ['0', '0 N·m²/C', '0,0 V·m', '1,2e-10 N·m²/C']) expect(state(zero, text), text).toBe('giusta');
  });
  test('il resto no', () => {
    expect(checkPart(zero, '1,98e6 N·m²/C').message).toBe('normale');
    for (const text of ['1e5 N·m²/C', '2e4 N·m²/C', '100 N·m²/C']) expect(state(zero, text), text).toBe('sbagliata');
    expect(state(zero, '0 J')).toBe('sbagliata');
    expect(state({ ...zero, wrong: undefined }, '0')).toBe('giusta');
    expect(state({ ...zero, wrong: undefined }, '0,001 V·m')).toBe('sbagliata');
  });
  test('zero come errore tipico, anche senza unità', () => {
    expect(checkPart({ ...field, wrong: [{ value: 0, message: 'non è nullo' }] }, '0').message).toBe('non è nullo');
  });
  test('zero come errore tipico: un valore piccolo ma non nullo non è zero', () => {
    const part = { ...field, wrong: [{ value: 0, message: 'non è nullo' }] };
    for (const share of [0.019, 0.01, 1e-4]) expect(checkPart(part, `${(field.value * share).toExponential(4)} ${field.unit}`).message, `${share}`).not.toBe('non è nullo');
    expect(checkPart(part, `${(field.value * 1e-9).toExponential(4)} ${field.unit}`).message).toBe('non è nullo');
  });
});

describe('avviso: un errore tanto vicino al valore giusto da rientrare nella tolleranza', () => {
  const t: CalcPart = { id: 'T', label: 'T', value: 1435, unit: '°C', caution: [{ value: 1415, message: 'Se è l\'aumento, somma T₀.' }] };
  test('più vicino all\'errore: accettato, con l\'avviso', () => {
    for (const text of ['1415 °C', '1,42e3 °C', '1688 K']) expect(checkPart(t, text), text).toEqual({ state: 'giusta', message: 'Accettato. Se è l\'aumento, somma T₀.' });
  });
  test('più vicino al valore giusto: nessun avviso', () => {
    for (const text of ['1435 °C', '1,44e3 °C', '1427 °C', '1708 K', '1450 °C']) expect(checkPart(t, text), text).toEqual({ state: 'giusta', message: 'Giusto.' });
  });
  test('fuori tolleranza resta sbagliato, e la causa è nominata', () => {
    expect(checkPart({ ...t, value: 1000, caution: [{ value: 975, message: 'Se è l\'aumento, somma T₀.' }] }, '975 °C')).toEqual({ state: 'sbagliata', message: 'Se è l\'aumento, somma T₀.' });
  });
});

describe('numeri puri e percentuali (Statistica)', () => {
  const p: CalcPart = { id: 'p', label: 'P(A)', value: 0.35, unit: '' };
  test('numero puro: non si chiede l\'unità', () => {
    expect(needsUnit(p)).toBe(false);
    expect(needsUnit(field)).toBe(true);
    for (const text of ['0,35', '35%', '35 %', '7/20']) expect(state(p, text), text).toBe('giusta');
    expect(state(p, '35')).toBe('sbagliata');
    expect(checkPart(p, '0,35 V').message).toMatch(/numero puro/);
  });
  test('valore in percentuale', () => {
    const pct = { ...p, value: 35, unit: '%' };
    for (const text of ['35', '35%', '0,35']) expect(state(pct, text), text).toBe('giusta');
  });
});

test('«1.200 V» vale per 1200 e per 1,2', () => {
  expect(state({ ...field, value: 1200, unit: 'V' }, '1.200 V')).toBe('giusta');
  expect(state({ ...field, value: 1.2, unit: 'V' }, '1.200 V')).toBe('giusta');
});

test('«6.640·10^3» vale anche 6640·10³', () => {
  for (const text of ['6.640.10^3 N/C', '6.640·10^3 N/C', '6.640e3 N/C']) {
    expect(state(field, text), text).toBe('giusta');
    expect(state({ ...field, value: 6640 }, text), text).toBe('giusta');
  }
});

test('gradi Celsius e kelvin', () => {
  const t: CalcPart = { id: 't', label: 'T', value: 2400, unit: '°C' };
  expect(state(t, '2400 °C')).toBe('giusta');
  expect(state(t, '2673 K')).toBe('giusta');
});

test('valori scritti all\'italiana', () => {
  expect([0, 133.4, 22.5, 0.03, 3.6e6, -3.853e-7, 999.7, 0.0099].map((v) => formatNumber(v)))
    .toEqual(['0', '133', '22,5', '0,0300', '3,60·10⁶', '−3,85·10⁻⁷', '1,00·10³', '9,90·10⁻³']);
  expect(expectedText(field)).toBe('6,64·10⁶ N/C');
  expect(expectedText({ id: 'x', label: '', value: 1.95996, unit: '', tol: 0.001 })).toBe('1,960');
  expect(state(field, expectedText(field))).toBe('giusta');
});

test('un\'unità sbagliata nell\'esercizio è un errore di chi lo scrive', () => {
  expect(() => needsUnit({ ...field, unit: 'boh' })).toThrow(/boh/);
});

test('unità che si possono aggiungere senza cambiare il numero', () => {
  const p: CalcPart = { id: 'g', label: 'Giri in un minuto', value: 3316, unit: '', alsoUnits: ['giri', 'giri/min', 'min^-1'] };
  for (const a of ['3320', '3.320', '3320 giri/min', '3.320 giri/min', '3320 rpm', '3320 RPM', '3320 giri', '3320 giri al minuto', '3320 min^-1', '3320 min⁻¹', '3320 1/min'])
    expect(checkPart(p, a).state, a).toBe('giusta');
  for (const a of ['55,3 giri', '332 giri/min', '347 rad/s', '3320 V', '3320 giri/s']) expect(checkPart(p, a).state, a).toBe('sbagliata');
  // senza l'elenco resta com'era
  expect(checkPart({ ...p, alsoUnits: undefined }, '3320 min^-1').state).toBe('sbagliata');
  const omega: CalcPart = { id: 'w', label: 'ω', value: 347.2, unit: 'rad/s' };
  for (const a of ['347 rad/s', '347 1/s', '347 s^-1', '3320 giri/min']) expect(checkPart(omega, a).state, a).toBe('giusta');
  expect(checkPart(omega, '3320 rad/s').state).toBe('sbagliata');
});

test('giri al secondo o radianti dove si chiedono i giri in un minuto: il messaggio dice quale errore è', () => {
  const p: CalcPart = {
    id: 'g', label: 'Giri in un minuto', value: 3316, unit: '', alsoUnits: ['giri', 'giri/min', 'min^-1'],
    wrong: [{ value: 3316 / 60, message: 'giri al secondo' }, { value: 347.2, message: 'velocità angolare' }],
  };
  for (const a of ['55,3 giri/s', '55,3 giri al secondo', '55,3 Hz', '55,3']) expect(checkPart(p, a), a).toEqual({ state: 'sbagliata', message: 'giri al secondo' });
  expect(checkPart(p, '347 rad/s')).toEqual({ state: 'sbagliata', message: 'velocità angolare' });
  expect(checkPart(p, '3320 giri/s').message).toMatch(/Il numero va bene, l'unità «giri\/s» no/);
  expect(checkPart(p, '3320 V').message).toMatch(/numero puro/);
});

describe('interi: si accetta solo quel numero', () => {
  const n: CalcPart = { id: 'n', label: 'Numerosità', value: 1246, unit: '', integer: true, alsoUnits: ['studenti'], wrong: [{ value: 1245, message: 'Per difetto.' }] };
  test('né i decimali né l’arrotondamento a tre cifre', () => {
    for (const text of ['1246', '1.246', '1 246', 'n = 1246', '1246,0', '1246 studenti']) expect(state(n, text), text).toBe('giusta');
    for (const text of ['1245,85', '1250', '1245', '1247']) expect(state(n, text), text).toBe('sbagliata');
    expect(checkPart(n, '1245').message).toBe('Per difetto.');
    expect(expectedText(n)).toBe('1246');
  });
  test('zero e uno', () => {
    const no: CalcPart = { id: 'd', label: 'Decisione', value: 0, unit: '', integer: true, wrong: [{ value: 1, message: 'Opposta.' }] };
    const yes: CalcPart = { ...no, value: 1, wrong: [{ value: 0, message: 'Opposta.' }] };
    expect([state(no, '0'), state(no, '1'), state(yes, '1'), state(yes, '0'), state(yes, '0,99')]).toEqual(['giusta', 'sbagliata', 'giusta', 'sbagliata', 'sbagliata']);
    expect([checkPart(no, '1').message, checkPart(yes, '0').message]).toEqual(['Opposta.', 'Opposta.']);
    expect([expectedText(no), expectedText(yes)]).toEqual(['0', '1']);
  });
});

test('nomi ammessi che non sono unità di misura', () => {
  const gb: CalcPart = { id: 'm', label: 'Media in GB', value: 63.7, unit: '', alsoUnits: ['GB'] };
  for (const text of ['63,7', '63,7 GB', '63,7GB', '63.7 gb', '6,37·10^1 GB']) expect(state(gb, text), text).toBe('giusta');
  expect(state({ ...gb, alsoUnits: ['GB²'] }, '63,7 GB²')).toBe('giusta');
  expect(state({ ...gb, alsoUnits: ['GB²'] }, '63,7 GB^2')).toBe('giusta');
  expect(state(gb, '65,7 GB')).toBe('sbagliata');
  // il nome si toglie solo dopo un numero, e solo se è fra quelli ammessi
  expect(state(gb, 'GB')).toBe('da-riscrivere');
  expect(state(gb, '63,7 TB')).toBe('da-riscrivere');
});

test('interi: un errore tipico si riconosce solo sul suo numero', () => {
  const n: CalcPart = { id: 'n', label: 'Numerosità', value: 246, unit: '', integer: true, wrong: [{ value: 245, message: 'Per difetto.' }, { value: 247, message: 'Arrotondamento.' }] };
  expect(checkPart(n, '245').message).toBe('Per difetto.');
  expect(checkPart(n, '247').message).toBe('Arrotondamento.');
  expect(checkPart(n, '248').message).toMatch(/ricontrolla/);
});

test('`within`: due errori vicini si riconoscono ciascuno nel suo tratto', () => {
  const p: CalcPart = { id: 'e', label: 'Estremo', value: 37.038, unit: '', tol: 0.0002, wrong: [
    { value: 37.014, message: 'Normale.', within: 0.003 }, { value: 37.0215, message: 'Media a tre cifre.', within: 0.003 }] };
  expect(checkPart(p, '37,02').message).toBe('Media a tre cifre.');
  expect(checkPart(p, '37,014').message).toBe('Normale.');
});

test('lo stesso errore fra i riconosciuti e fra i dubbi si nomina una volta', () => {
  const p: CalcPart = { id: 'p', label: 'P(B)', value: 0.73, unit: '', tol: 0.003, wrong: [{ value: 0.7333, message: 'Media.' }], caution: [{ value: 0.7333, message: 'Forse media.' }] };
  expect(checkPart(p, '0,7333').message).toBe('Media.');
  expect(checkPart(p, '0,7318')).toEqual({ state: 'giusta', message: 'Accettato. Forse media.' });
});

test('grandezza con l’unità già detta nella domanda: né «numero puro» né esempi di un’altra materia', () => {
  const p: CalcPart = { id: 'm', label: 'Media', value: 36.82, unit: '', alsoUnits: ['°C', 'C', 'gradi'], stated: '°C', example: '36,8 °C' };
  for (const text of ['36,82', '36,82 °C', '36,82 C', '36,82 gradi']) expect(state(p, text), text).toBe('giusta');
  expect(checkPart(p, '36,82 kg').message).toBe('Qui l\'unità è «°C», non «kg».');
  for (const text of ['36,82 boh', 'boh']) {
    expect(checkPart(p, text).message).toContain('per esempio 36,8 °C');
    expect(checkPart(p, text).message).not.toContain('N/C');
  }
  expect(checkPart({ ...p, alsoUnits: undefined, stated: undefined }, '36,82 kg').message).toMatch(/numero puro/);
});

describe('avviso di quasi coincidenza: non accusa chi ha arrotondato il valore giusto', () => {
  const near = { value: 0.29895, message: 'Hai usato 10 gradi.', accepted: 'Controlla: hai usato 10 gradi.' };
  const p: CalcPart = { id: 'p', label: 'p', value: 0.29935, unit: '', caution: [near] };
  test('valore atteso arrotondato alle cifre scritte: nessun avviso', () => {
    for (const text of ['0,299', '0,2994', '29,9%', '2,99e-1', '0.299']) expect(checkPart(p, text), text).toEqual({ state: 'giusta', message: 'Giusto.' });
    // tre decimali bastano, anche se le cifre significative sono una
    expect(checkPart({ ...p, value: 0.0016, tol: 0.4, caution: [{ ...near, value: 0.0021 }] }, '0,002').message).toBe('Giusto.');
    expect(checkPart({ ...p, value: 0.0016, tol: 0.4, caution: [{ ...near, value: 0.0021 }] }, '0,2%').message).toBe('Giusto.');
  });
  test('negli altri casi l\'avviso resta, con le parole di chi è accettato', () => {
    expect(checkPart(p, '0,2990')).toEqual({ state: 'giusta', message: 'Accettato. Controlla: hai usato 10 gradi.' });
    // due cifre sono poche per dire che è il valore giusto arrotondato
    expect(checkPart({ ...p, value: 0.304, caution: [{ ...near, value: 0.301 }] }, '0,30').message).toMatch(/^Accettato/);
  });
  test('fuori tolleranza vale il messaggio dell\'errore', () => {
    expect(checkPart({ ...p, tol: 0.001 }, '0,2988')).toEqual({ state: 'sbagliata', message: 'Hai usato 10 gradi.' });
  });
  test('`always`: l\'errore è proprio l\'arrotondamento', () => {
    expect(checkPart({ ...p, value: 36.8167, caution: [{ value: 36.8, message: 'Media corta.', always: true }] }, '36,8').message).toBe('Accettato. Media corta.');
  });
});
