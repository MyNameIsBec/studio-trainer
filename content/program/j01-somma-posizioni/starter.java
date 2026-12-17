public class SommaPosizioni {
    static int[] A;
    static long sommaPari = 0, sommaDispari = 0;

    public static void main(String[] args) throws InterruptedException {
        if (args.length < 1) {
            System.err.println("uso: java SommaPosizioni n1 [n2 ...]");
            System.exit(1);
        }
        A = new int[args.length];
        for (int i = 0; i < A.length; i++) A[i] = Integer.parseInt(args[i]);

        // TODO: un thread somma le posizioni pari, un altro le dispari; start, join, poi stampa
        System.out.println("Pari: " + sommaPari + ", Dispari: " + sommaDispari);
    }
}
