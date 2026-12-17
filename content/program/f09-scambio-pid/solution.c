#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int pf[2], fp[2];                    /* pf: padre -> figlio, fp: figlio -> padre */
    if (pipe(pf) == -1 || pipe(fp) == -1) { perror("pipe"); return 1; }
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }

    if (pid == 0) {                      /* figlio */
        close(pf[1]); close(fp[0]);
        pid_t padre, mio = getpid();
        if (read(pf[0], &padre, sizeof padre) != (ssize_t)sizeof padre) { perror("read"); exit(1); }
        if (write(fp[1], &mio, sizeof mio) != (ssize_t)sizeof mio) { perror("write"); exit(1); }
        close(pf[0]); close(fp[1]);
        printf("Figlio: PID del padre = %d\n", (int)padre);
        exit(0);
    }

    close(pf[0]); close(fp[1]);          /* padre */
    pid_t mio = getpid(), figlio;
    if (write(pf[1], &mio, sizeof mio) != (ssize_t)sizeof mio) { perror("write"); return 1; }
    close(pf[1]);
    if (read(fp[0], &figlio, sizeof figlio) != (ssize_t)sizeof figlio) { perror("read"); return 1; }
    close(fp[0]);
    wait(NULL);
    printf("Padre: PID del figlio = %d\n", (int)figlio);
    return 0;
}
