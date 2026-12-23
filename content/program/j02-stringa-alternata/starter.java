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

        // TODO: Il thread A scrive le cifre, il thread B le lettere minuscole, alternandosi fino a N caratteri
        System.out.println(new String(out));
    }
}
