import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Harness dei monitor: stress con thread e pause casuali, scenari deterministici, rilevamento di deadlock,
 * verifica degli invarianti sugli eventi di {@link Traccia}. Ogni esercizio ha una sottoclasse {@code <Classe>Test}
 * il cui {@code main} chiama {@link #esegui}.
 *
 * <p>Protocollo con il correttore: {@code java -Dso.risultato=<file> [-Dso.eventi=A,B] <Test> <seed> [round]}, con la
 * chiave di firma come prima riga dello stdin. Il risultato va in {@code <file>} (mai su stdout) firmato con
 * HMAC-SHA256: il codice dello studente gira nella stessa JVM ma non vede la chiave (vedi {@link #esegui}).
 *
 * <p>Convenzione per le violazioni: se un messaggio di {@link #verificaInvarianti} inizia con {@code #<seq>} (usa
 * {@link #violazione}), gli eventi del report terminano con l'evento {@code <seq>}; altrimenti sono gli ultimi della traccia.
 */
public abstract class Harness {
    private static final int MAX_OUTPUT = 65536;
    private static final int MARGINE_OUTPUT = 4;
    private static final long INATTIVITA_MS = 2000;
    private static final long SCADENZA_TOTALE_MS = 15000;
    private static final long ATTESA_TERMINE_MS = 10000;
    private static final long STABILE_MS = 200;
    /** Quanto può durare il risveglio di chi attende a tempo, senza che l'attesa ricominci da capo. */
    private static final long RISVEGLIO_MS = 50;
    private static final int EVENTI_MOSTRATI = 40;
    private static final int FRAME_DUMP = 6;
    private static final int FRAME_ECCEZIONE = 20;
    private static final int VIOLAZIONI_MOSTRATE = 5;
    private static final long ATTESA_EVENTO_MS = 3000;
    /** Attesa stabile richiesta a chi ha appena registrato l'arrivo: dopo quell'evento si ferma solo dentro il monitor. */
    private static final long STABILE_ARRIVO_MS = 20;
    /** Sorpassi dopo i quali {@link #rinvioIndefinito} avvisa. */
    private static final int SORPASSI = 30;
    /** Attesa di chi è sorpassato, al secondo tentativo: basta a un aging a tempo con soglia fino a 3 s. */
    private static final long ATTESA_AGING_MS = 3200;
    /** Da questo id in su: clienti di contorno di {@link #rinvioIndefinito}, che non contano come sorpassi. */
    protected static final int CONTORNO = 90;
    private static final Pattern SEQ_VIOLAZIONE = Pattern.compile("^#(\\d+)\\b");

    /** Prima eccezione non gestita in un thread qualsiasi (attori o thread creati dal monitor). */
    private static final AtomicReference<String> ERRORE = new AtomicReference<>();
    /** Istante oltre il quale il harness smette di attendere e scrive comunque un risultato. */
    private static volatile long scadenza = Long.MAX_VALUE;

    protected abstract String nome();

    /** Crea il monitor e avvia i thread con {@code attori.avvia(...)}; il harness poi attende che terminino. */
    protected abstract void stress(Random rnd, Attori attori) throws Exception;

    /** Violazioni (vuota se nessuna), calcolate solo dagli eventi; usa {@link #violazione} per indicare l'evento. */
    protected abstract List<String> verificaInvarianti(List<Traccia.Evento> eventi);

    protected List<Scenario> scenari() {
        return List.of();
    }

    /** Messaggio di violazione legato all'evento {@code e}: {@code "#seq messaggio"}. */
    protected static String violazione(Traccia.Evento e, String messaggio) {
        return "#" + e.seq() + " " + messaggio;
    }

    public interface Scenario {
        String nome();

        void esegui(Attori a) throws Exception;
    }

    /** Corpo di uno scenario, per {@link #scenario}. */
    @FunctionalInterface
    public interface Corpo {
        void esegui(Attori a) throws Exception;
    }

    /** Ciò che fa un attore: può restare in {@code wait()} o su un latch, quindi può essere interrotto. */
    @FunctionalInterface
    public interface Azione {
        void esegui() throws Exception;
    }

    protected static Scenario scenario(String nome, Corpo corpo) {
        return new Scenario() {
            @Override
            public String nome() {
                return nome;
            }

            @Override
            public void esegui(Attori a) throws Exception {
                corpo.esegui(a);
            }
        };
    }

    /** Id degli eventi dei tipi indicati, nell'ordine della traccia. */
    protected static List<Integer> ordine(String... tipi) {
        List<Integer> ids = new ArrayList<>();
        for (Traccia.Evento e : Traccia.eventi()) if (List.of(tipi).contains(e.tipo())) ids.add(e.id());
        return ids;
    }

    /** Primo evento {@code tipo} dell'attore {@code id}, o null. */
    protected static Traccia.Evento primo(String tipo, int id) {
        for (Traccia.Evento e : Traccia.eventi()) if (e.id() == id && e.tipo().equals(tipo)) return e;
        return null;
    }

    /**
     * Ingresso di {@code id} rispetto a chi, nella stessa coda, è arrivato prima e attende ancora: toglie {@code id} da
     * {@code coda} (id in ordine d'arrivo) e rende il messaggio di scavalcamento, o null. {@code liberi} sono i posti
     * liberi subito prima dell'ingresso: se bastano anche per tutti quelli arrivati prima nessuno è stato privato del
     * suo turno. Succede nei monitor corretti in cui chi esce assegna il posto al primo in coda, che registra
     * l'ingresso solo al risveglio: due assegnati quasi insieme possono risvegliarsi in ordine inverso.
     */
    protected static String scavalcamento(List<Integer> coda, int id, int liberi) {
        int prima = coda.indexOf(id);
        if (prima < 0) return null;
        String msg = prima > 0 && liberi < prima + 1 ? id + " scavalca " + coda.get(0) + ", arrivato prima e ancora in attesa" : null;
        coda.remove(prima);
        return msg;
    }

    /** Il giro completo di un cliente di {@link #rinvioIndefinito}: prende la risorsa, attende {@code via}, la lascia. */
    @FunctionalInterface
    public interface Giro {
        void esegui(int id, boolean prioritario, CountDownLatch via) throws Exception;
    }

    /** Crea un monitor nuovo con un solo posto conteso (il resto lo occupano clienti con id da {@link #CONTORNO}). */
    @FunctionalInterface
    public interface Preparazione {
        Giro prepara(Attori a) throws Exception;
    }

    /**
     * Scenario che non boccia chi non evita la posticipazione indefinita, ma avvisa. Il posto è occupato; attende il
     * cliente 1, non prioritario, e i clienti prioritari arrivano senza sosta: ce n'è sempre uno in attesa quando il
     * posto si libera. Se dopo 30 sorpassi l'1 attende ancora si riprova, lasciandolo prima attendere 3,2 s (l'aging può
     * essere a tempo); se non passa nemmeno così lo scenario è superato con {@code avviso}.
     */
    protected static Scenario rinvioIndefinito(String nome, String arrivo, String ingresso, String avviso, Preparazione p) {
        return scenario(nome, a -> {
            if (passaPrimaDi(a, p.prepara(a), arrivo, ingresso, 0)) return;
            Traccia.reset();
            if (!passaPrimaDi(a, p.prepara(a), arrivo, ingresso, ATTESA_AGING_MS)) a.avviso(avviso);
        });
    }

    /** Testo per {@link #rinvioIndefinito}; {@code caso} dice chi passa sempre davanti a chi. */
    protected static String avvisoRinvio(String caso, boolean chiestoDallaTraccia) {
        return "Il monitor funziona, ma non evita la posticipazione indefinita. " + caso + ": chi attendeva è stato superato " + SORPASSI + " volte ed era ancora fermo. "
            + (chiestoDallaTraccia ? "La traccia d'esame chiede una soluzione che la eviti: consegnata così perderesti punti. " : "Nella nostra lettura della traccia va evitata: consegnata così rischi di perdere punti. ")
            + "Rimedi: una quota (dopo alcuni sorpassi passa chi attende) o l'aging (chi attende da molto sale di priorità).";
    }

    private static boolean passaPrimaDi(Attori a, Giro giro, String arrivo, String ingresso, long attesaMs) {
        CountDownLatch[] via = new CountDownLatch[SORPASSI + 3];
        for (int i = 0; i < via.length; i++) via[i] = new CountDownLatch(1);
        a.attore("Cliente0", () -> giro.esegui(0, false, via[0]));
        a.attendiEvento(ingresso, 0, "il cliente 0 resta in attesa con il posto libero");
        a.arriva(1, arrivo, () -> giro.esegui(1, false, via[1]));
        a.arriva(2, arrivo, () -> giro.esegui(2, true, via[2]));
        if (attesaMs > 0) Attori.dormi(attesaMs);
        boolean passato = false;
        int dentro = 0;
        for (int k = 1; k <= SORPASSI && !passato; k++) {
            int id = k + 2;
            a.arriva(id, arrivo, () -> giro.esegui(id, true, via[id]));
            via[dentro].countDown();
            dentro = a.attendiIngresso(ingresso, k, "il posto si è liberato e ci sono clienti in attesa, ma non passa nessuno (ingressi: " + ordine(ingresso) + ")");
            passato = dentro == 1;
        }
        for (CountDownLatch v : via) v.countDown();
        a.attendiTerminati(ATTESA_TERMINE_MS);
        return passato;
    }

    /** Uno scenario o una verifica falliti (non è un errore del monitor: è un controllo non superato). */
    private static final class FallimentoScenario extends RuntimeException {
        FallimentoScenario(String messaggio) {
            super(messaggio, null, false, false);
        }
    }

    /** Thread vivi senza progresso (deadlock) o non terminati entro il tempo (livelock). */
    private static final class Stallo extends RuntimeException {
        final boolean deadlock;
        final String dump;

        Stallo(boolean deadlock, String messaggio, String dump) {
            super(messaggio, null, false, false);
            this.deadlock = deadlock;
            this.dump = dump;
        }
    }

    /** Eccezione non gestita in un thread: l'esito è "error". */
    private static final class ErroreThread extends RuntimeException {
        ErroreThread(String stack) {
            super(stack, null, false, false);
        }
    }

    public static final class Attori {
        private final List<Thread> thread = new CopyOnWriteArrayList<>();
        private volatile String fallimento;
        private final Set<String> avvisi = new LinkedHashSet<>();

        private Attori() {
        }

        /** Avvia un thread daemon; un'eccezione non gestita al suo interno rende l'esito "error". */
        public Thread avvia(String nome, Runnable r) {
            Thread t = new Thread(() -> {
                try {
                    r.run();
                } catch (FallimentoScenario f) {
                    // già registrato da verifica()
                } catch (Throwable e) {
                    registraErrore(Thread.currentThread(), e);
                }
            }, nome);
            t.setDaemon(true);
            thread.add(t);
            t.start();
            return t;
        }

        /** Come {@link #avvia}, per azioni che possono essere interrotte. */
        public Thread attore(String nome, Azione azione) {
            return avvia(nome, () -> {
                try {
                    azione.esegui();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } catch (RuntimeException e) {
                    throw e;
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            });
        }

        /** Attende l'evento {@code tipo} di {@code id}; se non compare entro 3 s lo scenario fallisce con {@code seManca}. */
        public Traccia.Evento attendiEvento(String tipo, int id, String seManca) {
            long fine = Math.min(System.currentTimeMillis() + ATTESA_EVENTO_MS, scadenza);
            while (true) {
                controllaErrore();
                controllaFallimento();
                boolean scaduto = System.currentTimeMillis() >= fine;
                Traccia.Evento e = primo(tipo, id);
                if (e != null) return e;
                verifica(!scaduto, seManca);
                dormi(2);
            }
        }

        /** Attende che gli eventi {@code tipo}, di chiunque, siano almeno {@code quanti}; se no fallisce con {@code seManca}. */
        public void attendiEventi(String tipo, int quanti, String seManca) {
            long fine = Math.min(System.currentTimeMillis() + ATTESA_EVENTO_MS, scadenza);
            while (true) {
                controllaErrore();
                controllaFallimento();
                boolean scaduto = System.currentTimeMillis() >= fine;
                if (ordine(tipo).size() >= quanti) return;
                verifica(!scaduto, seManca);
                dormi(2);
            }
        }

        /**
         * Verifica che {@code t}, attore di {@code id}, resti in attesa: stabilmente fermo e senza aver registrato
         * l'evento {@code ingresso}; altrimenti lo scenario fallisce con {@code seEntra}.
         */
        public void restaInAttesa(Thread t, String ingresso, int id, String seEntra) {
            resta(t, ingresso, id, seEntra, STABILE_MS);
        }

        private void resta(Thread t, String ingresso, int id, String seEntra, long stabileMs) {
            long fine = System.currentTimeMillis() + ATTESA_EVENTO_MS;
            // se è già entrato (e magari terminato) il messaggio è quello dello scenario
            while (t.getState() == Thread.State.RUNNABLE && System.currentTimeMillis() < fine) dormi(1);
            verifica(primo(ingresso, id) == null, seEntra);
            verifica(t.getState() != Thread.State.TERMINATED, seEntra);
            attendiBloccato(t, ATTESA_EVENTO_MS, stabileMs, seEntra);
            verifica(primo(ingresso, id) == null, seEntra);
        }

        /**
         * Avvia un attore, attende il suo evento {@code arrivo} e verifica che poi resti in attesa senza registrare
         * {@code ingresso}. L'evento di arrivo è dentro il monitor: chi dopo si ferma è in {@code wait()}, quindi basta
         * un'attesa breve.
         */
        public Thread accoda(String nome, String arrivo, String ingresso, int id, String seEntra, Azione azione) {
            Thread t = attore(nome, azione);
            attendiEvento(arrivo, id, nome + " non registra l'evento " + arrivo);
            resta(t, ingresso, id, seEntra, STABILE_ARRIVO_MS);
            return t;
        }

        /** Avviso che non boccia, mostrato con l'esito. */
        public void avviso(String messaggio) {
            avvisi.add(messaggio);
        }

        /** Per {@link #rinvioIndefinito}: un cliente arriva e si mette in attesa. */
        private void arriva(int id, String arrivo, Azione giro) {
            Thread t = attore("Cliente" + id, giro);
            attendiEvento(arrivo, id, "il cliente " + id + " non registra l'evento " + arrivo);
            attendiBloccato(t, ATTESA_EVENTO_MS, 0);
        }

        /** Id del {@code k}-esimo ingresso (0 = il primo), senza contare i clienti di contorno. */
        private int attendiIngresso(String tipo, int k, String seManca) {
            long fine = Math.min(System.currentTimeMillis() + ATTESA_EVENTO_MS, scadenza);
            while (true) {
                controllaErrore();
                controllaFallimento();
                boolean scaduto = System.currentTimeMillis() >= fine;
                List<Integer> ids = ordine(tipo);
                ids.removeIf(id -> id >= CONTORNO);
                if (ids.size() > k) return ids.get(k);
                verifica(!scaduto, seManca);
                dormi(1);
            }
        }

        /**
         * Esegue più rilasci tenendo il lock di {@code monitor}: chi attende li trova già avvenuti tutti. Così un
         * {@code notifyAll()} mancante dopo un ingresso non resta nascosto dal secondo rilascio. Con un monitor che usa
         * {@code Lock} i rilasci sono solo molto vicini.
         */
        public void insieme(Object monitor, Azione... rilasci) {
            attore("Rilasci", () -> {
                synchronized (monitor) {
                    for (Azione r : rilasci) r.esegui();
                }
            });
        }

        /**
         * Risveglio spurio (ammesso da Java, per questo si usa {@code while}) di {@code t}, primo a essersi messo in
         * attesa su {@code monitor}: ricontrolla la condizione e torna in attesa, ora ultimo tra chi sarà svegliato.
         */
        public void scuoti(Object monitor, Thread t) {
            synchronized (monitor) {
                monitor.notify();
            }
            attendiBloccato(t, ATTESA_EVENTO_MS, STABILE_ARRIVO_MS);
        }

        /**
         * Come sopra, per il thread di nome {@code nome}. Da usare in ogni scenario che promette l'ordine di arrivo: di
         * solito {@code notifyAll} risveglia nell'ordine in cui ci si è messi in attesa, e senza questa scossa un monitor
         * privo di una coda sembrerebbe FIFO.
         */
        public void scuoti(Object monitor, String nome) {
            scuoti(monitor, thread.stream().filter(t -> t.getName().equals(nome)).findFirst().orElseThrow());
        }

        /**
         * Attende che {@code t} sia in attesa (WAITING, BLOCKED o TIMED_WAITING) in modo stabile per 200 ms, così una
         * breve contesa sul lock non viene scambiata per un'attesa nel monitor. Chi attende a tempo ({@code wait(ms)}) si
         * sveglia per ricontrollare: un risveglio breve non interrompe la sua attesa. Fallisce lo scenario se scade o
         * se il thread termina.
         */
        public void attendiBloccato(Thread t, long timeoutMs) {
            attendiBloccato(t, timeoutMs, STABILE_MS);
        }

        private void attendiBloccato(Thread t, long timeoutMs, long stabileMs) {
            attendiBloccato(t, timeoutMs, stabileMs, "il thread " + t.getName() + " è terminato invece di restare in attesa");
        }

        private void attendiBloccato(Thread t, long timeoutMs, long stabileMs, String seTermina) {
            long fine = Math.min(System.currentTimeMillis() + timeoutMs, scadenza);
            long bloccatoDa = -1;
            long attesaATempo = Long.MIN_VALUE; // ultima volta visto in TIMED_WAITING
            while (true) {
                controllaErrore();
                controllaFallimento();
                long ora = System.currentTimeMillis();
                Thread.State s = t.getState();
                verifica(s != Thread.State.TERMINATED, seTermina);
                boolean inAttesa = s == Thread.State.WAITING || s == Thread.State.BLOCKED || s == Thread.State.TIMED_WAITING;
                if (s == Thread.State.TIMED_WAITING) attesaATempo = ora;
                if (!inAttesa) {
                    if (attesaATempo < ora - RISVEGLIO_MS) bloccatoDa = -1;
                } else if (bloccatoDa < 0) {
                    bloccatoDa = ora;
                }
                // BLOCKED è un'attesa del lock, di solito breve: per quella serve sempre la durata piena
                if (inAttesa && ora - bloccatoDa >= (s == Thread.State.BLOCKED ? STABILE_MS : stabileMs)) return;
                if (ora >= fine) {
                    String limite = fine == scadenza ? "il limite complessivo di " + SCADENZA_TOTALE_MS / 1000 + " s" : timeoutMs + " ms";
                    verifica(false, "il thread " + t.getName() + " non si è messo in attesa entro " + limite);
                }
                dormi(2);
            }
        }

        /**
         * Attende la fine di tutti i thread avviati. Deadlock se per 2000 ms non compare nessun nuovo evento in
         * {@link Traccia} con thread ancora vivi; thread non terminati se si supera {@code timeoutMs}.
         */
        public void attendiTerminati(long timeoutMs) {
            long fine = Math.min(System.currentTimeMillis() + timeoutMs, scadenza);
            long ultimo = Traccia.contatore();
            long ultimoCambio = System.currentTimeMillis();
            while (true) {
                controllaErrore();
                controllaFallimento();
                if (thread.stream().noneMatch(Thread::isAlive)) {
                    controllaErrore();
                    return;
                }
                long ora = System.currentTimeMillis();
                long c = Traccia.contatore();
                if (c != ultimo) {
                    ultimo = c;
                    ultimoCambio = ora;
                }
                if (ora - ultimoCambio >= INATTIVITA_MS) {
                    throw new Stallo(true, "Nessun progresso per " + INATTIVITA_MS / 1000 + " s con thread ancora in attesa", dump());
                }
                if (ora >= fine) {
                    String limite = fine == scadenza ? "il limite complessivo di " + SCADENZA_TOTALE_MS / 1000 + " s" : timeoutMs + " ms";
                    throw new Stallo(false, "I thread non terminano entro " + limite + " (eventi ancora in corso: livelock?)", dump());
                }
                dormi(5);
            }
        }

        public static void pausa(Random rnd, int maxMs) {
            int ms = rnd.nextInt(maxMs + 1);
            if (ms > 0) dormi(ms);
        }

        /** Se {@code cond} è falsa, lo scenario fallisce con {@code messaggio}. */
        public void verifica(boolean cond, String messaggio) {
            if (cond) return;
            if (fallimento == null) fallimento = messaggio;
            throw new FallimentoScenario(messaggio);
        }

        /** Una verifica fallita in un thread attore ferma subito lo scenario. */
        private void controllaFallimento() {
            String f = fallimento;
            if (f != null) throw new FallimentoScenario(f);
        }

        /** Stato e primi frame dei thread ancora vivi. */
        private String dump() {
            StringBuilder sb = new StringBuilder();
            for (Thread t : thread) {
                if (!t.isAlive()) continue;
                sb.append(t.getName()).append(' ').append(t.getState()).append('\n');
                StackTraceElement[] st = t.getStackTrace();
                for (int i = 0; i < Math.min(FRAME_DUMP, st.length); i++) sb.append("    at ").append(st[i]).append('\n');
            }
            return sb.toString();
        }

        private static void dormi(long ms) {
            try {
                Thread.sleep(ms);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private static void registraErrore(Thread t, Throwable e) {
        StringBuilder sb = new StringBuilder("Eccezione nel thread " + t.getName() + ": " + e);
        StackTraceElement[] st = e.getStackTrace();
        for (int i = 0; i < Math.min(FRAME_ECCEZIONE, st.length); i++) sb.append("\n    at ").append(st[i]);
        ERRORE.compareAndSet(null, sb.toString());
    }

    private static void controllaErrore() {
        String e = ERRORE.get();
        if (e != null) throw new ErroreThread(e);
    }

    /** Esito in costruzione. */
    private static final class Risultato {
        String esito = "pass";
        final List<String[]> checks = new ArrayList<>();
        final Set<String> avvisi = new LinkedHashSet<>();
        List<String> eventi = List.of();
        String dump = "";

        void check(String nome, boolean passato, String messaggio) {
            checks.add(new String[] {nome, String.valueOf(passato), messaggio});
            if (!passato && esito.equals("pass")) esito = "fail";
        }
    }

    /**
     * Esegue stress e scenari, scrive il risultato firmato e termina la JVM con {@code halt} (i thread rimasti in
     * attesa e gli shutdown hook del codice dello studente non la tengono in vita). Non ritorna.
     *
     * <p>La chiave è letta dallo stdin come prima cosa, prima che il codice dello studente sia inizializzato, e
     * vive solo in variabili locali: il codice dello studente non può leggerla (stdin già consumato e sostituito,
     * niente campi raggiungibili per riflessione) e quindi non può firmare un risultato falso. Per lo stesso motivo
     * tutto ciò che serve a scrivere il risultato si prepara qui, prima del codice dello studente: il Mac viene
     * ottenuto e inizializzato subito (un provider JCE registrato dopo da una classe dello studente non riceve la
     * chiave) e le proprietà {@code so.risultato}/{@code so.eventi} si leggono subito ({@code System.setProperty}
     * successivi non le cambiano).
     */
    public final void esegui(String[] args) {
        precaricaLibreria();
        Mac mac = preparaMac(leggiChiave(System.in));
        Path destinazione = Paths.get(System.getProperty("so.risultato", "harness-result.json"));
        Set<String> richiesti = new LinkedHashSet<>();
        for (String s : System.getProperty("so.eventi", "").split(",")) if (!s.isBlank()) richiesti.add(s.trim());
        System.setIn(new ByteArrayInputStream(new byte[0]));
        System.setOut(new PrintStream(new Limitato(new FileOutputStream(FileDescriptor.out)), true, StandardCharsets.UTF_8));
        System.setErr(new PrintStream(new Limitato(new FileOutputStream(FileDescriptor.err)), true, StandardCharsets.UTF_8));
        Thread.setDefaultUncaughtExceptionHandler(Harness::registraErrore);
        scadenza = System.currentTimeMillis() + SCADENZA_TOTALE_MS;

        Risultato r = new Risultato();
        try {
            long seed = Long.parseLong(args[0]);
            int round = args.length > 1 ? Integer.parseInt(args[1]) : 5;
            eseguiFasi(r, seed, round, richiesti);
        } catch (Stallo s) {
            r.esito = s.deadlock ? "deadlock" : "fail";
            r.checks.add(new String[] {s.deadlock ? "deadlock" : "terminazione", "false", s.getMessage()});
            r.dump = s.dump;
            r.eventi = ultimi(Traccia.eventi(), Long.MAX_VALUE);
        } catch (ErroreThread e) {
            errore(r, e.getMessage());
        } catch (Throwable e) {
            registraErrore(Thread.currentThread(), e);
            errore(r, ERRORE.get());
        }
        // un'eccezione in un thread dopo l'ultimo controllo rende comunque l'esito "error"
        if (ERRORE.get() != null && !r.esito.equals("error")) errore(r, ERRORE.get());
        scrivi(r, mac, destinazione);
        Runtime.getRuntime().halt(0);
    }

    /** Stress (round con seed {@code seed+i}) e poi gli scenari; si ferma al primo controllo fallito. */
    private void eseguiFasi(Risultato r, long seed, int round, Set<String> richiesti) throws Exception {
        String fase = "all'avvio";
        try {
            for (int i = 0; i < round; i++) {
                long s = seed + i;
                fase = "durante lo stress (round " + (i + 1) + " di " + round + ", seed " + s + ")";
                Traccia.reset();
                Attori a = new Attori();
                try {
                    stress(new Random(s), a);
                    a.attendiTerminati(ATTESA_TERMINE_MS);
                } catch (FallimentoScenario f) {
                    r.check("stress", false, f.getMessage() + " " + fase);
                    r.eventi = ultimi(Traccia.eventi(), Long.MAX_VALUE);
                    return;
                }
                List<Traccia.Evento> ev = Traccia.eventi();
                Set<String> visti = new LinkedHashSet<>();
                for (Traccia.Evento e : ev) visti.add(e.tipo());
                for (String t : richiesti) {
                    if (!visti.contains(t)) {
                        r.check("eventi richiesti", false, "chiamata a Traccia.evento(\"" + t + "\") rimossa dallo scheletro");
                        r.eventi = ultimi(ev, Long.MAX_VALUE);
                        return;
                    }
                }
                List<String> v = verificaInvarianti(ev);
                if (!v.isEmpty()) {
                    if (!richiesti.isEmpty()) r.check("eventi richiesti", true, "Tutti gli eventi richiesti registrati");
                    List<String> mostrate = v.subList(0, Math.min(VIOLAZIONI_MOSTRATE, v.size()));
                    r.check("invarianti", false, "Violazione " + fase + ": " + String.join("; ", mostrate)
                        + (v.size() > mostrate.size() ? " (e altre " + (v.size() - mostrate.size()) + ")" : ""));
                    Matcher m = SEQ_VIOLAZIONE.matcher(v.get(0));
                    r.eventi = ultimi(ev, m.find() ? Long.parseLong(m.group(1)) : Long.MAX_VALUE);
                    return;
                }
            }
            if (!richiesti.isEmpty()) r.check("eventi richiesti", true, "Tutti gli eventi richiesti registrati");
            r.check("invarianti", true, round + " round di stress senza violazioni");
            for (Scenario sc : scenari()) {
                fase = "durante lo scenario \"" + sc.nome() + "\"";
                Traccia.reset();
                Attori a = new Attori();
                String nomeCheck = "scenario: " + sc.nome();
                try {
                    sc.esegui(a);
                    a.attendiTerminati(ATTESA_TERMINE_MS);
                } catch (FallimentoScenario f) {
                    // fallimento già registrato in a.fallimento
                }
                if (a.fallimento != null) {
                    r.check(nomeCheck, false, a.fallimento);
                    r.eventi = ultimi(Traccia.eventi(), Long.MAX_VALUE);
                    return;
                }
                r.check(nomeCheck, true, "Scenario superato");
                r.avvisi.addAll(a.avvisi);
            }
        } catch (Stallo s) {
            throw new Stallo(s.deadlock, s.getMessage() + " " + fase, s.dump);
        }
    }

    private static void errore(Risultato r, String stack) {
        r.esito = "error";
        r.checks.add(new String[] {"eccezione", "false", stack});
        r.eventi = ultimi(Traccia.eventi(), Long.MAX_VALUE);
    }

    /** Ultimi 40 eventi con seq ≤ {@code finoA}. */
    private static List<String> ultimi(List<Traccia.Evento> ev, long finoA) {
        List<String> out = new ArrayList<>();
        for (Traccia.Evento e : ev) if (e.seq() <= finoA) out.add(e.toString());
        return new ArrayList<>(out.subList(Math.max(0, out.size() - EVENTI_MOSTRATI), out.size()));
    }

    /**
     * Carica (senza inizializzarle, quindi senza eseguire codice) tutte le classi della cartella di Harness.class:
     * il codice dello studente non può poi sostituire o cancellare un .class della libreria o del test prima che
     * la JVM lo carichi pigramente. Al meglio: una classe che non si carica resta a caricamento pigro.
     */
    private static void precaricaLibreria() {
        ClassLoader cl = Harness.class.getClassLoader();
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(
                Paths.get(Harness.class.getProtectionDomain().getCodeSource().getLocation().toURI()), "*.class")) {
            for (Path p : ds) {
                String n = p.getFileName().toString();
                try {
                    Class.forName(n.substring(0, n.length() - ".class".length()), false, cl);
                } catch (ClassNotFoundException | LinkageError e) {
                    // resta a caricamento pigro
                }
            }
        } catch (Exception e) {
            // cartella non elencabile: caricamento pigro
        }
    }

    /** Prima riga dello stdin (la chiave), letta byte per byte senza bufferizzare oltre il fine riga. */
    private static byte[] leggiChiave(InputStream in) {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try {
            int c;
            while ((c = in.read()) != -1 && c != '\n') b.write(c);
        } catch (IOException e) {
            // senza chiave il risultato non sarà accettato
        }
        return b.toByteArray();
    }

    /** Mac HMAC-SHA256 già inizializzato con la chiave (null se la chiave manca o il JDK non lo fornisce). */
    private static Mac preparaMac(byte[] chiave) {
        if (chiave.length == 0) return null;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(chiave, "HmacSHA256"));
            return mac;
        } catch (Exception e) {
            return null;
        }
    }

    /** Scrive il risultato firmato con {@code mac} (solo update/doFinal: provider già scelto) in {@code p}. */
    private static void scrivi(Risultato r, Mac mac, Path p) {
        StringBuilder sb = new StringBuilder("{\"esito\":").append(json(r.esito)).append(",\"checks\":[");
        for (int i = 0; i < r.checks.size(); i++) {
            String[] c = r.checks.get(i);
            if (i > 0) sb.append(',');
            sb.append("{\"name\":").append(json(c[0])).append(",\"passed\":").append(c[1]).append(",\"message\":").append(json(c[2])).append('}');
        }
        sb.append("],\"avvisi\":").append(jsonArray(r.esito.equals("pass") ? r.avvisi : List.of())).append(",\"eventi\":").append(jsonArray(r.eventi))
            .append(",\"dump\":").append(json(r.dump)).append('}');
        String corpo = sb.toString();
        String firma = mac == null ? "" : HexFormat.of().formatHex(mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8)));
        String testo = corpo.substring(0, corpo.length() - 1) + ",\"firma\":\"" + firma + "\"}\n";
        try {
            // un file, symlink o FIFO lasciato dal codice dello studente viene rimosso, non seguito
            Files.deleteIfExists(p);
            Files.write(p, testo.getBytes(StandardCharsets.UTF_8), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException e) {
            // risultato mancante: il correttore lo tratta come esito non valido
        }
    }

    private static String jsonArray(Iterable<String> xs) {
        StringBuilder sb = new StringBuilder("[");
        for (String x : xs) {
            if (sb.length() > 1) sb.append(',');
            sb.append(json(x));
        }
        return sb.append(']').toString();
    }

    /** Stringa JSON solo ASCII (non ASCII e controlli come \\uXXXX). */
    private static String json(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') sb.append('\\').append(c);
            else if (c >= 0x20 && c < 0x7f) sb.append(c);
            else sb.append("\\u").append(HexFormat.of().toHexDigits(c));
        }
        return sb.append('"').toString();
    }

    /**
     * Lascia passare i primi 64 KB (più qualche byte) e scarta il resto: l'output del monitor non cresce senza limite.
     * I byte in più servono al runner, che tronca a 64 KB e segnala il troncamento solo se riceve più di 64 KB.
     */
    private static final class Limitato extends OutputStream {
        private final OutputStream out;
        private long scritti = 0;

        Limitato(OutputStream out) {
            this.out = out;
        }

        @Override
        public synchronized void write(int b) throws IOException {
            if (scritti < MAX_OUTPUT + MARGINE_OUTPUT) {
                out.write(b);
                scritti++;
            }
        }

        @Override
        public synchronized void write(byte[] b, int off, int len) throws IOException {
            long spazio = MAX_OUTPUT + MARGINE_OUTPUT - scritti;
            if (spazio <= 0) return;
            int n = (int) Math.min(spazio, len);
            out.write(b, off, n);
            scritti += n;
        }
    }
}
