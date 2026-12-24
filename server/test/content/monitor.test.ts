import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { CHAPTERS, type CheckResult, type GradeReport } from '@so/shared';
import { compileMonitor, gradeMonitor, harnessToReport, runHarness, type MonitorExercise } from '../../src/monitor/grader.ts';
import { createMonitorModule, loadMonitorExercises } from '../../src/monitor/module.ts';
import { createExecutor } from '../../src/runner/executor.ts';
import { JAVA_BIN, detectSandbox } from '../../src/runner/sandbox.ts';
import { withWorkDir } from '../../src/runner/workdir.ts';

const ROOT = path.join(import.meta.dirname, '../../..');
const CONTENT = path.join(ROOT, 'content');
const ERRATA = fs.readFileSync(path.join(CONTENT, 'ERRATA.md'), 'utf8');
const NOTE_MONITOR = 'Sistemi Operativi/Esercizi/Esercizi - Monitor.md';
const NOTE_SIMULAZIONE = 'Sistemi Operativi/Esercizi/Simulazione Prova Finale.md';
const NOTE_ESAMI = 'Sistemi Operativi/Esercizi/Esami Passati.md';
const SEEDS = [11, 22, 33];
/** JVM in parallelo: poche, la macchina è condivisa. */
const PARALLEL = 2;

interface Row {
  className: string;
  note: string;
  exam?: string;
  /** Firme fissate dal piano (senza public/synchronized/throws). */
  signatures: string[];
  required: string[];
  /** Eventi che uno stress corretto può non emettere: non richiesti, ma presenti nello scheletro. */
  optional?: string[];
  /** Variante errata → il controllo fallito (nome e messaggio) da cui viene la bocciatura in una correzione completa. */
  broken: Record<string, RegExp>;
  /**
   * [inizio del punto sotto "Regole verificate", scenario, variante errata]: la variante viola solo quella regola e, senza
   * lo stress, la boccia proprio quello scenario. Ogni punto della traccia e ogni variante errata compaiono qui.
   */
  rules: [string, string, string][];
  /** Varianti che funzionano ma non evitano la posticipazione indefinita: pass con avviso, con ogni seed. */
  warns?: string[];
  /** Altre soluzioni corrette ma strutturalmente diverse: devono passare. */
  correct?: string[];
}

const TABLE: Record<string, Row> = {
  'm01-aeroporto': {
    className: 'Aeroporto', note: NOTE_MONITOR,
    signatures: ['Aeroporto(int piste, int posti)', 'void atterraggio(int id)', 'void fineAtterraggio()', 'void decollo(int id)', 'void fineDecollo()'],
    required: ['RICHIESTA_ATT', 'ATTERRA', 'FINE_ATT', 'RICHIESTA_DEC', 'DECOLLA', 'FINE_DEC'],
    broken: {
      'priorita-ai-decolli': /scenario: pista contesa/,
      'posti-ignorati': /posti a terra|posto a terra/,
    },
    correct: ['posto-liberato-a-fine-decollo'],
    rules: [
      ['Piste in uso', 'pista contesa: l\'atterraggio passa prima del decollo se c\'è posto a terra', 'atterraggio-senza-pista'],
      ['Piste in uso', 'pista contesa: l\'atterraggio passa prima del decollo se c\'è posto a terra', 'decollo-senza-pista'],
      ['Aerei a terra', 'terra piena: l\'atterraggio attende e il decollo procede', 'posti-ignorati'],
      ['Con la pista contesa', 'pista contesa: l\'atterraggio passa prima del decollo se c\'è posto a terra', 'priorita-ai-decolli'],
      ['Con la terra piena', 'terra piena: l\'atterraggio attende e il decollo procede', 'decollo-cede-sempre'],
      ['Quando una pista si libera', 'pista contesa: l\'atterraggio passa prima del decollo se c\'è posto a terra', 'senza-notify-in-fineDecollo'],
      ['Quando una pista si libera', 'pista liberata da un atterraggio: riparte chi attende', 'senza-notify-in-fineAtterraggio'],
      ['Quando una pista si libera', 'due piste liberate insieme: passano il decollo e l\'atterraggio', 'senza-notify-dopo-atterraggio'],
    ],
  },
  'm02-barbiere': {
    className: 'Negozio', note: NOTE_MONITOR,
    signatures: ['Negozio(int posti, int barbieri)', 'void entra(int id)', 'void attendiTaglio(int id)', 'int prossimoCliente(int barbiere)',
      'void fineTaglio(int barbiere, int id)', 'void paga(int id)', 'void finePagamento(int id)'],
    required: ['ARRIVA', 'SIEDE', 'TAGLIO', 'FINE_TAGLIO', 'PAGA', 'FINE_PAGA'],
    broken: {
      'divano-lifo': /scenario: ordine di arrivo/,
      'cassa-senza-attesa': /cassa/,
      'taglio-non-atteso': /taglio/,
    },
    correct: ['passaggio-diretto', 'posto-fino-a-fine-taglio'],
    rules: [
      ['Sul divano', 'ordine di arrivo: divano e taglio sono FIFO', 'divano-senza-limite'],
      ['Un barbiere chiama', 'il barbiere attende un cliente, il cliente attende la fine del taglio', 'barbiere-non-attende'],
      ['Un cliente paga', 'il barbiere attende un cliente, il cliente attende la fine del taglio', 'taglio-non-atteso'],
      ['Alla cassa', 'la cassa serve un cliente alla volta', 'cassa-senza-attesa'],
      ['Ci si siede', 'ordine di arrivo: divano e taglio sono FIFO', 'divano-lifo'],
      ['Ci si siede', 'ordine di arrivo: divano e taglio sono FIFO', 'in-piedi-lifo'],
      ['Chi attende riparte', 'il barbiere attende un cliente, il cliente attende la fine del taglio', 'senza-notify-in-entra'],
      ['Chi attende riparte', 'il barbiere attende un cliente, il cliente attende la fine del taglio', 'senza-notify-in-fineTaglio'],
      ['Chi attende riparte', 'la cassa serve un cliente alla volta', 'senza-notify-in-finePagamento'],
      ['Ci si siede', 'ordine di arrivo: divano e taglio sono FIFO', 'senza-coda-in-piedi'],
    ],
  },
  'm03-chiuse': {
    className: 'Chiusa', note: NOTE_MONITOR,
    signatures: ['Chiusa(int capacita, int[] livelloCanale, int livelloIniziale)', 'void entra(int canale, int id)', 'void esci(int canaleDestinazione, int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'],
    broken: {
      'versione-note': /deadlock|chiusa vuota/,
      'fifo-invertita': /scenario: ordine di arrivo|scavalca/,
      'livello-con-barche-dentro': /livello/,
    },
    rules: [
      ['Nella chiusa', 'chiusa piena: la terza barca attende', 'capacita-ignorata'],
      ['A ogni ingresso', 'chiusa vuota a un livello diverso da quello di chi attende', 'livello-non-cambiato'],
      ['A ogni ingresso', 'livello diverso: si attende anche se c\'è posto', 'uscita-senza-livello'],
      ['Con barche dentro', 'livello diverso: si attende anche se c\'è posto', 'livello-con-barche-dentro'],
      ['FIFO', 'ordine di arrivo nello stesso canale', 'fifo-invertita'],
      ['Con la chiusa vuota', 'chiusa vuota a un livello diverso da quello di chi attende', 'versione-note'],
      ['Quando si libera', 'chiusa piena: la terza barca attende', 'senza-notify-in-esci'],
      ['Quando si libera', 'due posti liberati insieme: entrano entrambe', 'senza-notify-dopo-ingresso'],
      ['FIFO', 'ordine di arrivo nello stesso canale', 'senza-coda'],
    ],
  },
  'm04-biblioteca': {
    className: 'Biblioteca', note: NOTE_MONITOR,
    signatures: ['Biblioteca(Map<String, Integer> copie, int tavoli, int stanze)', 'boolean prendiLibro(String libro, int id)',
      'void restituisciLibro(String libro, int id)', 'boolean prendiPostazione(int id)', 'void liberaPostazione(boolean stanza, int id)'],
    required: ['LIBRO', 'RESTITUISCE', 'LIBERA'], optional: ['NO_LIBRO', 'STANZA', 'TAVOLO'],
    broken: {
      'prima-i-tavoli': /stanza/,
      'copie-non-scalate': /copi/,
      'libera-il-tipo-sbagliato': /scenario: attesa di una postazione|tavoli|stanz/,
    },
    correct: ['coda-fifo', 'passaggio-diretto'],
    rules: [
      ['Per ogni libro', 'copie finite: si va via senza attendere', 'copie-non-scalate'],
      ['`prendiLibro` rest', 'copie finite: si va via senza attendere', 'rifiuta-con-una-copia'],
      ['`prendiLibro` rest', 'copie finite: si va via senza attendere', 'copia-non-restituita'],
      ['Stanze e tavoli', 'attesa di una postazione: si riceve quella che si libera', 'postazioni-non-attese'],
      ['Stanze e tavoli', 'attesa di una postazione: si riceve quella che si libera', 'libera-il-tipo-sbagliato'],
      ['Si riceve un tavolo', 'prima la stanza, poi il tavolo', 'prima-i-tavoli'],
      ['Quando una postazione', 'attesa di una postazione: si riceve quella che si libera', 'senza-notify'],
      ['Quando una postazione', 'due postazioni liberate insieme: le ricevono in due', 'coda-senza-notify-dopo-ingresso'],
    ],
  },
  'm05-pizzeria': {
    className: 'Pizzeria', note: NOTE_MONITOR,
    signatures: ['Pizzeria(int forni, int postazioni)', 'void ordina(int id)', 'void ritira(int id)', 'int stendi()', 'int condisci()',
      'void inforna(int id)', 'void sforna(int id)'],
    required: ['ORDINE', 'STESA', 'CONDITA', 'INFORNATA', 'SFORNATA', 'RITIRATA'],
    broken: {
      'postazione-fino-a-sfornata': /postazione/,
      'ritira-una-pizza-qualunque': /pizza/,
      'forno-non-atteso': /forn/,
    },
    rules: [
      ['Per ogni pizza', 'ogni fase attende la precedente', 'stendi-senza-ordine'],
      ['Per ogni pizza', 'ogni fase attende la precedente', 'condisci-non-attende'],
      ['Postazioni occupate', 'la postazione si libera quando la pizza va in forno', 'postazioni-ignorate'],
      ['Postazioni occupate', 'forni pieni: inforna attende', 'forno-non-atteso'],
      ['Due pizze', 'pizze diverse, postazioni e forni diversi', 'stessa-postazione'],
      ['Due pizze', 'pizze diverse, postazioni e forni diversi', 'stesso-forno'],
      ['La postazione', 'la postazione si libera quando la pizza va in forno', 'postazione-fino-a-sfornata'],
      ['Ogni cliente', 'ognuno ritira la propria pizza', 'ritira-una-pizza-qualunque'],
      ['Chi attende', 'ogni fase attende la precedente', 'senza-notify-in-ordina'],
      ['Chi attende', 'ogni fase attende la precedente', 'senza-notify-in-stendi'],
      ['Chi attende', 'la postazione si libera quando la pizza va in forno', 'senza-notify-in-inforna'],
      ['Chi attende', 'ogni fase attende la precedente', 'senza-notify-in-sforna'],
    ],
  },
  'm06-cinema': {
    className: 'Cinema', note: NOTE_MONITOR,
    signatures: ['Cinema(int postiPerZona, int maxCoda)', 'boolean entraInCoda(int zona, int id)', 'int compra(int zona, int quanti, int id)'],
    required: ['CODA', 'COMPRA'], optional: ['RIFIUTATO'],
    broken: {
      'versione-note': /scenario: turno/,
      'coda-oltre-il-massimo': /coda/,
      'posti-in-negativo': /biglietti|posti/,
    },
    rules: [
      ['Nella coda', 'coda piena: il cliente è rifiutato, le altre zone no', 'coda-oltre-il-massimo'],
      ['Un cliente', 'coda piena: il cliente è rifiutato, le altre zone no', 'rifiuta-prima-del-massimo'],
      ['Biglietti', 'posti esauriti: si compra solo ciò che resta', 'posti-in-negativo'],
      ['In ogni zona', 'turno: si compra in ordine di coda', 'versione-note'],
      ['Chi diventa', 'turno: si compra in ordine di coda', 'senza-notify'],
    ],
  },
  'm07-checkin': {
    className: 'CheckIn', note: NOTE_SIMULAZIONE,
    signatures: ['CheckIn(int n)', 'void richiediAssistito(boolean gruppo, boolean grande, int id)', 'void richiediSelfDrop(int id)',
      'void rilasciaAssistito()', 'void rilasciaSelfDrop()'],
    required: ['RICHIESTA', 'ASSISTITO', 'SELFDROP', 'RILASCIO_A', 'RILASCIO_S'],
    broken: {
      'fifo-senza-priorita': /scenario: .*gruppo/,
      'grandi-come-ordinari': /scenario: .*grande/,
      'postazioni-non-divise': /assistit|self-drop/,
    },
    correct: ['passaggio-diretto'],
    rules: [
      ['Postazioni', 'un gruppo passa prima di un ordinario', 'postazioni-non-divise'],
      ['Postazioni', 'self-drop pieno: si attende, e l\'assistito resta indipendente', 'self-drop-non-atteso'],
      ['Postazioni', 'n dispari: la postazione in più è self-drop', 'dispari-all-assistito'],
      ['Con l\'assistito', 'un gruppo passa prima di un ordinario', 'fifo-senza-priorita'],
      ['Con l\'assistito', 'un bagaglio grande passa prima di un ordinario', 'grandi-come-ordinari'],
      ['Con l\'assistito', 'un gruppo passa prima di un bagaglio grande', 'gruppi-come-grandi'],
      ['Chi attende il self-drop', 'self-drop pieno: si attende, e l\'assistito resta indipendente', 'assistito-attende-self-drop'],
      ['Chi attende il self-drop', 'assistito pieno: il self-drop resta indipendente', 'self-drop-attende-assistito'],
      ['Quando una postazione', 'un gruppo passa prima di un ordinario', 'senza-notify-in-rilasciaAssistito'],
      ['Quando una postazione', 'self-drop pieno: si attende, e l\'assistito resta indipendente', 'senza-notify-in-rilasciaSelfDrop'],
      ['Quando una postazione', 'due postazioni liberate insieme: passano entrambi', 'senza-notify-dopo-ingresso'],
      ['Con l\'assistito', 'un gruppo con bagaglio grande conta come gruppo', 'gruppo-con-bagaglio-come-grande'],
    ],
  },
  'm08-piscina': {
    className: 'Piscina', note: NOTE_ESAMI, exam: 'Prova finale 11/06/2026',
    signatures: ['Piscina(int M, int N, int C1, int C2)', 'int entra(int clienteId, boolean abbonato, boolean preferisceVeloce)',
      'void esci(int clienteId, int corsiaCodificata)'],
    required: ['RICHIESTA', 'ENTRA', 'ESCE'],
    broken: {
      'senza-priorita-abbonati': /scenario: .*abbonato/,
      'occasionale-cambia-tipo': /occasionale/,
      'capienza-scambiata': /corsia/,
    },
    correct: ['lock-condition'],
    warns: ['passaggio-diretto'],
    rules: [
      ['In ogni corsia', 'l\'abbonato in attesa passa prima dell\'occasionale', 'corsia-oltre-la-capienza'],
      ['In ogni corsia', 'capienza diversa per tipo di corsia', 'capienza-scambiata'],
      ['Un occasionale', 'all\'abbonato si offre l\'altro tipo di corsia, all\'occasionale no', 'occasionale-cambia-tipo'],
      ['Un abbonato entra', 'corsie libere: l\'abbonato riceve il tipo preferito', 'abbonato-ignora-preferenza'],
      ['Un abbonato in lista', 'l\'abbonato in attesa accetta il primo posto che si libera', 'abbonato-in-coda-solo-preferita'],
      ['FIFO', 'occasionali dello stesso tipo in ordine di arrivo', 'occasionali-lifo'],
      ['FIFO', 'abbonati in ordine di arrivo', 'abbonati-lifo'],
      ['Un posto liberato', 'l\'abbonato in attesa passa prima dell\'occasionale', 'senza-priorita-abbonati'],
      ['Un posto liberato', 'la precedenza degli abbonati vale anche per le corsie veloci', 'priorita-solo-standard'],
      ['Quando un posto', 'l\'abbonato in attesa passa prima dell\'occasionale', 'senza-notify-in-esci'],
      ['Quando un posto', 'due posti liberati insieme: entrano entrambi', 'senza-notify-dopo-ingresso'],
      ['Quando un posto', 'un posto standard e uno veloce liberati insieme: entrano entrambi', 'senza-notify-dopo-ingresso-veloce'],
      ['FIFO', 'occasionali dello stesso tipo in ordine di arrivo', 'occasionali-senza-coda'],
      ['FIFO', 'abbonati in ordine di arrivo', 'abbonati-senza-coda'],
    ],
  },
  'm09-ospedale': {
    className: 'Ospedale', note: NOTE_ESAMI, exam: 'Secondo appello 2026',
    signatures: ['Ospedale(int medici)', 'void visitaUrgente(int id)', 'void visitaProgrammata(int numero, int id)', 'void visitaNonUrgente(int id)', 'void fineVisita(int id)'],
    required: ['ARRIVA', 'VISITA', 'FINE'],
    broken: {
      'urgenti-come-non-urgenti': /scenario: .*urgente/,
      'programmati-in-ordine-di-arrivo': /numero/,
      'programmati-prima-degli-urgenti': /scenario: .*programmato/,
    },
    warns: ['passaggio-diretto'],
    correct: ['aging-sale-classe-ogni-10', 'aging-tempo-una-classe-ogni-2s'],
    rules: [
      ['Visite', 'un urgente passa prima di un non urgente', 'medici-ignorati'],
      ['FIFO', 'urgenti in ordine di arrivo', 'urgenti-lifo'],
      ['FIFO', 'non urgenti in ordine di arrivo', 'non-urgenti-lifo'],
      ['Tra i programmati', 'programmati in ordine di numero, non di arrivo', 'programmati-in-ordine-di-arrivo'],
      ['Precedenza', 'un urgente passa prima di un non urgente', 'urgenti-come-non-urgenti'],
      ['Precedenza', 'un programmato passa prima di un non urgente', 'programmati-dopo-i-non-urgenti'],
      ['Precedenza', 'un urgente passa prima di un programmato', 'programmati-prima-degli-urgenti'],
      ['Quando un medico', 'un urgente passa prima di un non urgente', 'senza-notify-in-fineVisita'],
      ['Quando un medico', 'due medici liberati insieme: visitano entrambi', 'senza-notify-dopo-ingresso'],
      ['FIFO', 'urgenti in ordine di arrivo', 'urgenti-senza-coda'],
      ['FIFO', 'non urgenti in ordine di arrivo', 'non-urgenti-senza-coda'],
    ],
  },
  'm10-ponte': {
    className: 'Ponte', note: NOTE_ESAMI, exam: 'Terzo appello 2026',
    signatures: ['Ponte(int P)', 'void entra(int senso, boolean speciale, int id)', 'void esci(int senso, int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'], optional: ['CAMBIO'],
    broken: {
      'speciali-senza-precedenza': /scenario: .*speciale/,
      'senza-limite-per-turno': /scenario: .*P ingressi/,
      'cambio-con-veicoli-sul-ponte': /senso/,
    },
    correct: ['cambio-prima-di-esce'],
    warns: ['cambio-pigro', 'passaggio-diretto'],
    rules: [
      ['Sul ponte', 'lo speciale in attesa passa prima del normale nello stesso senso', 'ponte-oltre-P'],
      ['Sul ponte', 'coda del senso attuale vuota: si cambia senso appena il ponte si svuota', 'sensi-opposti-insieme'],
      ['Il senso cambia', 'coda del senso attuale vuota: si cambia senso appena il ponte si svuota', 'cambio-con-veicoli-sul-ponte'],
      ['FIFO', 'normali in ordine di arrivo', 'normali-lifo'],
      ['FIFO', 'speciali in ordine di arrivo', 'speciali-lifo'],
      ['Uno speciale', 'lo speciale in attesa passa prima del normale nello stesso senso', 'speciali-senza-precedenza'],
      ['Dopo P', 'dopo P ingressi il turno passa all\'altro senso', 'senza-limite-per-turno'],
      ['Dopo P', 'lo speciale in attesa passa prima del normale nello stesso senso', 'quota-sempre'],
      ['Con la coda', 'coda del senso attuale vuota: si cambia senso appena il ponte si svuota', 'vigile-solo-dopo-P'],
      ['Con la coda', 'ponte vuoto: chi arriva dal senso opposto fa cambiare il senso ed entra', 'vigile-solo-all-uscita'],
      ['Quando un veicolo', 'un veicolo scende: sale il primo in coda', 'esci-sveglia-solo-a-ponte-vuoto'],
      ['Quando un veicolo', 'due posti liberati insieme: salgono entrambi', 'senza-notify-dopo-ingresso'],
      ['FIFO', 'normali in ordine di arrivo', 'normali-senza-coda'],
      ['FIFO', 'speciali in ordine di arrivo', 'speciali-senza-coda'],
    ],
  },
  'm11-autonoleggio': {
    className: 'Autonoleggio', note: NOTE_ESAMI, exam: 'Compito completo 26/06/2025',
    signatures: ['Autonoleggio(int sportelli, int mA, int mB)', 'char noleggia(int id, boolean premium, int passeggeri)', 'void lasciaSportello(int id)',
      'void riconsegna(int id, char categoria)'],
    required: ['RICHIESTA', 'NOLEGGIO', 'LASCIA', 'RICONSEGNA'],
    broken: {
      'senza-priorita-premium': /scenario: .*premium/,
      'premium-senza-classe-superiore': /scenario: .*superiore/,
      'sportello-tenuto-in-attesa': /deadlock|sportello/,
    },
    correct: ['aging-a-tempo'],
    warns: ['passaggio-diretto'],
    rules: [
      ['Sportelli in uso', 'sportello occupato: si attende anche se c\'è un veicolo', 'sportelli-ignorati'],
      ['Sportelli in uso', 'il premium in attesa passa prima dello standard', 'veicoli-ignorati'],
      ['Gruppi', '5 o 6 passeggeri: si attende un veicolo A', 'grandi-anche-in-B'],
      ['Gruppi', 'al premium si offre la classe superiore, allo standard no', 'standard-classe-superiore'],
      ['Gruppi', 'al premium si offre la classe superiore, allo standard no', 'premium-senza-classe-superiore'],
      ['Gruppi', 'il veicolo più adatto prima di quello superiore', 'premium-prima-A'],
      ['FIFO', 'standard in ordine di arrivo', 'standard-lifo'],
      ['Un premium', 'il premium in attesa passa prima dello standard', 'senza-priorita-premium'],
      ['Un premium', 'il premium passa prima anche sui veicoli A', 'premium-senza-priorita-su-A'],
      ['Chi attende', 'chi attende un veicolo non tiene lo sportello', 'sportello-tenuto-in-attesa'],
      ['Chi attende', 'chi attende un veicolo non tiene lo sportello', 'coda-unica'],
      ['Quando si libera', 'sportello occupato: si attende anche se c\'è un veicolo', 'senza-notify-in-lasciaSportello'],
      ['Quando si libera', 'il premium in attesa passa prima dello standard', 'senza-notify-in-riconsegna'],
      ['Quando si libera', 'due veicoli tornati insieme: noleggiano entrambi', 'senza-notify-dopo-noleggio'],
      ['FIFO', 'standard in ordine di arrivo', 'standard-senza-coda'],
    ],
  },
  'm12-autonoleggio-riconsegna': {
    className: 'AutonoleggioRiconsegna', note: NOTE_ESAMI, exam: 'Compito completo 10/07/2023',
    signatures: ['AutonoleggioRiconsegna(int sportelli, int mA, int mB)', 'char noleggia(int id, boolean premium, int passeggeri)', 'void lasciaSportello(int id)',
      'void riconsegna(int id, char categoria)'],
    required: ['RICHIESTA', 'NOLEGGIO', 'LASCIA', 'RICHIESTA_RICONSEGNA', 'RICONSEGNA'],
    broken: {
      'riconsegne-senza-precedenza': /scenario: .*riconsegna/,
      'sportello-tenuto-in-attesa': /deadlock|sportello/,
      'riconsegna-senza-sportello': /sportell/,
    },
    correct: ['aging-a-tempo'],
    warns: ['passaggio-diretto'],
    rules: [
      ['Sportelli in uso', 'sportello occupato: si attende anche se c\'è un veicolo', 'sportelli-ignorati'],
      ['Sportelli in uso', 'veicoli finiti: la riconsegna avviene anche con un noleggio in attesa', 'veicoli-ignorati'],
      ['Gruppi', '5 o 6 passeggeri: si attende un veicolo A', 'grandi-anche-in-B'],
      ['Gruppi', 'veicoli finiti: la riconsegna avviene anche con un noleggio in attesa', 'standard-classe-superiore'],
      ['Gruppi', 'al premium si offre la classe superiore, allo standard no', 'premium-senza-classe-superiore'],
      ['Gruppi', 'il veicolo più adatto prima di quello superiore', 'premium-prima-A'],
      ['FIFO', 'standard in ordine di arrivo', 'standard-lifo'],
      ['Un premium', 'il premium in attesa passa prima dello standard', 'senza-priorita-premium'],
      ['Un premium', 'il premium passa prima anche sui veicoli A', 'premium-senza-priorita-su-A'],
      ['Chi attende', 'veicoli finiti: la riconsegna avviene anche con un noleggio in attesa', 'sportello-tenuto-in-attesa'],
      ['Chi attende', 'chi attende un veicolo non tiene lo sportello', 'coda-unica'],
      ['Quando si libera', 'sportello occupato: si attende anche se c\'è un veicolo', 'senza-notify-in-lasciaSportello'],
      ['Quando si libera', 'veicoli finiti: la riconsegna avviene anche con un noleggio in attesa', 'senza-notify-in-riconsegna'],
      ['Quando si libera', 'due veicoli tornati insieme: noleggiano entrambi', 'senza-notify-dopo-noleggio'],
      ['Una riconsegna', 'allo sportello la riconsegna passa prima del noleggio', 'riconsegna-senza-sportello'],
      ['Una riconsegna', 'allo sportello la riconsegna passa prima del noleggio', 'riconsegne-senza-precedenza'],
      ['Quando si libera', 'allo sportello la riconsegna passa prima del noleggio', 'lascia-sveglia-solo-i-noleggi'],
      ['FIFO', 'standard in ordine di arrivo', 'standard-senza-coda'],
    ],
  },
  'm13-scambio': {
    className: 'Scambio', note: NOTE_ESAMI, exam: 'Compito completo 26/06/2023',
    signatures: ['Scambio()', 'void entra(int direzione, int binario, char categoria, int id)', 'void esci(int id)'],
    required: ['ARRIVA', 'ENTRA', 'ESCE'],
    broken: {
      'fifo-senza-priorita': /scenario: SUD prima di NORD/,
      'binario-prima-della-direzione': /scenario: .*direzione/,
      'senza-notify': /deadlock/,
    },
    warns: ['passaggio-diretto'],
    correct: ['aging-sale-classe-ogni-10', 'aging-tempo-una-classe-ogni-2s'],
    rules: [
      ['Sul tratto', 'SUD prima di NORD', 'tratto-condiviso'],
      ['FIFO', 'treni della stessa classe in ordine di arrivo', 'stessa-classe-lifo'],
      ['Le tre', 'SUD prima di NORD', 'fifo-senza-priorita'],
      ['Le tre', 'binario 1 prima del binario 2', 'binario-ignorato'],
      ['Le tre', 'categoria A prima della B', 'categoria-ignorata'],
      ['Le tre', 'la direzione conta più del binario e della categoria', 'binario-prima-della-direzione'],
      ['Le tre', 'il binario conta più della categoria', 'categoria-prima-del-binario'],
      ['Quando il tratto', 'SUD prima di NORD', 'senza-notify'],
      ['FIFO', 'treni della stessa classe in ordine di arrivo', 'senza-coda'],
    ],
  },
};
const IDS = Object.keys(TABLE);
/** Scenari comuni a m11 e m12. */
const SHARED = fs.readFileSync(path.join(CONTENT, 'monitor/_lib/HarnessAutonoleggio.java'), 'utf8');

const executor = createExecutor(await detectSandbox());
const mod = createMonitorModule(CONTENT, executor);
const exercises = new Map(loadMonitorExercises(path.join(CONTENT, 'monitor')).map(({ ex, dir }) => [ex.id, { ex, dir }]));
// Marcatore unico (F3): nessuna JVM dei test deve sopravvivere.
const marker = `so-content-monitor-${process.pid}`;
afterAll(() => {
  const left = spawnSync('pgrep', ['-f', marker], { encoding: 'utf8' }).stdout.trim();
  spawnSync('pkill', ['-KILL', '-f', marker]);
  expect(left, 'JVM rimaste in esecuzione').toBe('');
});

const get = (id: string): { ex: MonitorExercise; dir: string } => {
  const it = exercises.get(id);
  if (!it) throw new Error(`manca content/monitor/${id}`);
  return it;
};
const rd = (id: string, f: string): string => fs.readFileSync(path.join(get(id).dir, f), 'utf8');
const sourceOf = (id: string, variant: string): string => rd(id, path.join(variant, `${TABLE[id]!.className}.java`));
const skeletonOf = (id: string): string => sourceOf(id, '.');
const testOf = (id: string): string => rd(id, `${TABLE[id]!.className}Test.java`);
const subdirs = (id: string, d: string): string[] => {
  const p = path.join(get(id).dir, d);
  return fs.existsSync(p) ? fs.readdirSync(p).sort() : [];
};

/** Compila una volta e corregge con ogni seed (F25: stesso codice del correttore, esecuzioni in parallelo). */
async function gradeSeeds(id: string, source: string, seeds: number[], rounds?: number): Promise<GradeReport[]> {
  const { ex, dir } = get(id);
  const deps = { executor, javaBin: JAVA_BIN!, jvmProperties: { 'so.marker': marker }, rounds };
  return withWorkDir([], async (build) => {
    const c = await compileMonitor(build, ex, dir, source, deps);
    if (!c.ok) throw new Error(`${id}: non compila\n${c.output}`);
    const out: GradeReport[] = [];
    let next = 0;
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (next < seeds.length) {
        const i = next++;
        const { h, run } = await runHarness(build, ex, seeds[i]!, deps);
        out[i] = harnessToReport(ex, h, run);
      }
    }));
    return out;
  });
}
const failed = (r: GradeReport): CheckResult[] => r.checks.filter((c) => !c.passed);
const brokenOf = (row: Row): string[] => [...new Set([...Object.keys(row.broken), ...row.rules.map((x) => x[2])])].sort();
/** Lo scenario in cui è avvenuta la bocciatura: quello del controllo o, per un deadlock, quello citato nel messaggio. */
const scenarioOf = (c: CheckResult): string | undefined =>
  c.name.startsWith('scenario: ') ? c.name.slice('scenario: '.length) : /durante lo scenario "(.+?)"/.exec(c.message)?.[1];
const describeFailure = (r: GradeReport): string => failed(r).map((c) => `${c.name}: ${c.message}`).join('\n');
const eventTypes = (src: string): string[] => [...new Set([...src.matchAll(/Traccia\.evento\("([A-Z_]+)"/g)].map((m) => m[1]!))].sort();
/** Codice senza commenti, spazi normalizzati: per cercare le firme. */
const flat = (src: string): string => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ' ').replace(/\s+/g, ' ');

describe('catalogo', () => {
  test('13 monitor, 6 d\'esame', () => {
    expect(mod.list().map((e) => e.id)).toEqual(IDS);
    expect(mod.list()).toHaveLength(13);
    expect(mod.list().filter((e) => e.exam)).toHaveLength(6);
  });
  test('ERRATA.md: ogni voce m* ha un esercizio e il formato richiesto', () => {
    const sections = ERRATA.split(/^## /m).slice(1).filter((s) => /^m\d\d/.test(s));
    expect(sections.length).toBeGreaterThan(0);
    for (const s of sections) {
      const h = /^(m\d\d-[a-z0-9-]+) — (.+?) § (.+)$/m.exec(s);
      expect(h, s.slice(0, 60)).not.toBeNull();
      expect(IDS).toContain(h![1]);
      for (const f of ['- **Nelle note:**', '- **Corretto in content/:**', '- **Motivo:**']) expect(s, h![1]).toContain(f);
    }
  });
});

describe.each(IDS)('%s: contenuto', (id) => {
  const row = TABLE[id]!;
  test('exercise.json: parametri del piano, fonte ed errata', () => {
    const { ex } = get(id);
    expect(ex.className).toBe(row.className);
    expect(ex.testClass).toBe(`${row.className}Test`);
    expect(ex.chapter).toBe(11);
    expect(CHAPTERS[10]!.title).toMatch(/Concorrente/);
    expect(ex.exam).toBe(row.exam);
    expect(ex.requiredEvents).toEqual(row.required);
    expect(ex.source.note).toBe(row.note);
    expect(ex.source.section.length).toBeGreaterThan(5);
    expect(ex.originalTrace.length).toBeGreaterThan(100);
    expect(ex.notes.length).toBeGreaterThanOrEqual(3);
    expect(ex.notes.join(' ')).toMatch(/while/);
    expect(ex.notes.join(' ')).toMatch(/notifyAll/);
    expect(ex.notes.join(' ')).toMatch(/starvation|posticipazione/i);
    expect(ERRATA.split(/^## /m).filter((s) => s.startsWith(`${id} —`)).length, `voci in ERRATA.md per ${id}`).toBe(ex.errata.length);
  });
  test('scheletro: firme fissate, TODO, chiamate Traccia.evento già al loro posto', () => {
    const code = flat(skeletonOf(id));
    for (const s of row.signatures) expect(code, s).toContain(`public ${/^[A-Z]\w*\(/.test(s) ? '' : 'synchronized '}${s}`);
    expect(skeletonOf(id)).toContain('// TODO');
    expect(eventTypes(skeletonOf(id))).toEqual([...row.required, ...(row.optional ?? [])].sort());
    // una chiamata per riga, da sola (il test F23 toglie righe intere) e con l'avviso
    for (const l of skeletonOf(id).split('\n').filter((x) => x.includes('Traccia.evento('))) {
      expect(l).toMatch(/^\s+Traccia\.evento\(.*\); \/\/ non rimuovere: serve alla correzione$/);
    }
  });
  test('traccia: firme, eventi e regole verificate', () => {
    const t = rd(id, 'trace.md');
    for (const s of row.signatures) expect(t.replace(/ throws InterruptedException/g, ''), s).toContain(s);
    for (const e of [...row.required, ...(row.optional ?? [])]) expect(t, e).toContain(`\`${e}`);
    for (const h of ['## Firme', '## Regole', '## Eventi', '## Come viene corretto']) expect(t).toContain(h);
    if (row.exam) expect(t).toContain(row.exam);
  });
  test('classe di test: un solo tipo top-level, niente sleep, monitor mai in campi statici', () => {
    const t = testOf(id);
    // lib precede work nel classpath: un secondo tipo top-level oscurerebbe la classe omonima dello studente
    const top = [...t.matchAll(/^(?:(?:public|final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\s+(\w+)/gm)].map((m) => m[1]);
    expect(top).toEqual([`${row.className}Test`]);
    expect(t).toMatch(new RegExp(`class ${row.className}Test extends Harness`));
    expect(t).not.toMatch(/\bsleep\s*\(/);
    expect(t).not.toMatch(/static\s*\{/);
    expect(t).not.toMatch(new RegExp(`static[^(\\n]*=\\s*new ${row.className}\\(`));
  });
  test('varianti presenti: ≥ 2 errate, quelle corrette in più', () => {
    expect(subdirs(id, 'broken')).toEqual(brokenOf(row));
    expect(subdirs(id, 'broken').length).toBeGreaterThanOrEqual(2);
    expect(subdirs(id, 'corrette')).toEqual([...(row.correct ?? [])].sort());
    expect(subdirs(id, 'avvisi')).toEqual([...(row.warns ?? [])].sort());
  });
  test('regole verificate: ognuna ha uno scenario e una variante che viola solo quella', () => {
    const section = /## Regole verificate\n([\s\S]*?)\n## /.exec(rd(id, 'trace.md'))![1]!;
    const bullets = [...section.matchAll(/^- (.+)$/gm)].map((m) => m[1]!).filter((b) => !/^\*?Non verificat/.test(b));
    expect(bullets.length).toBeGreaterThan(0);
    for (const b of bullets) expect(row.rules.some(([rule]) => b.startsWith(rule)), `senza scenario: ${b}`).toBe(true);
    for (const [rule, scenario] of row.rules) {
      expect(bullets.some((b) => b.startsWith(rule)), `non è nella traccia: ${rule}`).toBe(true);
      expect(testOf(id) + SHARED, scenario).toContain(`"${scenario}"`);
    }
    expect([...new Set(row.rules.map((x) => x[2]))].sort(), 'varianti errate senza regola').toEqual(subdirs(id, 'broken'));
  });
});

describe.runIf(JAVA_BIN !== null).each(IDS)('%s', { timeout: 300_000 }, (id) => {
  const row = TABLE[id]!;
  test.each(['solution', 'alt', ...(row.correct ?? []).map((v) => `corrette/${v}`)])('%s: pass su 3 seed', async (v) => {
    for (const r of await gradeSeeds(id, sourceOf(id, v), SEEDS)) {
      expect(describeFailure(r)).toBe('');
      expect(r.outcome).toBe('pass');
      expect(r.warnings).toEqual([]);
    }
  });
  test.runIf(id === 'm08-piscina')('corrette/lock-condition: la nota dice che cosa non si può controllare con Lock', async () => {
    const { ex, dir } = get(id);
    const grade = (v: string): Promise<GradeReport> => gradeMonitor(ex, dir, sourceOf(id, v), { executor, seed: 11, jvmProperties: { 'so.marker': marker } });
    expect((await grade('corrette/lock-condition')).notices).toEqual([expect.stringMatching(/^Con Lock e Condition/)]);
    expect((await grade('solution')).notices).toEqual([]);
  });
  test('scheletro compila e fallisce', async () => {
    const r = await mod.grade(id, skeletonOf(id));
    expect(r.compileOutput).toBeUndefined();
    expect(r.outcome).toBe('fail');
    expect(describeFailure(r)).not.toContain('rimossa dallo scheletro');
  });
  test.each(brokenOf(row))('broken/%s: fallisce, e senza lo stress la boccia lo scenario della sua regola', async (b) => {
    const src = sourceOf(id, `broken/${b}`);
    const [full] = await gradeSeeds(id, src, [11]);
    expect(full!.outcome, describeFailure(full!)).toBe('fail');
    // solo la prima riga: gli eventi e il dump in coda conterrebbero parole qualsiasi
    const c = failed(full!)[0]!;
    if (row.broken[b]) expect(`${c.name}: ${c.message.split('\n')[0]}`).toMatch(row.broken[b]);
    const [only] = await gradeSeeds(id, src, [11], 0);
    expect(only!.outcome, describeFailure(only!)).toBe('fail');
    const expected = row.rules.filter((x) => x[2] === b).map((x) => x[1]);
    expect(expected, describeFailure(only!)).toContain(scenarioOf(failed(only!)[0]!));
  });
  test.each(row.warns ?? [])('avvisi/%s: pass con l\'avviso sulla posticipazione indefinita', async (v) => {
    for (const r of await gradeSeeds(id, sourceOf(id, `avvisi/${v}`), SEEDS)) {
      expect(describeFailure(r)).toBe('');
      expect(r.outcome).toBe('pass');
      expect(r.warnings).toHaveLength(1);
      expect(r.warnings[0]).toMatch(/funziona, ma non evita la posticipazione indefinita/);
    }
  });
  test('soluzione senza le chiamate Traccia.evento del primo tipo richiesto → fail con messaggio dedicato (F23)', async () => {
    const type = row.required[0]!;
    const call = `Traccia.evento("${type}"`;
    const src = sourceOf(id, 'solution');
    expect(src).toContain(call);
    const cut = src.split('\n').filter((l) => !l.includes(call)).join('\n');
    const [r] = await gradeSeeds(id, cut, [11]);
    expect(r!.outcome).toBe('fail');
    expect(failed(r!)[0]!.message).toContain(`chiamata a Traccia.evento("${type}") rimossa dallo scheletro`);
  });
});

test.runIf(process.env.SO_SLOW && JAVA_BIN !== null)('100 esecuzioni senza falsi negativi', () => {
  const r = spawnSync('node', ['scripts/verify-monitors.ts', '--runs', '100'], { cwd: ROOT, encoding: 'utf8' });
  console.log(r.stdout);
  expect(r.status, r.stdout + r.stderr).toBe(0);
}, 3_600_000);
