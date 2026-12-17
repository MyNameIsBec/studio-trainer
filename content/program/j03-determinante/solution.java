public class Determinante {
    static int[][] M = new int[3][3];
    static int principale = 0, secondaria = 0;

    public static void main(String[] args) throws InterruptedException {
        if (args.length != 9) {
            System.err.println("uso: java Determinante a b c d e f g h i");
            System.exit(1);
        }
        for (int i = 0; i < 9; i++) M[i / 3][i % 3] = Integer.parseInt(args[i]);

        Thread t1 = new Thread(() -> {
            principale = M[0][0] * M[1][1] * M[2][2]
                       + M[0][1] * M[1][2] * M[2][0]
                       + M[0][2] * M[1][0] * M[2][1];
        });
        Thread t2 = new Thread(() -> {
            secondaria = M[0][2] * M[1][1] * M[2][0]
                       + M[0][1] * M[1][0] * M[2][2]
                       + M[0][0] * M[1][2] * M[2][1];
        });
        t1.start();
        t2.start();
        t1.join();
        t2.join();
        System.out.println("Determinante: " + (principale - secondaria));
    }
}
