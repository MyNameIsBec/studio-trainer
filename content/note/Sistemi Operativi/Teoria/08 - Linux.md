# 08 - Linux

[[Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale|← 07 - Gestione della Memoria Virtuale]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|09 - Esecuzione Concorrente Asincrona →]]

**Capitolo PDF:** 8 (pp. 25–28)
**Argomenti:** storia di UNIX/Linux, kernel e software libero, installazione nativa e virtualizzata, shell bash, comandi di base, permessi (`chmod`, `chown`), wildcard.

---

## 8.1 Storia

- **UNIX**: prima versione rilasciata nel **1969** da **AT&T e Bell Laboratories**; usa un **kernel monolitico** ed è **software proprietario**.
- **Linux**: famiglia di sistemi operativi **Unix-like**, **open source** (il codice sorgente è liberamente disponibile per studio e modifica) e **multipiattaforma** (dai server di fascia alta ai computer desktop e ai sistemi embedded).
- Il **kernel** è stato scritto da **Linus Torvalds nel 1991** per supportare la (allora nuova) architettura **i386 a 32 bit**.
  - Nasce come risposta a **Minix** (scritto da Tanenbaum, struttura a microkernel); inizialmente ne integrava lo **spazio utente** (userspace).
  - In seguito è diventato indipendente e si è integrato con il sistema operativo **GNU** (acronimo ricorsivo di "GNU's Not Unix").
  - Evoluzione: terminal emulator, gestione del file system, kernel conforme allo standard **POSIX**.

## 8.2 Il Kernel e il Software Libero

- Il kernel Linux è il cuore delle distribuzioni **GNU/Linux** ed è distribuito con licenza **GNU GPLv2**.
- Ha un'architettura a **kernel monolitico**, a differenza della struttura a **microkernel** di Minix.
- Una **distribuzione GNU/Linux** è l'insieme di kernel Linux + strumenti GNU + gestore di pacchetti + ambiente desktop (es. Debian/Ubuntu, Fedora, Arch, openSUSE).
- **Software libero**: concede il permesso di **usare, copiare, studiare, modificare e ridistribuire** il codice. Deve essere reso disponibile insieme al **codice sorgente** (Open Source). "Libero" non significa necessariamente "gratuito" (free = libertà).
- **Copyleft**: licenza (come la **GPL**) che garantisce che l'opera e i suoi derivati rimangano liberi, impedendo ai redistributori di aggiungere ulteriori restrizioni.

| | UNIX | Linux |
|---|---|---|
| Anno | 1969 (AT&T, Bell Labs) | 1991 (Torvalds) |
| Licenza | proprietaria | GNU GPLv2, open source |
| Kernel | monolitico | monolitico (Minix, ispiratore, era microkernel) |

## 8.3 Installazione e Utilizzo

Esistono due tipi di installazione:

- **Nativa**: accesso diretto all'hardware, tramite partizionamento del disco o chiavetta USB.
- **Virtualizzata**:
  - **Host OS**: viene eseguito su un computer reale; ospita altri sistemi operativi.
  - **Guest OS**: viene eseguito in un ambiente virtuale; crede di essere eseguito su hardware reale.
  - **Virtual Machine (VM)**: insieme di file che costituiscono un sistema operativo guest.

La **Shell** è un **interprete di comandi** che permette l'interazione tra utente e sistema operativo. La più comune è **bash** (*Bourne Again Shell*), evoluzione di `/bin/sh`. Il prompt ha l'aspetto:

```
myusername@mymachinename:~ $
```

- `~` indica la **home directory**.
- `$` indica un **utente normale**; `#` indica l'**amministratore (root)**.

## 8.4 Comandi di Base

Comandi fondamentali citati nel PDF:

| Comando | Funzione |
|---|---|
| `ls` | mostra il contenuto di una cartella (`-a` tutti i file, `-l` formato lungo, `-h` leggibile) |
| `cd` | navigazione tra le directory del filesystem |
| `rm` | rimuove file o cartelle (`-f` forza, `-r` ricorsivo) |
| `mv` / `cp` | muove (o rinomina) / copia file e directory (`-r` per le directory) |
| `pwd` | stampa la directory corrente |

Altri comandi utili:

| Comando | Funzione |
|---|---|
| `mkdir` / `rmdir` | crea una directory / rimuove una directory vuota |
| `cat` | mostra il contenuto di un file |
| `less` / `more` | visualizza un file a pagine |
| `head` / `tail` | prime / ultime righe |
| `touch` | crea un file vuoto o aggiorna la data |
| `find` | cerca file nel file system |
| `grep` | cerca un pattern nel testo |
| `wc` | conta righe, parole, caratteri |
| `sort` / `uniq` | ordina righe / elimina righe duplicate adiacenti |
| `cut` / `tr` | estrae colonne / trasforma caratteri |
| `ps` / `kill` | mostra i processi / invia un segnale a un processo |
| `echo` | stampa testo/variabili |
| `date` | data e ora |
| `df` / `du` | spazio disco |
| `tar` | archivia/estrai archivi |
| `chmod` / `chown` | cambia permessi / proprietario e gruppo |

> Redirezione (`>`, `>>`, `<`), pipe (`|`, `tee`, `/dev/null`) e manuale (`man`) sono trattati in [[Sistemi Operativi/Teoria/12 - Linux Scripting|Linux Scripting]].

### Output di `ls` in dettaglio

Esempio nella shell (`ls`, `ls -a`, `ls -l`, `ls -hl`):

```
marco@mubuntu:~/Scrivania/demo$ ls
test  test1.txt  test2.txt
marco@mubuntu:~/Scrivania/demo$ ls -a
.  ..  test  test1.txt  test2.txt
marco@mubuntu:~/Scrivania/demo$ ls -l
totale 12
drwxr-xr-x 2 marco marco 4096 mar 11 14:50 test
-rw-r--r-- 1 marco marco   12 mar 11 14:49 test1.txt
-rw-r--r-- 1 marco marco    6 mar 11 14:50 test2.txt
marco@mubuntu:~/Scrivania/demo$ ls -hl
totale 12K
drwxr-xr-x 2 marco marco 4,0K mar 11 14:50 test
-rw-r--r-- 1 marco marco   12 mar 11 14:49 test1.txt
-rw-r--r-- 1 marco marco    6 mar 11 14:50 test2.txt
```

- `-a` include anche i file nascosti (quelli che iniziano con `.`, più `.` e `..`).
- `-h` mostra le dimensioni in formato leggibile (K, M, G).

Colonne di `ls -l` (da sinistra a destra):

1. **Tipo di file + permessi** (es. `drwxr-xr-x`).
2. **Link**: numero di collegamenti fisici al file/directory.
3. **Proprietario** (es. `marco`).
4. **Gruppo** (es. `marco`).
5. **Dimensione** in byte.
6. **Data e ora dell'ultima modifica** (es. `mar 11 14:50`).
7. **Nome del file**.

Il primo carattere indica il **tipo**:

| Carattere | Tipo |
|---|---|
| `-` | file regolare |
| `d` | directory |
| `b` | dispositivo a blocchi |
| `c` | dispositivo a caratteri |
| `l` | collegamento simbolico |
| `p` | named pipe |
| `s` | socket in dominio Unix |

I successivi nove caratteri sono tre terne `rwx` per **proprietario**, **gruppo**, **altri**: `r` = read (lettura), `w` = write (scrittura), `x` = execute (esecuzione; per le directory, "percorribile").

## 8.5 Permission

Esempi di permessi:

- `drwxr-xr-x`: directory leggibile, scrivibile e percorribile dal proprietario, leggibile e percorribile per il gruppo e per gli altri.
- `drwx------`: directory leggibile, scrivibile e percorribile dal proprietario, ma inaccessibile a tutti gli altri.
- `drwxrwxrwx`: directory leggibile, scrivibile e percorribile da tutti.
- `-rw-------`: file leggibile e scrivibile solo dal proprietario.
- `-rw-r--r--`: file leggibile da tutti, ma scrivibile solo dal proprietario.

### 8.5.1 chmod

`chmod` modifica **chi può fare cosa** su un file o una cartella.

```bash
chmod [options] [--] mode file1 [file2 ...]
```

Il modo simbolico è formato da:

- **Zero o più lettere che selezionano le classi**:
  - `u`: proprietario (user);
  - `g`: gruppo;
  - `o`: altri utenti;
  - nessuna lettera o `a`: tutte le classi.
- **Un carattere che indica l'operazione**:
  - `+`: **aggiunge** i permessi specificati alle classi selezionate; non rimuove quelli già concessi ma non specificati;
  - `=`: **imposta** esattamente i permessi specificati; rimuove quelli già concessi ma non specificati;
  - `-`: **rimuove** i permessi specificati dalle classi selezionate.

Esempi (forma simbolica):

```bash
chmod u=rwx,g=rx,o=x fileName
chmod o+rx fileName
chmod u=+rwx,go=- fileName
```

**Forma ottale**: ogni terna `rwx` vale 4 (r) + 2 (w) + 1 (x).

| Binario (rwx) | Decimale | Permessi |
|---|---|---|
| 111 | 7 | lettura, scrittura ed esecuzione |
| 110 | 6 | lettura e scrittura |
| 101 | 5 | lettura ed esecuzione |
| 100 | 4 | sola lettura |
| 011 | 3 | scrittura ed esecuzione |
| 010 | 2 | sola scrittura |
| 001 | 1 | sola esecuzione |
| 000 | 0 | nessuno |

```bash
chmod 734 fileName        # rwx -wx r--  (proprietario, gruppo, altri)
chmod -R 777 directoryName  # tutti i permessi a tutti, ricorsivo su tutta la directory
```

### 8.5.2 chown

`chown` cambia il **proprietario** (e/o il gruppo). Sintassi: `chown utente:gruppo file`.

```
# ls -l demo.txt
-rw-r--r-- 1 root root 0 Aug 31 05:48 demo.txt

# chown marco demo.txt            (cambia solo il proprietario)
# ls -l demo.txt
-rw-r--r-- 1 marco root 0 Aug 31 05:48 demo.txt

# chown marco:marco demo.txt      (proprietario e gruppo)
# ls -l demo.txt
-rw-r--r-- 1 marco marco 0 Aug 31 05:48 demo.txt

# chown :ftp demo.txt             (solo il gruppo)
# ls -l demo.txt
-rw-r--r-- 1 marco ftp 0 Aug 31 05:48 demo.txt
```

## 8.6 Wildcard

La shell di Linux è anche un interprete di **metacaratteri**. La shell **espande** i metacaratteri **prima** di passare l'input ai comandi.

| Wildcard | Descrizione |
|---|---|
| `*` | qualsiasi carattere, zero o più volte |
| `?` | un singolo carattere |
| `[]` | insieme di singoli caratteri, o intervallo se separati da un trattino |

Esempio:

```
user@ubuntuPC:/example$ ls
file1.txt file1.jpg file2.jpg file3.jpg file4.jpg
file5.jpg file6.jpg file7.jpg file8.jpg file9.jpg
file10.jpg file11.jpg file12.jpg
```

- `rm file1*.*`: elimina da `file10.jpg` a `file12.jpg`, `file1.txt` e `file1.jpg`.
- `rm file1?.jpg`: elimina da `file10.jpg` a `file12.jpg`, ma **non** `file1.jpg`.
- `rm file1[12].jpg`: elimina `file11.jpg` e `file12.jpg`, ma **non** `file10.jpg`.

## Riepilogo per l'esame

- Linux = kernel **monolitico** open source (GPLv2), standard POSIX, scritto da Torvalds nel 1991; Minix era a microkernel.
- **Software libero** = usare/copiare/studiare/modificare/ridistribuire (non necessariamente gratis); **copyleft** = i derivati restano liberi (GPL).
- Installazione **nativa** o **virtualizzata** (host OS, guest OS, VM).
- Shell **bash**: prompt `$` utente, `#` root, `~` home.
- Comandi essenziali: `ls`, `cd`, `cp`, `mv`, `rm`, `pwd`, `grep`, `find`, `ps`, `chmod`, `chown`.
- Permessi: tre terne `rwx` (u, g, o); ottale (r=4, w=2, x=1) e simbolico (`+`, `-`, `=`).
- `chown utente:gruppo file`.
- Wildcard: `*`, `?`, `[]`, espansi dalla shell.
- Per redirezione, pipe e `man` vedi [[Sistemi Operativi/Teoria/12 - Linux Scripting|Linux Scripting]].

## Autoverifica

1. Differenza tra kernel monolitico e microkernel (Linux vs Minix)?
2. Cosa significa software libero e copyleft? "Libero" è sinonimo di "gratuito"?
3. Come si leggono i permessi di `ls -l`? Quali sono le colonne dell'output?
4. Come si cambiano i permessi di un file? Cosa significa `chmod 734`?
5. Cosa sono host OS e guest OS? Che cos'è una VM?
6. Differenza tra `+`, `-` e `=` in `chmod` simbolico?
7. Come si cambia solo il gruppo di un file con `chown`?
8. Quali file elimina `rm file1?.jpg` nell'esempio del PDF? E `rm file1*.*`?
9. Cosa indica il primo carattere (`-`, `d`, `l`, `p`, ...) nell'output di `ls -l`?
