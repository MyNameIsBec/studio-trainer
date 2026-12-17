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

        // TODO: due thread che si alternano con synchronized + wait/notifyAll (wait dentro un while):
        // A scrive una cifra, B una lettera minuscola, finché idx == N
        System.out.println(new String(out));
    }
}
