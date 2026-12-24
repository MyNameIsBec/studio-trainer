import type { GradeReport } from '@so/shared';
import type { SandboxCaps } from '../runner/sandbox.ts';

export const NO_BWRAP_WARNING =
  'Il tuo codice gira senza protezione, perché bubblewrap (bwrap) manca o non funziona: può modificare i tuoi file. Installa bubblewrap e riavvia l’app.';

/** In ogni report di codice: senza bwrap niente impedisce di scrivere nella home vera. */
export const withSandboxWarning = (report: GradeReport, caps: SandboxCaps): GradeReport =>
  (caps.bwrap ? report : { ...report, warnings: [NO_BWRAP_WARNING, ...report.warnings] });
