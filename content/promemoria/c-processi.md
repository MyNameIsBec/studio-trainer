# Processi e pipe in C

*Dalle note: Laboratorio § 3–8. Le firme di read, write e open sono quelle di man 2.*

## Chiamate

| Firma | Valore di ritorno |
|---|---|
| `pid_t fork(void)` | 0 nel figlio, PID del figlio nel padre, -1 errore |
| `int pipe(int fd[2])` | 0, -1 errore; `fd[0]` lettura, `fd[1]` scrittura |
| `ssize_t read(int fd, void *buf, size_t n)` | byte letti, 0 = EOF, -1 errore |
| `ssize_t write(int fd, const void *buf, size_t n)` | byte scritti, -1 errore |
| `int open(const char *path, int flags, mode_t mode)` | fd, -1 errore; `mode` serve con `O_CREAT` |
| `int dup2(int old, int new)` | `new`, -1 errore; `new` diventa una copia di `old` |
| `pid_t getpid(void)`, `pid_t getppid(void)` | il proprio PID, quello del padre |
| `pid_t waitpid(pid_t pid, int *stato, int opz)` | `wait(&stato)` = un figlio qualsiasi |
| `execl(path, arg0, …, NULL)`, `execlp(file, arg0, …, NULL)`, `execvp(file, argv)` | ritornano solo se falliscono |

Flag di `open`: `O_RDONLY`, `O_WRONLY`, `O_CREAT`, `O_TRUNC`, `O_APPEND`. Stato: `WEXITSTATUS(s)` vale solo se `WIFEXITED(s)`.

Leggere fino in fondo: `while ((n = read(fd[0], buf, sizeof buf)) > 0) …  /* 0 = EOF */`

## Pipe tra padre e figlio

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int fd[2];
    if (pipe(fd) == -1) { perror("pipe"); return 1; }
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); return 1; }
    if (pid == 0) {                          /* figlio: legge */
        close(fd[1]);
        char buf[100];
        ssize_t n = read(fd[0], buf, sizeof buf - 1);
        if (n <= 0) exit(1);
        buf[n] = '\0';                       /* read non lo aggiunge */
        buf[strcspn(buf, "\n")] = '\0';
        printf("ricevuto %s\n", buf);
        close(fd[0]);
        exit(0);
    }
    close(fd[0]);                            /* padre: scrive */
    const char *msg = "ciao\n";
    write(fd[1], msg, strlen(msg));
    close(fd[1]);                            /* EOF per il figlio */
    int stato;
    waitpid(pid, &stato, 0);
    if (WIFEXITED(stato)) printf("figlio uscito con %d\n", WEXITSTATUS(stato));
    return 0;
}
```

## Ridirezione ed exec

```c
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    if (fork() == 0) {                       /* come: ls > elenco.txt */
        int f = open("elenco.txt", O_WRONLY | O_CREAT | O_TRUNC, 0644);
        if (f == -1) { perror("open"); exit(1); }
        dup2(f, STDOUT_FILENO);
        close(f);
        execlp("ls", "ls", (char *)NULL);
        perror("execlp");
        exit(127);
    }
    wait(NULL);
    return 0;
}
```

## Errori tipici

- Non chiudere i lati inutili: chi legge non vede mai EOF finché resta aperto un `fd[1]`, anche il proprio.
- Figli non attesi (zombie): un `wait`/`waitpid` per ogni `fork`.
- Senza `exit` il figlio prosegue nel codice del padre.
- `printf` senza `\n` (o con stdout ridiretto) prima di `fork`/`exec`: usa `fflush(stdout)`.
- Pipe create dopo il `fork`: il figlio non le ha.
