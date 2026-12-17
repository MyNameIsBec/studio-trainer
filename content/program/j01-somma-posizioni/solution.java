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

        Thread t1 = new Thread(() -> {
            for (int i = 0; i < A.length; i += 2) sommaPari += A[i];
        });
        Thread t2 = new Thread(() -> {
            for (int i = 1; i < A.length; i += 2) sommaDispari += A[i];
        });
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println("Pari: " + sommaPari + ", Dispari: " + sommaDispari);
    }
}
