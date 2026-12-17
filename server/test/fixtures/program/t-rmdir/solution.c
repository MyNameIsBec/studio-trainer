#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }
    if (pid == 0) {
        execlp("rm", "rm", "-r", "dati", (char *)NULL);
        perror("execlp");
        exit(1);
    }
    wait(NULL);
    printf("fatto\n");
    return 0;
}
