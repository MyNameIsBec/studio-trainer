#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }
    if (pid == 0) {
        close(fd[1]); /* figlio: solo lettura */
        int n, somma = 0;
        while (read(fd[0], &n, sizeof n) == (ssize_t)sizeof n) somma += n;
        close(fd[0]);
        printf("Somma: %d\n", somma);
        exit(0);
    }
    close(fd[0]); /* padre: solo scrittura */
    for (int i = 1; i < argc; i++) {
        int n = atoi(argv[i]);
        if (write(fd[1], &n, sizeof n) != (ssize_t)sizeof n) { perror("write"); return 1; }
    }
    close(fd[1]);
    wait(NULL);
    return 0;
}
