public class StringaAlternata {
    static int N;
    static char[] out;
    static int idx = 0;
    static int turno = 0;   // 0 = thread A (cifre), 1 = thread B (lettere)

    public static void main(String[] args) throws InterruptedException {
        if (args.length != 1 || Integer.parseInt(args[0]) < 1) {
            System.err.println("uso: java StringaAlternata N");
            System.exit(1);
        }
        N = Integer.parseInt(args[0]);
        out = new char[N];

        Thread a = new Thread(() -> {
            while (true) {
                synchronized (StringaAlternata.class) {
                    while (turno != 0 && idx < N) {
                        try { StringaAlternata.class.wait(); }
                        catch (InterruptedException e) { return; }
                    }
                    if (idx >= N) return;
                    out[idx++] = (char) ('0' + (int) (Math.random() * 10));
                    turno = 1;
                    StringaAlternata.class.notifyAll();
                }
            }
        });
        Thread b = new Thread(() -> {
            while (true) {
                synchronized (StringaAlternata.class) {
                    while (turno != 1 && idx < N) {
                        try { StringaAlternata.class.wait(); }
                        catch (InterruptedException e) { return; }
                    }
                    if (idx >= N) return;
                    out[idx++] = (char) ('a' + (int) (Math.random() * 26));
                    turno = 0;
                    StringaAlternata.class.notifyAll();
                }
            }
        });
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(new String(out));
    }
}
