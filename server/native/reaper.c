/*
 * reaper <prog> [args]: esegue il programma come figlio, poi raccoglie (subreaper) tutti i discendenti
 * rimasti orfani o zombie e li conta come "non attesi". Scrive reaper.json nella cwd:
 *   {"exitCode":n|null,"signal":n|null,"unwaited":k[,"nonce":"..."]}
 * ed esce con il codice del programma (128+segnale se ucciso da un segnale).
 * Ambiente: FDCHECK_SO → LD_PRELOAD solo per il programma (mai per il reaper stesso);
 * REAPER_NONCE → copiato in reaper.json e cancellato dall'ambiente prima di avviare il programma.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/wait.h>
#include <unistd.h>

#define OUT_FILE "reaper.json"

/* Segnali catturabili ignorati dal reaper (il programma potrebbe mandarli al padre o al gruppo); ripristinati nel figlio. */
static const int IGNORED[] = { SIGHUP, SIGINT, SIGQUIT, SIGPIPE, SIGALRM, SIGTERM, SIGUSR1, SIGUSR2 };
#define N_IGNORED (sizeof IGNORED / sizeof IGNORED[0])

static char *take_env(const char *name) {
    char *v = getenv(name);
    if (v == NULL) return NULL;
    char *copy = strdup(v);
    memset(v, 0, strlen(v)); /* cancella anche da /proc/<pid>/environ */
    unsetenv(name);
    return copy;
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: reaper <programma> [argomenti]\n");
        return 127;
    }
    char *nonce = take_env("REAPER_NONCE");
    char *preload = take_env("FDCHECK_SO");
    if (prctl(PR_SET_CHILD_SUBREAPER, 1) == -1) {
        perror("reaper: prctl");
        return 127;
    }
    for (size_t i = 0; i < N_IGNORED; i++) signal(IGNORED[i], SIG_IGN);

    pid_t pid = fork();
    if (pid == -1) {
        perror("reaper: fork");
        return 127;
    }
    if (pid == 0) {
        for (size_t i = 0; i < N_IGNORED; i++) signal(IGNORED[i], SIG_DFL);
        if (preload != NULL) setenv("LD_PRELOAD", preload, 1);
        execv(argv[1], argv + 1);
        perror("reaper: exec");
        _exit(127);
    }

    int status = 0;
    while (waitpid(pid, &status, 0) == -1) {
        if (errno != EINTR) { status = 127 << 8; break; }
    }
    long unwaited = 0;
    for (;;) {
        pid_t p = waitpid(-1, NULL, 0);
        if (p > 0) unwaited++;
        else if (errno != EINTR) break; /* ECHILD: nessun discendente rimasto */
    }

    char exit_code[16] = "null", sig[16] = "null";
    int rc;
    if (WIFSIGNALED(status)) {
        snprintf(sig, sizeof sig, "%d", WTERMSIG(status));
        rc = 128 + WTERMSIG(status);
    } else {
        snprintf(exit_code, sizeof exit_code, "%d", WEXITSTATUS(status));
        rc = WEXITSTATUS(status);
    }
    char buf[512];
    int len;
    if (nonce != NULL)
        len = snprintf(buf, sizeof buf, "{\"exitCode\":%s,\"signal\":%s,\"unwaited\":%ld,\"nonce\":\"%.64s\"}\n", exit_code, sig, unwaited, nonce);
    else
        len = snprintf(buf, sizeof buf, "{\"exitCode\":%s,\"signal\":%s,\"unwaited\":%ld}\n", exit_code, sig, unwaited);

    /* Tutti i discendenti sono stati raccolti: nessuno può più sostituire il file tra unlink e open. */
    unlink(OUT_FILE);
    int fd = open(OUT_FILE, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0644);
    if (fd == -1 || write(fd, buf, (size_t)len) != len) perror("reaper: " OUT_FILE);
    if (fd != -1) close(fd);
    return rc;
}
