/*
 * reaper <prog> [args]: esegue il programma come figlio (subreaper), poi conta i discendenti non attesi:
 *  - unwaited: terminati (zombie od orfani) raccolti entro GRACE_MS dall'uscita del programma;
 *  - running:  ancora in esecuzione dopo GRACE_MS, uccisi con SIGKILL e raccolti.
 * Scrive {"exitCode":n|null,"signal":n|null,"unwaited":k,"running":m[,"nonce":"..."]} nel file REAPER_OUT
 * (percorso assoluto fuori da work/) ed esce con il codice del programma (128+segnale se ucciso da un segnale).
 * Ambiente: REAPER_OUT obbligatorio; FDCHECK_SO → LD_PRELOAD solo per il programma (mai per il reaper stesso);
 * REAPER_NONCE → copiato nel risultato e cancellato dall'ambiente prima di avviare il programma.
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
#include <time.h>
#include <unistd.h>

#define GRACE_MS 500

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

/*
 * Uccide e raccoglie i figli diretti ancora presenti (/proc/self/task/<pid>/children), ripetendo finché non ne
 * restano: i nipoti dei figli uccisi vengono adottati dal reaper e compaiono al giro successivo. I PID elencati
 * sono figli non ancora raccolti, quindi non possono essere stati riusati da altri processi.
 */
static void kill_remaining(long *running) {
    char path[64], buf[8192];
    snprintf(path, sizeof path, "/proc/self/task/%d/children", (int)getpid());
    for (;;) {
        int fd = open(path, O_RDONLY | O_CLOEXEC);
        ssize_t n = fd == -1 ? -1 : read(fd, buf, sizeof buf - 1);
        if (fd != -1) close(fd);
        buf[n > 0 ? n : 0] = '\0';
        int listed = 0;
        for (char *tok = strtok(buf, " \n"); tok != NULL; tok = strtok(NULL, " \n")) {
            pid_t pid = (pid_t)atoi(tok);
            if (pid <= 0) continue;
            listed++;
            kill(pid, SIGKILL);
            while (waitpid(pid, NULL, 0) == -1 && errno == EINTR) {}
            (*running)++;
        }
        if (listed > 0) continue;
        /* nessun figlio elencato: raccoglie eventuali zombie rimasti, poi termina su ECHILD */
        pid_t p = waitpid(-1, NULL, WNOHANG);
        if (p > 0) { (*running)++; continue; }
        if (p == -1 && errno != EINTR) return;
        if (p == 0) { struct timespec t = { 0, 1000 * 1000 }; nanosleep(&t, NULL); }
    }
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: reaper <programma> [argomenti]\n");
        return 127;
    }
    const char *out_file = getenv("REAPER_OUT");
    if (out_file == NULL || out_file[0] != '/') {
        fprintf(stderr, "reaper: REAPER_OUT (percorso assoluto) mancante\n");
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
    long unwaited = 0, running = 0;
    /* Grazia: i discendenti che terminano da soli entro GRACE_MS sono "non attesi" (zombie od orfani). */
    struct timespec start, now, tick = { 0, 10 * 1000 * 1000 };
    clock_gettime(CLOCK_MONOTONIC, &start);
    for (;;) {
        pid_t p = waitpid(-1, NULL, WNOHANG);
        if (p > 0) { unwaited++; continue; }
        if (p == -1) {
            if (errno == EINTR) continue;
            break; /* ECHILD: nessun discendente rimasto */
        }
        clock_gettime(CLOCK_MONOTONIC, &now);
        long ms = (now.tv_sec - start.tv_sec) * 1000 + (now.tv_nsec - start.tv_nsec) / 1000000;
        if (ms >= GRACE_MS) { kill_remaining(&running); break; }
        nanosleep(&tick, NULL);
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
        len = snprintf(buf, sizeof buf, "{\"exitCode\":%s,\"signal\":%s,\"unwaited\":%ld,\"running\":%ld,\"nonce\":\"%.64s\"}\n",
                       exit_code, sig, unwaited, running, nonce);
    else
        len = snprintf(buf, sizeof buf, "{\"exitCode\":%s,\"signal\":%s,\"unwaited\":%ld,\"running\":%ld}\n", exit_code, sig, unwaited, running);

    /* Tutti i discendenti sono stati raccolti: nessuno può più sostituire il file tra unlink e open. */
    unlink(out_file);
    int fd = open(out_file, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0644);
    if (fd == -1 || write(fd, buf, (size_t)len) != len) perror("reaper: REAPER_OUT");
    if (fd != -1) close(fd);
    return rc;
}
