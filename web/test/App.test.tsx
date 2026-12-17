import { render, screen } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { App } from '../src/App.tsx';

test('nav con le sezioni', () => {
  render(<App />);
  for (const l of ['Teoria', 'Script', 'C / Thread', 'Monitor', 'Simulazione', 'Numerici', 'Dashboard'])
    expect(screen.getByRole('link', { name: l })).toBeTruthy();
});
