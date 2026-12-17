#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

/* Il figlio k (0 = posizioni pari, 1 = dispari) somma i suoi elementi e invia il risultato sulla sua pipe. */
static void figlio(int k, int argc, char *argv[], int p[2][2]) {
    for (int j = 0; j < 2; j++) {
        close(p[j][0]);                  /* un figlio non legge mai */
        if (j != k) close(p[j][1]);      /* e scrive solo sulla propria pipe */
    }
    int somma = 0;
    for (int i = 1; i < argc; i++)
        if ((i - 1) % 2 == k) somma += atoi(argv[i]);
    if (write(p[k][1], &somma, sizeof somma) != (ssize_t)sizeof somma) { perror("write"); exit(1); }
    close(p[k][1]);
    exit(0);
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    int p[2][2];
    pid_t pid[2];
    for (int k = 0; k < 2; k++)
        if (pipe(p[k]) == -1) { perror("pipe"); return 1; }
    for (int k = 0; k < 2; k++) {
        pid[k] = fork();
        if (pid[k] == -1) { perror("fork"); return 1; }
        if (pid[k] == 0) figlio(k, argc, argv, p);
    }

    int somma[2] = { 0, 0 };
    for (int k = 0; k < 2; k++) {
        close(p[k][1]);
        if (read(p[k][0], &somma[k], sizeof somma[k]) != (ssize_t)sizeof somma[k]) { fprintf(stderr, "risultato mancante\n"); return 1; }
        close(p[k][0]);
    }
    waitpid(pid[0], NULL, 0);
    waitpid(pid[1], NULL, 0);
    printf("Pari: %d, Dispari: %d\n", somma[0], somma[1]);
    return 0;
}
