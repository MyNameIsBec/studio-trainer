#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s DIR\n", argv[0]);
        return 1;
    }
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }

    pid_t f1 = fork();
    if (f1 == -1) { perror("fork"); return 1; }
    if (f1 == 0) {                       /* F1: ls DIR, con stdout sulla pipe */
        close(fd[0]);
        dup2(fd[1], STDOUT_FILENO);
        close(fd[1]);
        execlp("ls", "ls", argv[1], (char *)NULL);
        perror("execlp ls");
        exit(1);
    }

    pid_t f2 = fork();
    if (f2 == -1) { perror("fork"); return 1; }
    if (f2 == 0) {                       /* F2: wc -l, con stdin dalla pipe */
        close(fd[1]);
        dup2(fd[0], STDIN_FILENO);
        close(fd[0]);
        execlp("wc", "wc", "-l", (char *)NULL);
        perror("execlp wc");
        exit(1);
    }

    close(fd[0]);                        /* il padre non usa la pipe: senza close wc non vedrebbe mai EOF */
    close(fd[1]);
    waitpid(f1, NULL, 0);
    waitpid(f2, NULL, 0);
    return 0;
}
