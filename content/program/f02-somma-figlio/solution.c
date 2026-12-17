#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }

    if (pid == 0) {                      /* figlio: legge i numeri fino a EOF */
        close(fd[1]);
        int n;
        long somma = 0;
        while (read(fd[0], &n, sizeof n) == (ssize_t)sizeof n) somma += n;
        close(fd[0]);
        printf("Somma: %ld\n", somma);
        exit(0);
    }

    close(fd[0]);                        /* padre: invia i numeri */
    for (int i = 1; i < argc; i++) {
        int n = atoi(argv[i]);
        if (write(fd[1], &n, sizeof n) != (ssize_t)sizeof n) { perror("write"); return 1; }
    }
    close(fd[1]);                        /* EOF per il figlio */

    int stato;
    wait(&stato);
    printf("Figlio terminato con stato %d\n", WEXITSTATUS(stato));
    return 0;
}
