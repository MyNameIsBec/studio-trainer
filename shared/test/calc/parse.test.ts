import { describe, expect, test } from 'vitest';
import { parseQuantity, readUnit } from '../../src/index.ts';

const ok = (text: string) => {
  const q = parseQuantity(text);
  if ('error' in q) throw new Error(`${text}: ${q.error}`);
  const { decimals: _, ...rest } = q;
  return rest;
};

test('posto dell\'ultima cifra scritta', () => {
  const place = (text: string) => (parseQuantity(text) as { decimals?: number }).decimals;
  for (const [text, d] of [['0,300', 3], ['12', 0], ['29,9%', 1], ['1,42·10^3', -1], ['2.99e-1', 3], ['1.200,50', 2], ['1.200.000', 0], ['36,82 °C', 2], ['1/3', undefined], ['10^3', undefined]] as const)
    expect(place(text), text).toBe(d);
});

describe('numeri', () => {
  test.each([
    ['6,64·10^6', 6.64e6], ['6.64·10^6', 6.64e6], ['6,64×10^6', 6.64e6], ['6,64 x 10^6', 6.64e6], ['6,64*10^6', 6.64e6],
    ['6,64*10**6', 6.64e6], ['6.64e6', 6.64e6], ['6,64E+6', 6.64e6], ['6,64 · 10⁶', 6.64e6], ['6,64 10^6', 6.64e6],
    ['5,58·10⁻¹¹', 5.58e-11], ['5,58·10^-11', 5.58e-11], ['5,58·10^(-11)', 5.58e-11], ['5,58·10^{−11}', 5.58e-11],
    ['5,58·10-11', 5.58e-11], ['10^6', 1e6], ['-10^-3', -1e-3], ['−3,5', -3.5], ['+3,5', 3.5], ['- 3,5', -3.5],
    [',5', 0.5], ['.5', 0.5], ['0', 0], ['12', 12], ['12.', 12],
    ['1.200.000', 1.2e6], ['1 200 000', 1.2e6], ['1.200,5', 1200.5], ['1,200.5', 1200.5],
    ['3/8', 0.375], ['6,64X10^6', 6.64e6], ['6,64.10^6', 6.64e6], ['3.10^8', 3e8], ['6.64.10⁶', 6.64e6], ['E = 3,6·10^6', 3.6e6], ['≈ 3,6', 3.6],
  ])('%s', (text, value) => {
    expect(ok(text).value).toBeCloseTo(value, 12 - Math.min(12, Math.ceil(Math.log10(Math.abs(value) + 1))));
    expect(ok(text).value / (value || 1)).toBeCloseTo(value === 0 ? 0 : 1, 9);
    expect(ok(text).unit).toBe('');
  });

  test('«1.200» è 1,2, ma si ricorda che può essere milleduecento', () => {
    expect(ok('1.200 V')).toEqual({ value: 1.2, thousands: 1200, unit: 'V' });
    expect(ok('1,200 V')).toEqual({ value: 1.2, unit: 'V' });
    expect(ok('0.200 V')).toEqual({ value: 0.2, unit: 'V' });
  });

  test('con una potenza di dieci il punto delle migliaia vale lo stesso', () => {
    for (const text of ['6.640.10^3 N/C', '6.640·10^3 N/C', '6.640e3 N/C'])
      expect(ok(text), text).toEqual({ value: 6640, thousands: 6.64e6, unit: 'N/C' });
    expect(ok('-6.640e3 N/C')).toEqual({ value: -6640, thousands: -6.64e6, unit: 'N/C' });
  });

  test('con una potenza di dieci le forme con una lettura sola restano com\'erano', () => {
    expect(ok('6,64.10^6')).toEqual({ value: 6.64e6, unit: '' });
    expect(ok('1.200,5.10^3')).toEqual({ value: 1200500, unit: '' });
    expect(ok('1.200.000.10^3')).toEqual({ value: 1.2e9, unit: '' });
    expect(ok('12.10^-3')).toEqual({ value: 0.012, unit: '' });
  });

  test('circa, e numero fra parentesi', () => {
    expect(ok('~6,64·10^6 N/C')).toEqual({ value: 6.64e6, unit: 'N/C' });
    expect(ok('(-46,7) N')).toEqual({ value: -46.7, unit: 'N' });
  });

  test.each(['', '  ', 'boh', '1,2,3', '1.20.3', '6,64·106 N', '--3', '3/0', 'e6', '1e999', '10^999 N', 'NaN', 'Infinity', '^2'])('«%s» non è un numero', (text) => {
    expect(parseQuantity(text)).toHaveProperty('error');
  });
});

describe('unità', () => {
  test('restano come scritte', () => {
    expect(ok('6,64 MN/C')).toEqual({ value: 6.64, unit: 'MN/C' });
    expect(ok('6.64e6 N/C')).toEqual({ value: 6.64e6, unit: 'N/C' });
    expect(ok('6,64·10^6N/C')).toEqual({ value: 6.64e6, unit: 'N/C' });
    expect(ok('6,64·10^6·N/C')).toEqual({ value: 6.64e6, unit: 'N/C' });
    expect(ok('6,64.10^6 N/C')).toEqual({ value: 6.64e6, unit: 'N/C' });
    expect(ok('5 eV')).toEqual({ value: 5, unit: 'eV' });
    expect(ok('5eV')).toEqual({ value: 5, unit: 'eV' });
    expect(ok('35%')).toEqual({ value: 35, unit: '%' });
  });

  test('un\'unità sconosciuta si dice qual è', () => {
    expect(parseQuantity('5 pippo')).toEqual({ error: expect.stringContaining('«pippo»') });
  });

  /** Stessa grandezza: stesse dimensioni e, per il numero dato, stesso valore. */
  const same = (a: string, b: string, ratio = 1) => {
    const [x] = readUnit(a);
    const y = readUnit(b).find((u) => x && u.dim.every((d, i) => d === x.dim[i]));
    expect(x, a).toBeDefined();
    expect(y, `${a} e ${b}`).toBeDefined();
    expect(x!.factor / y!.factor).toBeCloseTo(ratio, 9);
  };

  test.each([
    ['N/C', 'V/m'], ['T', 'Wb/m²'], ['N·m²/C', 'V·m'], ['Nm²/C', 'V m'], ['N m^2/C', 'Vm'], ['N*m2/C', 'Vm'], ['N.m²/C', 'Vm'],
    ['N·m²·C⁻¹', 'V·m'], ['N·m^(2)·C^{-1}', 'Vm'], ['J', 'N·m'], ['J', 'C·V'], ['J', 'W·s'], ['F', 'C/V'], ['H', 'Wb/A'], ['H', 'V·s/A'],
    ['Ω', 'V/A'], ['Ω', 'ohm'], ['\u2126', 'Ω'], ['Ω·m', 'ohm m'], ['T·m/A', 'H/m'], ['Tm/A', 'N/A²'], ['s', 'Ω·F'], ['Hz', '1/s'], ['rad/s', 's^-1'],
    ['m/s²', 'm/s/s'], ['m/s^2', 'N/kg'], ['m s^-2', 'm/s²'], ['W', 'J/s'], ['W', 'V·A'], ['µC/m²', 'μC/m^2'], ['µC', 'uC'],
    ['F/m', 'C²/N·m²'], ['F/m', 'C²/(N·m²)'], ['Kg', 'kg'], ['KeV', 'keV'], ['volt', 'V'], ['1/°C', 'K^-1'],
    ['Volt', 'V'], ['Newton/Coulomb', 'N/C'], ['Joule', 'J'], ['sec', 's'], ['m/sec^2', 'm/s²'], ['msec', 'ms'],
  ])('%s = %s', (a, b) => same(a, b));

  test.each([
    ['MN/C', 'N/C', 1e6], ['kV/m', 'N/C', 1e3], ['µJ', 'J', 1e-6], ['nJ', 'µJ', 1e-3], ['keV', 'J', 1.6e-16], ['cm²', 'm²', 1e-4],
    ['mT', 'T', 1e-3], ['G', 'T', 1e-4], ['g/cm', 'kg/m', 0.1], ['pF', 'F', 1e-12], ['ms', 's', 1e-3], ['min', 's', 60], ['mm', 'm', 1e-3],
    ['km/h', 'm/s', 1 / 3.6], ['%', '', 0.01],
  ])('1 %s = … %s', (a, b, ratio) => same(a, b, ratio));

  test('i gradi Celsius da soli sono una temperatura', () => {
    expect(readUnit('°C')[0]).toMatchObject({ factor: 1, offset: 273.15 });
  });

  test.each(['N//C', 'N/', '(N', 'N)', '()', 'foo', 'N-m', '/', 'constructor', 'n/c'])('«%s» non è un\'unità', (text) => {
    expect(readUnit(text)).toEqual([]);
  });
});

test('«347 1/s»: l\'uno fa parte dell\'unità', () => {
  for (const text of ['347 1/s', '347 1 / s', '347·1/s']) {
    const q = ok(text);
    expect(q.value, text).toBe(347);
    expect(readUnit(q.unit)[0], text).toMatchObject({ factor: 1, dim: [0, 0, -1, 0, 0] });
  }
  expect(ok('3,32·10^3 1/min').value).toBe(3320);
  for (const text of ['3 1/2', '3 1/2 m', '347 12/s', '347 1 s']) expect(parseQuantity(text), text).toHaveProperty('error');
});

test('giri: un giro è 2π radianti', () => {
  const omega = 2 * Math.PI / 60;
  for (const unit of ['giri/min', 'giro/min', 'rpm', 'giri al minuto', 'giri/minuto']) {
    const [u, other] = readUnit(unit);
    expect(other, unit).toBeUndefined();
    expect(u!.factor, unit).toBeCloseTo(omega, 12);
    expect(u!.dim, unit).toEqual([0, 0, -1, 0, 0]);
  }
});
