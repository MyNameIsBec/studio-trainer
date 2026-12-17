#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int fd[2];                           /* una sola pipe, creata prima dei due fork: F2 scrive, F1 legge */
    if (pipe(fd) == -1) { perror("pipe"); return 1; }

    pid_t f1 = fork();
    if (f1 == -1) { perror("fork"); return 1; }
    if (f1 == 0) {                       /* F1: riceve il path ed esegue il programma */
        close(fd[1]);
        char path[256];
        ssize_t n = read(fd[0], path, sizeof path - 1);
        close(fd[0]);
        if (n <= 0) { fprintf(stderr, "F1: nessun path ricevuto\n"); exit(1); }
        path[n] = '\0';
        path[strcspn(path, "\n")] = '\0';
        execl(path, path, (char *)NULL);
        perror("execl");                 /* si arriva qui solo se exec fallisce */
        exit(1);
    }

    pid_t f2 = fork();
    if (f2 == -1) { perror("fork"); return 1; }
    if (f2 == 0) {                       /* F2: legge il path da tastiera e lo invia a F1 */
        close(fd[0]);
        char path[256];
        if (fgets(path, sizeof path, stdin) == NULL) { close(fd[1]); exit(1); }
        if (write(fd[1], path, strlen(path)) == -1) perror("write");
        close(fd[1]);
        exit(0);
    }

    close(fd[0]);                        /* P non usa la pipe */
    close(fd[1]);
    waitpid(f2, NULL, 0);
    printf("PID di F2: %d\n", (int)f2);
    waitpid(f1, NULL, 0);                /* anche F1, per non lasciare zombie */
    return 0;
}
