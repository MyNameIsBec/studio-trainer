/*
 * fdcheck.so (LD_PRELOAD, env FDCHECK_OUT): appende a FDCHECK_OUT
 *   "S <pid> <ppid> <exe>"  all'avvio di ogni programma (costruttore, exe = basename di /proc/self/exe)
 *   "F <pid> <ppid>"        nel figlio dopo ogni fork() (pthread_atfork)
 *   "<pid> <fd>"            all'uscita (distruttore) per ogni fd > 2 ancora aperto su una pipe
 * Solo syscall dirette: un'unica write() per riga (O_APPEND), niente buffer stdio duplicati dalla fork.
 */
#define _GNU_SOURCE
#include <dirent.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

static char out_path[4096];

static void append(const char *line, size_t len) {
    if (out_path[0] == '\0') return;
    /* O_NONBLOCK: una FIFO senza lettori dà ENXIO invece di bloccare; O_NOFOLLOW: niente symlink. */
    int fd = open(out_path, O_WRONLY | O_APPEND | O_CREAT | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK, 0644);
    if (fd == -1) return;
    ssize_t w = write(fd, line, len);
    (void)w;
    close(fd);
}

static void on_fork_child(void) {
    char line[64];
    int n = snprintf(line, sizeof line, "F %d %d\n", (int)getpid(), (int)getppid());
    append(line, (size_t)n);
}

__attribute__((constructor)) static void fdcheck_start(void) {
    const char *out = getenv("FDCHECK_OUT");
    if (out == NULL || strlen(out) >= sizeof out_path) return;
    strcpy(out_path, out); /* copiato: il programma può modificare l'ambiente */
    char exe[4096];
    ssize_t k = readlink("/proc/self/exe", exe, sizeof exe - 1);
    const char *base = "?";
    if (k > 0) {
        exe[k] = '\0';
        const char *slash = strrchr(exe, '/');
        base = slash ? slash + 1 : exe;
    }
    char line[512];
    int n = snprintf(line, sizeof line, "S %d %d %.255s\n", (int)getpid(), (int)getppid(), base);
    append(line, (size_t)n);
    pthread_atfork(NULL, NULL, on_fork_child);
}

__attribute__((destructor)) static void fdcheck_end(void) {
    if (out_path[0] == '\0') return;
    DIR *d = opendir("/proc/self/fd");
    if (d == NULL) return;
    int self = dirfd(d);
    struct dirent *e;
    while ((e = readdir(d)) != NULL) {
        char *end;
        long fd = strtol(e->d_name, &end, 10);
        if (*end != '\0' || end == e->d_name || fd <= 2 || fd == self) continue;
        char link[64], target[256];
        snprintf(link, sizeof link, "/proc/self/fd/%ld", fd);
        ssize_t k = readlink(link, target, sizeof target - 1);
        if (k <= 0) continue;
        target[k] = '\0';
        if (strncmp(target, "pipe:", 5) != 0) continue;
        char line[64];
        int n = snprintf(line, sizeof line, "%d %ld\n", (int)getpid(), fd);
        append(line, (size_t)n);
    }
    closedir(d);
}
