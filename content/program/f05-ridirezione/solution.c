#include <stdio.h>
#include <stdlib.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 3) {
        fprintf(stderr, "uso: %s OUT cmd [args ...]\n", argv[0]);
        return 1;
    }
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }
    if (pid == 0) {
        int fd = open(argv[1], O_WRONLY | O_CREAT | O_TRUNC, 0644);
        if (fd == -1) { perror("open"); exit(127); }
        dup2(fd, STDOUT_FILENO);         /* stdout del comando -> OUT */
        close(fd);
        execvp(argv[2], &argv[2]);
        perror("execvp");
        exit(127);
    }
    int stato;
    if (waitpid(pid, &stato, 0) == -1) { perror("waitpid"); return 1; }
    printf("Stato: %d\n", WEXITSTATUS(stato));
    return 0;
}
