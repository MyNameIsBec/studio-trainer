# Programmazione dei Processi in C

[[Sistemi Operativi/Teoria/03 - Processi|← 03 - Processi]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread →]]

**Riferimento:** Lezione 04
**Argomenti:** PID e gerarchia, `ps`, `system()`, `fork()`, `exec()`, `wait()`/`waitpid()`, `exit()`, zombie e orfani, file descriptor, pipe e ridirezione, segnali.

---

## 1. Processi in Linux

- Ogni processo ha un **PID** (process ID) univoco; ogni processo ha un padre, tranne `init`/`systemd` (PID 1).
- **`getpid()`** restituisce il PID del processo; **`getppid()`** quello del padre.

```c
#include <stdio.h>
#include <unistd.h>

int main(void) {
    printf("PID = %d\n", (int)getpid());
    printf("PPID = %d\n", (int)getppid());
    return 0;
}
```

- **`ps`** mostra i processi attivi:
  - `ps -e` → tutti i processi;
  - `ps -e -o pid,ppid,command` → sceglie le colonne.

## 2. Eseguire un comando: `system()`

```c
#include <stdlib.h>

int main(void) {
    int r = system("ls -l /");
    return r;
}
```

- `system()` esegue il comando tramite la shell (`/bin/sh`), quindi ha l'overhead di creare un processo shell.
- Per controllo più fine si usano **`fork`** + **`exec`**.

## 3. `fork()`

```c
#include <unistd.h>
pid_t pid = fork(void);
```

- Crea un **processo figlio**, copia esatta del padre.
- Padre e figlio continuano **dallo stesso punto** (dopo `fork`).
- Valori di ritorno:
  - **0** → nel figlio;
  - **PID del figlio** → nel padre;
  - **-1** → errore (nessun figlio creato, `errno` impostato).

- I due processi hanno **spazi di memoria separati**: al momento di `fork` il contenuto è identico, ma le modifiche di uno non influenzano l'altro (copy-on-write).
- Il figlio eredita le **copie dei file descriptor** aperti dal padre.
- Non eredita: memory lock, timer, utilizzo risorse (azzerato).

### Schema base

```c
#include <unistd.h>

int main(void) {
    pid_t pid = fork();
    if (pid == 0) {
        // codice del figlio
    } else if (pid > 0) {
        // codice del padre
    } else {
        // errore
    }
    return 0;
}
```

### Attenzione all'output

```c
printf("A\n");
fork();
printf("B\n");
```

- Con `\n` il buffer viene svuotato: si vede `A` una volta e `B` due volte (padre e figlio).
- Senza `\n`, il buffer può essere duplicato dal `fork` e produrre output ripetuto.

## 4. `exec()`

- Sostituisce l'immagine del processo corrente con un **nuovo programma**.
- Non crea un nuovo processo: il PID resta lo stesso.
- Famiglia: `execl`, `execv`, `execle`, `execve`, `execlp`, `execvp`.
- Se `exec` riesce, non ritorna; in caso di errore ritorna -1.

```c
execl("/bin/ls", "ls", "-l", NULL);
perror("exec");
```

## 5. `wait()` e `waitpid()`

```c
#include <sys/wait.h>
pid_t wait(int *status);
pid_t waitpid(pid_t pid, int *status, int options);
```

- **`wait`**: sospende il padre finché un figlio termina (o si ferma/riprende); restituisce il PID e scrive lo stato in `status`.
- **`waitpid`**: permette di scegliere quale figlio attendere:
  - `pid > 0` → quel PID;
  - `pid == -1` → qualsiasi figlio (equivale a `wait`);
  - `pid == 0` → figli dello stesso process group;
  - `pid < -1` → figli del process group `-pid`.
- Opzioni: `WNOHANG` (non bloccare), `WUNTRACED`, `WCONTINUED`.
- Macro utili: `WIFEXITED`, `WEXITSTATUS`, `WIFSIGNALED`, `WTERMSIG`.

## 6. Zombie e orfani

- **Zombie**: figlio terminato ma non ancora "raccolto" con `wait`. Il kernel conserva il minimo indispensabile (PID, stato) finché il padre non fa `wait`.
- **Orfano**: figlio il cui padre termina prima; viene adottato da `init`/`systemd`, che esegue `wait`.
- Regola pratica: **il padre deve sempre fare `wait`/`waitpid`** sui figli.

## 7. File descriptor

- Ogni processo ha una tabella di **file descriptor** (interi).
- Convenzioni:
  - `0` = standard input (`stdin`)
  - `1` = standard output (`stdout`)
  - `2` = standard error (`stderr`)
- `open`, `close`, `read`, `write`, `dup`, `dup2` operano sui descrittori.

## 8. Pipe e ridirezione

- **Pipe**: canale unidirezionale tra due processi (spesso padre e figlio).

```c
int fd[2];
pipe(fd);          // fd[0] lettura, fd[1] scrittura

if (fork() == 0) {
    close(fd[0]);
    dup2(fd[1], STDOUT_FILENO);  // stdout -> pipe
    close(fd[1]);
    execlp("ls", "ls", NULL);
    _exit(1);
} else {
    close(fd[1]);
    dup2(fd[0], STDIN_FILENO);   // stdin <- pipe
    close(fd[0]);
    execlp("wc", "wc", "-l", NULL);
}
```

- **`dup2(old, new)`** duplica `old` su `new`: è la base della ridirezione (`>`, `<`, `|`).
- Comandi equivalenti: `ls | wc -l`.

## 9. Segnali

- Notifiche asincrone: `SIGINT` (Ctrl-C), `SIGTERM`, `SIGKILL`, `SIGALRM`, `SIGCHLD`.
- `kill(pid, sig)` invia un segnale; `raise(sig)` lo invia a sé stessi; `alarm(n)` genera `SIGALRM` dopo n secondi.
- `signal(sig, handler)` o `sigaction` installano un handler.
- `SIGKILL` e `SIGSTOP` non possono essere catturati/ignorati.

```c
#include <signal.h>
#include <unistd.h>

void handler(int sig) { /* ... */ }

int main(void) {
    signal(SIGINT, handler);
    while (1) pause();
}
```

## 10. Riepilogo per l'esame

- `fork` duplica il processo; il figlio riceve 0, il padre il PID.
- `exec` sostituisce il programma mantenendo il PID.
- `wait`/`waitpid` raccolgono lo stato dei figli ed evitano gli zombie.
- `pipe` + `dup2` realizzano la comunicazione e la ridirezione.
- I segnali sono IPC asincrona; `SIGKILL` non è catturabile.

## 11. Autoverifica

1. Cosa restituisce `fork()` nel padre e nel figlio?
2. Perché padre e figlio non condividono le variabili dopo `fork`?
3. Differenza tra `wait` e `waitpid`?
4. Cosa sono zombie e orfani e come si evitano?
5. Come si realizza `ls | wc -l` in C?
6. Quali segnali non possono essere gestiti?
