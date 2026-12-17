#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int p1[2], p2[2];                    /* p1: P -> F2, p2: F2 -> F1; create da P prima dei fork */
    if (pipe(p1) == -1 || pipe(p2) == -1) { perror("pipe"); return 1; }

    pid_t f1 = fork();
    if (f1 == -1) { perror("fork"); return 1; }
    if (f1 == 0) {                       /* F1: legge da p2 ed esegue bash <nome> */
        close(p1[0]); close(p1[1]); close(p2[1]);
        char nome[256];
        ssize_t n = read(p2[0], nome, sizeof nome - 1);
        close(p2[0]);
        if (n <= 0) { fprintf(stderr, "F1: nessun nome ricevuto\n"); exit(1); }
        nome[n] = '\0';
        nome[strcspn(nome, "\n")] = '\0';
        execlp("bash", "bash", nome, (char *)NULL);
        perror("execlp");
        exit(1);
    }

    pid_t f2 = fork();
    if (f2 == -1) { perror("fork"); return 1; }
    if (f2 == 0) {                       /* F2: inoltra il nome da p1 a p2 */
        close(p1[1]); close(p2[0]);
        char nome[256];
        ssize_t n = read(p1[0], nome, sizeof nome);
        close(p1[0]);
        if (n > 0 && write(p2[1], nome, (size_t)n) == -1) perror("write");
        close(p2[1]);
        exit(n > 0 ? 0 : 1);
    }

    close(p1[0]); close(p2[0]); close(p2[1]);   /* P tiene solo p1[1] */
    char nome[256];
    if (fgets(nome, sizeof nome, stdin) == NULL) {
        close(p1[1]);
        fprintf(stderr, "P: nessun nome in ingresso\n");
    } else {
        if (write(p1[1], nome, strlen(nome)) == -1) perror("write");
        close(p1[1]);
    }
    waitpid(f1, NULL, 0);
    waitpid(f2, NULL, 0);
    return 0;
}
