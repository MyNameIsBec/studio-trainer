#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    int n = atoi(argv[1]);
    if (n < 1 || n > 20) {
        fprintf(stderr, "N deve essere tra 1 e 20\n");
        return 1;
    }
    pid_t pid[20];
    for (int i = 1; i <= n; i++) {
        pid[i - 1] = fork();
        if (pid[i - 1] == -1) { perror("fork"); return 1; }
        if (pid[i - 1] == 0) exit(i);    /* il figlio i termina con stato i */
    }
    for (int i = 1; i <= n; i++) {       /* waitpid sul PID: l'ordine è quello di creazione, non di terminazione */
        int stato;
        if (waitpid(pid[i - 1], &stato, 0) == -1) { perror("waitpid"); return 1; }
        printf("Figlio %d terminato con stato %d\n", i, WEXITSTATUS(stato));
    }
    return 0;
}
