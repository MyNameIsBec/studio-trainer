#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }
    pid_t f1 = fork();
    if (f1 == -1) { perror("fork"); return 1; }
    if (f1 == 0) {                       /* F1: invia il nome della directory a P */
        close(fd[0]);
        const char *nome = "mydirectory";
        if (write(fd[1], nome, strlen(nome)) == -1) perror("write");
        close(fd[1]);
        exit(0);
    }

    close(fd[1]);                        /* P: legge il nome, attende F1, poi cancella */
    char nome[256];
    ssize_t n = read(fd[0], nome, sizeof nome - 1);
    close(fd[0]);
    waitpid(f1, NULL, 0);
    if (n <= 0) { fprintf(stderr, "P: nessun nome ricevuto\n"); return 1; }
    nome[n] = '\0';
    execlp("rm", "rm", "-r", nome, (char *)NULL);   /* P viene sostituito da rm: tutto il resto è già stato fatto */
    perror("execlp");
    return 1;
}
