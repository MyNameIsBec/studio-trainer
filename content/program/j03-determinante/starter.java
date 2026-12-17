public class Determinante {
    static int[][] M = new int[3][3];
    static int principale = 0, secondaria = 0;

    public static void main(String[] args) throws InterruptedException {
        if (args.length != 9) {
            System.err.println("uso: java Determinante a b c d e f g h i");
            System.exit(1);
        }
        for (int i = 0; i < 9; i++) M[i / 3][i % 3] = Integer.parseInt(args[i]);

        // TODO: un thread calcola la somma delle diagonali principali (aei + bfg + cdh), un altro quella delle secondarie
        System.out.println("Determinante: " + (principale - secondaria));
    }
}
