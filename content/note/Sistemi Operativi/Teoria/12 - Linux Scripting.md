# 12 - Linux Scripting

[[Sistemi Operativi/Teoria/11 - Programmazione Concorrente|← 11 - Programmazione Concorrente]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/13 - Scheduling del Processo|13 - Scheduling del Processo →]]

**Capitolo PDF:** 12 (pp. 43–55)
**Argomenti:** manuale `man`, metacaratteri della shell (commenti, variabili, backquote, apici), operatori (`;`, `&&`, `||`), redirect (`>`, `>>`, `<`, `2>`, `&>`), pipe, espressioni regolari e `grep`, `awk` (pattern/azione, `BEGIN`/`END`, `FS`, `OFS`, `RS`, `NF`, `NR`), scrittura di script bash (argomenti, test, `if`, `case`, `while`, `for`, funzioni).

Esercizi collegati: [[Sistemi Operativi/Esercizi/Esercizi - grep e awk|Esercizi grep e awk]], [[Sistemi Operativi/Esercizi/Esercizi - Scripting|Esercizi di scripting]], [[Sistemi Operativi/Esercizi/Simulazione Prova Finale|Simulazione prova finale]].

---

## Il manuale (`man`)

Il comando **`man`** è l'interfaccia principale per consultare la **documentazione integrata** del sistema.

- `man comando` mostra la pagina di manuale del comando.
- Sezioni principali:

| Sezione | Contenuto |
|---|---|
| 1 | comandi utente |
| 2 | system call del kernel |
| 3 | funzioni di libreria |
| 5 | formati di file e convenzioni |
| 8 | comandi di amministrazione |

- `man 2 sleep` cerca la voce `sleep` nella sezione 2 (system call); `man 3 sleep` la funzione di libreria.
- `man -k parola` cerca per **parola chiave** nelle pagine di manuale.

## 12.1 Metacaratteri della shell

- **`#`**: ciò che segue è considerato un **commento**.

```bash
#prova di commento
```

- **Variabili**: per **assegnare** un valore si usa `var=5` (senza spazi attorno a `=`); per **leggerlo** si usa `$var`. Per migliorare la leggibilità (o per delimitare il nome) si può scrivere `${var}`.

```bash
var=5
echo $var       # 5
echo ${var}     # 5
```

- **Backquote** `` ` ... ` `` (si ottiene con Alt+9+6 sulla tastiera del PDF): la shell **esegue i comandi** contenuti tra gli apici inversi e li **sostituisce con il loro output** (command substitution; equivalente a `$(...)`).

```bash
echo `date "+%Y-%m-%d"`     # 2020-04-06
echo `date "+%D"`           # 04/06/20
```

- **Apici singoli** `'...'`: la stringa contenuta **non viene interpretata** dalla shell.

```bash
echo 'date "+%D"'     # stampa: date "+%D"
echo 'date $var'      # stampa: date $var
```

- **Apici doppi** `"..."`: **solo alcuni metacaratteri** vengono interpretati (in particolare `$`, `\` e gli apici inversi).

## 12.2 Operatori

- **`;`** esegue più comandi **in sequenza**:

```bash
sleep 4; echo "Hello"
```

- **`&&`** esegue il comando successivo **solo se il precedente ha successo** (exit status 0):

```bash
mkdir a && cd a
```

- **`||`** esegue il comando successivo **solo se il precedente è fallito**:

```bash
(mv a.txt b.txt && echo 'fatto') || echo 'file inesistente'
```

## 12.3 Redirect

Di default i comandi Linux prendono l'input dalla **tastiera** (**standard input**, stdin) e mandano l'output e gli eventuali messaggi di errore sul **video** (**standard output**, stdout, e **standard error**, stderr).

- **`command > filename`**: memorizza l'output di `command` in `filename` (sovrascrive).

```bash
echo 'ciao' > a.txt
cat a.txt
```

- **`command >> filename`**: **aggiunge** l'output in coda al file (append).

```bash
ls -l >> a.txt
cat a.txt
```

- **`command < filename`**: l'input di `command` è letto dal file.

```bash
ls > a.txt
wc -l < a.txt      # stampa il numero di newline di a.txt, letto come stdin
```

- **Redirect di stdout e stderr** (esempio del PDF). Dato il programma `test.c`:

```c
#include <stdio.h>

int main() {
  printf("send to stdout\n");
  fprintf(stderr,"send to stderr\n");
  return 0;
}
```

```bash
$ gcc -o test test.c
$ ./test > out.txt 2> err.txt     # redirect di stdout e stderr su 2 file diversi
$ cat out.txt
send to stdout
$ cat err.txt
send to stderr

$ ./test &> both.txt              # redirect di stdout e stderr su uno stesso file
$ cat both.txt
send to stderr
send to stdout
```

(`2>` redirige lo stderr, descrittore 2; `&>` redirige sia stdout sia stderr. L'ordine delle due righe in `both.txt` può variare perché stdout è bufferizzato.)

- **`/dev/null`** scarta l'output (`comando > /dev/null 2>&1`); **`tee`** scrive sia su file sia su stdout (`comando | tee file.txt`).

## 12.4 Pipe

L'operatore **`|`** connette l'**output di un programma all'input di un altro**. Il flusso di esecuzione va da sinistra verso destra:

```bash
ls -l | less
```

equivale a:

```bash
ls -l > tmp
less < tmp
```

(ma senza file temporaneo: i due processi lavorano in parallelo.)

Esempi del PDF:

```bash
$ ls > elenco.txt                          # file contenente i nomi dei file nella dir corrente
$ ls >> elenco.txt                         # duplico i nomi appendendoli in coda
$ sort elenco.txt                          # ordine alfabetico
$ sort elenco.txt | uniq                   # ordino e rimuovo le ripetizioni

$ cat elenco.txt | head -2                 # mostro le prime due righe
$ cat elenco.txt | head -2 | tail -1       # ultima riga delle prime due
```

Altri esempi tipici:

```bash
ls -l | grep ".txt"
ps -e | grep bash
sort file.txt | uniq > out.txt
```

## 12.5 Grep: Global Regular Expression Print

Le **espressioni regolari** definiscono **pattern**: consentono di rappresentare insiemi di stringhe che possono essere descritte da un **automa a stati finiti**.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> S0
    S0 --> S0: a
    S0 --> S1: b
    S1 --> S1: b
    S1 --> S2: a
    S2 --> [*]
```

L'automa definisce le stringhe costituite da: **zero o più `a`**, seguite da **una o più `b`** e completate da **una `a`** (regex: `a*b+a`).

**`grep`** cerca dei pattern all'interno del file/stream specificato in input, **riga per riga**, e restituisce tutte le righe in cui la ricerca ha successo.

```bash
grep "pattern" file.txt
```

### Esempio con `heroes.txt`

Contenuto del file:

```
Catwoman
Batman
The Tick
Spider Man
Black Cat
Batgirl
Danger Girl
Wonder Woman
Luke Cage
The Punisher
Ant Man
Dead Girl
Aquaman
SCUD
Spider Woman
Blackbolt
Martian Manhunter
```

**`grep -i man heroes.txt`**: cerca riga per riga le occorrenze di `man` (una `m`, seguita da una `a`, seguita da una `n`) ignorando (`-i`) la differenza tra maiuscole e minuscole.

```
Catwoman
Batman
Spider Man
Wonder Woman
Ant Man
Aquaman
Spider Woman
Martian Manhunter
```

**`grep -v -i man heroes.txt`**: l'opzione `-v` **esclude** le righe che soddisfano il criterio; stampa tutte le righe tranne quelle che contengono `man`.

```
The Tick
Black Cat
Batgirl
Danger Girl
Luke Cage
The Punisher
Dead Girl
SCUD
Blackbolt
```

### Matching per posizione

- **`grep -E '^Bat' heroes.txt`**: `-E` specifica l'uso di una **regular expression estesa**; `^` indica il match **all'inizio della riga**. Si usano gli **apici** per impedire alla shell di interpretare ciò che sta tra essi.

```
Batman
Batgirl
```

- **`grep -E 'er$' heroes.txt`**: `$` indica il match **alla fine della riga**.

```
The Punisher
Martian Manhunter
```

### Tabella delle espressioni regolari

| Espressione | Significato |
|---|---|
| `.` | un qualsiasi carattere singolo |
| `^` | stringa vuota a **inizio** riga/stringa |
| `$` | stringa vuota a **fine** riga |
| `A` | la lettera maiuscola A |
| `a` | la lettera minuscola a |
| `\d` | una qualsiasi cifra |
| `\D` | un carattere che non è una cifra |
| `\w` | un carattere alfanumerico (sinonimo: `[:alnum:]`) |
| `[A-E]` | una tra A, B, C, D, E |
| `[^A-E]` | un carattere qualsiasi **tranne** A, B, C, D, E |
| `X?` | zero o una occorrenza di X |
| `X*` | zero o più X |
| `X+` | una o più X |
| `X{n}` | esattamente n X |
| `X{n,m}` | almeno n e non più di m X (se si omette m: almeno n) |
| `(abc\|def)+` | una sequenza di almeno un `abc` o `def` |
| `[abc]` | uno tra a, b, c |
| `[a-z]` | un carattere nell'intervallo |

> **Attenzione (non nel PDF, verificato con GNU grep 3.12):** `\d` e `\D` **non** funzionano con `grep` né con `grep -E`: usare `[0-9]` e `[^0-9]` (oppure `grep -P`). `\w` comprende anche `_`. `-c` conta le **righe** che corrispondono, non le singole occorrenze.

### Tutte le opzioni di `grep`

| Opzione | Effetto |
|---|---|
| `-i` | ignora maiuscole/minuscole |
| `-v` | mostra le righe che **non** corrispondono |
| `-c` | invece delle righe, restituisce il **numero** di corrispondenze |
| `-x` | restituisce solo corrispondenze **esatte** (riga intera) |
| `-E` | interpreta il pattern come **espressione regolare estesa** |
| `-F` | interpreta il pattern come lista di stringhe **fisse** (newline, punti ecc. inclusi) |
| `-f` | legge i pattern da un file |
| `-H` | stampa il nome del file con ogni corrispondenza |
| `-m n` | smette di leggere dopo `n` corrispondenze |
| `-n` | stampa il **numero di riga** delle corrispondenze |
| `-q` | non stampa nulla, ma esce con stato 0 se c'è almeno una corrispondenza (si controlla con `echo $?`) |
| `-A n` | stampa `n` righe **dopo** la corrispondenza |
| `-B n` | stampa `n` righe **prima** della corrispondenza |
| `-o` | stampa **solo la parte** di riga che corrisponde |
| `-e` | cerca letteralmente e protegge pattern che iniziano con un trattino |
| `-w` | trova corrispondenze circondate da spazi (**parola intera**) |
| `--color` | colora l'output corrispondente |
| `--help` | mostra un aiuto |
| `-V` | mostra la versione di grep |
| `-l` | elenca solo i nomi dei file (non nel PDF, uso comune) |
| `-r` | ricerca ricorsiva (non nel PDF, uso comune) |

### Esempi con `file.csv`

Contenuto di `file.csv`:

```
Lettera,Nomi,Cose,Citta
B,Bartolomeo,Brocca,Bari
E,Ermenegilda,Elicottero,Empoli
D,Damianodeimaneskin,Dado,Domodossola
Z,Zorro,Zaino,Zanzibar
O,Otto,Oscilloscopio
```

Selezionare solo le **prime 3 colonne** (tre gruppi "caratteri non virgola seguiti da virgola" a inizio riga):

```bash
cat file.csv | grep -o -E '^([^,]+,){3}'
```
```
Lettera,Nomi,Cose,
B,Bartolomeo,Brocca,
E,Ermenegilda,Elicottero,
D,Damianodeimaneskin,Dado,
Z,Zorro,Zaino,
```

Stessa cosa **eliminando l'ultima virgola** (due gruppi con virgola, più un terzo campo senza):

```bash
cat file.csv | grep -o -E '^([^,]+,){2}([^,]+)'
```
```
Lettera,Nomi,Cose
B,Bartolomeo,Brocca
E,Ermenegilda,Elicottero
D,Damianodeimaneskin,Dado
Z,Zorro,Zaino
O,Otto,Oscilloscopio
```

Selezionare **solo la colonna desiderata** (la terza): si concatena un secondo `grep -o` che prende l'ultimo campo (`[^,]+$`):

```bash
cat file.csv | grep -o -E '^([^,]+,){2}([^,]+)' | grep -o -E '[^,]+$'
```
```
Cose
Brocca
Elicottero
Dado
Zaino
Oscilloscopio
```

### Esempi con `ls -la`

Lista dettagliata di file e cartelle di una directory:

```
total 4
drwx------ 1 501 dialout 224 May 20 09:56 .
drwx------ 1 501 dialout 320 May 19 10:05 ..
-rw------- 1 501 dialout 153 Apr  4  2022 demo.txt
-rw------- 1 501 dialout 209 Apr  4  2022 file2.txt
-rw-r--r-- 1 501 dialout 165 May 20 09:56 file.csv
-rw------- 1 501 dialout 167 Apr  4  2022 file.txt
-rw------- 1 501 dialout 173 Apr  4  2022 heroes.txt
```

Selezionare i **file che iniziano con `-`** (file normali) in cui i permessi di **Proprietario e Gruppo occupano esattamente 6 caratteri** in totale (dopo il `-` si prendono 2 gruppi da 3 caratteri qualsiasi):

```bash
ls -la | grep -E '^-(.{3}){2}'
```
(restituisce `demo.txt`, `file2.txt`, `file.csv`, `file.txt`, `heroes.txt`)

Selezionare i file normali in cui gli **altri utenti hanno il permesso di lettura (`r`)**:

```bash
ls -la | grep -E '^-(.{3}){2}r'
```
(restituisce solo `file.csv`, con permessi `-rw-r--r--`)

La prima parte si può scrivere in modo più compatto (`^-.{6}r`); poi si aggiunge un secondo `grep -o` che prende **tutto ciò che c'è dalla fine `$` fino allo spazio**, cioè l'**ultima colonna** (il nome del file):

```bash
ls -la | grep -E '^-.{6}r' | grep -o -E '[^ ]+$'
```
```
file.csv
```

### Esempi con i numeri

Cercare tutti i numeri da **12 a 19**, o da **20 a 99**, o da **100 a infinito**:

```bash
grep -E '^(1[2-9]|[2-9][0-9]|[1-9][0-9]{2,})$'
```

Input provato: `12`, `20`, `100`, `200`, `1000`, `10000`, `100000` (tutti corrispondono).

Cercare i numeri da **0 a 9**, o da **10 a 99**, o da **100 a 199**, o da **200 a 249**, o da **250 a 255** (un byte di un indirizzo IPv4):

```bash
grep -E '^([0-9]|[1-9][0-9]|1[0-9]{2}|2([0-4][0-9]|5[0-5]))$'
```

Input provato: `255`, `256`, `249`, `199` (corrispondono 255, 249, 199; **256 no**).

Cercare ed estrarre da un testo tutti gli **indirizzi IPv4 validi** (o stringhe con la stessa struttura numerica), a patto che la variabile `$validnum` sia stata definita con la regex corretta per un numero da 0 a 255:

```bash
validnum='([0-9]|[1-9][0-9]|1[0-9]{2}|2([0-4][0-9]|5[0-5]))'
grep -o -w -E "($validnum\.){3}$validnum"
```

Esempio di input/output:

```
5.7.6.888                                    (nessun match: 888 non è valido)
5.6.7.8                                      -> 5.6.7.8
5.6.7.8,                                     -> 5.6.7.8
Rilevata connessione anomala (10.10.10.10)   -> 10.10.10.10
```

Altro esempio: da un elenco (`Cane`, `Elefante`, `Gatto`, `pollo`) si vogliono **tutte le parole che iniziano con una lettera maiuscola seguita solo da minuscole**:

```bash
grep -E -x '[A-Z][a-z]+' file3.txt
```
```
Cane
Elefante
Gatto
```

(`pollo` è escluso perché inizia con la minuscola.)

## 12.6 AWK

**AWK** consente di individuare **pattern** all'interno di file/stream e di **modificarne i contenuti**. Permette di definire delle **action** da effettuare quando viene individuato un pattern. Come `grep` opera **per righe** di input; ogni riga è processata come un insieme di **campi** separati da spazio, oppure da un **field separator `FS`** che si può specificare con `-F`.

```bash
awk 'pattern {action}' source
```

- `$0` = riga intera; `$1`, `$2`, ... = campi (**awk conta da 1, non da 0**); `$NF` = **ultimo campo**; `NF` = numero di campi; `NR` = **Number of Record** (numero di riga corrente).
- `print` è l'azione di default; il pattern è facoltativo.
- Il pattern speciale **`BEGIN`** viene eseguito **all'inizio**, **`END`** **alla fine**.

### Esempio con `file4.txt`

```
Stewart
Christina
- 441
<a href="https://www.google.com">Google</a>
Jill
54r4h
Shazbot123
lll
221
Item 1, Item 2, Item 3
TABS TABS TABS
23.44.124.67
172.16.23.1
```

Stampare tutte le righe che contengono una **lettera maiuscola** (`$0` è il contenuto dell'intera riga):

```bash
awk '/[A-Z]/ {print "Ho visto una maiuscola nella riga: " $0}' file4.txt
```
```
Ho visto una maiuscola nella riga: Stewart
Ho visto una maiuscola nella riga: Christina
Ho visto una maiuscola nella riga: <a href="https://www.google.com">Google</a>
Ho visto una maiuscola nella riga: Jill
Ho visto una maiuscola nella riga: Shazbot123
Ho visto una maiuscola nella riga: Item 1, Item 2, Item 3
Ho visto una maiuscola nella riga: TABS TABS TABS
```

Per sapere **quante** sono le righe serve un **contatore**: in `BEGIN` lo si inizializza, in `END` lo si stampa:

```bash
awk 'BEGIN{ count=0 } /[A-Z]/ {count++; print "Ho visto una maiuscola nella riga: " $0} END{print count}' file4.txt
```

(stesso output di prima, più l'ultima riga: `7`).

### Esempio con `/etc/passwd`

Il file `/etc/passwd` contiene l'elenco degli utenti del sistema; ogni riga è un utente, con campi separati da due punti (`:`):

```
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
bin:x:2:2:bin:/bin:/usr/sbin/nologin
...
arti:x:1000:1000:,,,:/home/arti:/bin/bash
```

Vogliamo il **nome utente** di tutti quelli la cui shell è `/bin/sh`, `/bin/bash` o `/bin/zsh`:

```bash
cat /etc/passwd | awk -F : '/bin\/(ba|z)?sh/ {print $1}'
```
```
root
arti
```

- `-F :` indica il **delimitatore** da usare per dividere la riga in colonne (campi).
- AWK inizia a contare da **1**: `$1` è la prima colonna, `$2` la seconda...; `$0` include tutta la riga.
- Si usa il **backslash** (`\/`) per non confondere awk, perché usa `/` per aprire e chiudere la regex.
- Il punto di domanda `?` significa **opzionale** (`ba`, `z` o niente prima di `sh`).

### Esempio con `ls -l` e `$NF`

Un esempio già visto con grep, che con awk diventa molto più semplice:

```bash
ls -l | awk '/^-...r/ {print $NF}'
```

Si stampa il **nome del file** (ultima colonna, `$NF`) per le righe di tipo file regolare con il permesso `r` nella prima posizione dei permessi del gruppo. `$NF` rappresenta l'**ultimo campo** (l'ultima colonna) della riga corrente. Output dell'esempio: `file..`, `file3.txt`, `brutto`, `file.csv`, `script.awk`.

### Esempio con la matrice

Matrice in `matrix.txt`:

```
1 2 3
4 5 6
7 8 9
```

```bash
awk 'BEGIN {i=1} 1 {print $i ; i++}' matrix.txt
```
```
1
5
9
```

- In `BEGIN` si inizializza la variabile `i`.
- In AWK un'**espressione numerica diversa da 0 è considerata vera**: il pattern `1` dice che l'azione tra graffe va eseguita per **ogni singola riga** di `matrix.txt`.
- L'azione stampa `$i` (campo numero `i`) e poi incrementa `i` con `i++`: si ottiene la **diagonale**.

Se nella matrice al posto degli spazi si usano le **virgole** si può impostare `FS=","` nel `BEGIN` (identico a `-F`): indica quale carattere divide le righe in colonne.

Altro esempio, con la matrice `1,2,3 / 4,5,6 / 7,8,9 / 10,11,12`:

```bash
awk -F , '1 {print $1 $3}' matrix.txt
```
```
13
46
79
1012
```
```bash
awk -F , '1 {print $1, $3}' matrix.txt
```
```
1 3
4 6
7 9
10 12
```

Differenza **con o senza la `,`** nel `print`: senza virgola awk stampa i valori attaccati; con la virgola li separa con uno spazio.

### `OFS`: output field separator

**`OFS`** dice come **unire le colonne quando le stampa**. Di default è uno spazio.

```bash
awk -F , 'BEGIN {OFS=", "} 1 {print $1, $3}' matrix.txt
```
```
1, 3
4, 6
7, 9
10, 12
```

### Riordinare i campi di `persone.csv`

Lista di persone con nome, cognome ed email:

```
Mario, Rossi, mario.rossi@unipa.it
Luca, Bianchi, l.bianchi@polito.it
Dario, Verdi, verdi.dario@gmail.co.uk
```

Si vuole cambiare pattern: prima **cognome e nome separati da spazio**, poi una virgola, infine l'**email**:

```bash
awk -F , 'BEGIN {OFS=","} 1 {print $2 " " $1, $3}' persone.csv
```
```
Rossi Mario, mario.rossi@unipa.it
Bianchi Luca, l.bianchi@polito.it
Verdi Dario, verdi.dario@gmail.co.uk
```

### `RS`: record separator

Si consideri un file in cui ogni persona occupa **più righe**, separate da `---`:

```
Nome;Cognome
Email
---
Nome2
Cognome2
Email@unipa.it
---
Nome3
Cognome3
Email3
```

Di default awk vede **ogni riga come un record a sé**, e non le prime tre righe come "primo nome", le altre tre come "Nome2" ecc. Interviene **`RS`** (Record Separator), che divide il file in **tre grandi blocchi (record)**. Poiché tra nome e cognome del primo blocco c'è un `;`, bisogna scrivere in `FS` sia `;` sia il newline: `FS="[;\n]"`, così ogni volta che trova un `;` o un a-capo lo separa in una colonna.

```bash
awk 'BEGIN {RS="---\n"; OFS=","; FS="[;\n]"} /./ {print $1, $2, $3}' persone.txt
```
```
Nome,Cognome,Email
Nome2,Cognome2,Email@unipa.it
Nome3,Cognome3,Email3
```

### Media dei voti

Lista di persone con voti (4° campo):

```
Mario, Rossi, mario.rossi@unipa.it, 10
Luca, Bianchi, l.bianchi@polito.it, 20
Dario, Lo Verde, verdi.dario@gmail.co.uk, 30
Nome, Ippolito, indirizzo@email.com, 40
```

Calcolo della media (si accumulano conteggio e somma, poi si stampa in `END`):

```bash
awk -F , 'BEGIN {count=0; sum=0} /./ {count++; sum+=$4} END {print "Media: " sum/count}' persone.csv
```
```
Media: 25
```

### Totale dei byte dei file (escluse le cartelle)

Si vuole il totale dei byte dei file della directory corrente **senza contare le cartelle**. Con `ls -l | awk '/./ {print $0}'` si stampano tutte le righe (la prima, `total ...`, ha `NR==1`). Poi si aggiunge la somma del 5° campo (dimensione) solo per le righe che **non** iniziano con `d`:

```bash
ls -l | awk '/./ {if (NR==5) { print $0 } ; if ($1 !~ /^d/) {sum+=$5}} END {print "Total used memory " sum}'
```
```
-rw-r--r-- 1 501 dialout  58 May 20 10:58 file3.txt
Total used memory 1445
```

- La condizione dell'**`if`** si scrive **tra parentesi tonde `( )`** e ciò che si deve eseguire se è vera **tra graffe `{ }`**.
- **`!~`** significa **"non corrisponde a"** (diverso da, per le regex): `$1 !~ /^d/` = il primo campo non inizia con `d`.
- **`NR`** sta per **Number of Record**: con `NR==5` si verifica che la riga corrente sia la quinta, quindi finché non si è alla quinta riga non si stampa nulla.

## Approfondimenti (non nel PDF)

### Redirezione e utilità

- `/dev/null` scarta l'output; `tee` duplica l'output su file e stdout; `ps -e | grep bash` è un uso tipico di pipe.

### Espressioni regolari: simboli di base

| Simbolo | Significato |
|---|---|
| `^` | inizio riga |
| `$` | fine riga |
| `.` | qualsiasi carattere |
| `*` | zero o più ripetizioni |
| `+` | una o più ripetizioni |
| `?` | zero o una |
| `[abc]` | uno tra a, b, c |
| `[^abc]` | qualsiasi tranne a, b, c |
| `[a-z]` | intervallo |
| `(a\|b)` | a oppure b (con `-E`) |
| `{n,m}` | da n a m ripetizioni (con `-E`) |

### Altri esempi di `grep`

```bash
grep -i "man" heroes.txt
grep -v -i "man" heroes.txt
grep -E '^Bat' heroes.txt        # righe che iniziano con Bat
grep -E 'er$' heroes.txt         # righe che finiscono con er
grep -E '^$' heroes.txt          # righe vuote
grep -E -i '^(bat|cat)' heroes.txt
grep -E '^[A-Z]at' heroes.txt
grep -E -i '[^b]at' heroes.txt
grep -n -E '[0-9]{1,3}(\.[0-9]{1,3}){3}' file.txt   # indirizzi IP
```

### Altri esempi di `awk`

```bash
awk '{print}' file.txt              # stampa tutto
awk '{print $1}' file.txt           # primo campo
awk -F , '{print $1}' file.csv      # primo campo con separatore virgola
awk -F , '{print $1, $3}' file.csv  # primo e terzo campo
awk -F , '{print $NF}' file.csv     # ultimo campo
awk '/^d/'                          # righe che iniziano con d
awk '$5 > 100 {print $9}'           # condizione su un campo
awk '$7 ~ /^A/ {print $9}'          # match su un campo
awk '$7 ~ /^A/ && $1 ~ /^-/ {print $NF}'
```

`BEGIN` ed `END` su più righe:

```bash
awk 'BEGIN { print "Inizio" }
     { count++ }
     END { print "Righe:", count }' file.txt
```

Variabili passate da shell:

```bash
awk -v t="$soglia" '$5 > t { print $9 }' file.txt
```

### Creare ed eseguire uno script bash

- Prima riga: **shebang** che indica l'interprete.

```bash
#!/bin/bash
```

- `#` introduce un commento.
- Rendere eseguibile ed eseguire:

```bash
chmod +x script.sh
./script.sh
```

- Si può eseguire senza `./` solo se la directory è nel `PATH`.

### Argomenti e variabili speciali

| Variabile | Significato |
|---|---|
| `$0` | nome dello script |
| `$1 … $9` | argomenti posizionali |
| `$#` | numero di argomenti |
| `$@` | tutti gli argomenti (separati) |
| `$*` | tutti gli argomenti (un'unica stringa) |
| `$?` | stato dell'ultimo comando (0 = successo) |
| `$$` | PID dello script |

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 pattern directory"
    exit 1
fi
echo "Primo argomento: $1"
```

### Operatori di test

| Test | Significato |
|---|---|
| `-e file` | esiste |
| `-f file` | è un file regolare |
| `-d dir` | è una directory |
| `-r/-w/-x` | leggibile/scrivibile/eseguibile |
| `-z string` | stringa vuota |
| `-n string` | stringa non vuota |
| `-eq`, `-ne`, `-lt`, `-le`, `-gt`, `-ge` | confronti numerici |
| `=`, `!=` | confronti tra stringhe |

### Strutture di controllo

`if`:

```bash
if [ "$x" -gt 10 ]; then
    echo "grande"
elif [ "$x" -eq 10 ]; then
    echo "uguale"
else
    echo "piccolo"
fi
```

`case`:

```bash
case "$1" in
    start)  echo "avvio" ;;
    stop)   echo "stop" ;;
    *)      echo "uso: $0 {start|stop}" ;;
esac
```

`while`:

```bash
i=0
while [ $i -lt 5 ]; do
    echo $i
    i=$((i + 1))
done
```

`for`:

```bash
for file in *.txt; do
    echo "File: $file"
done

for arg in "$@"; do
    echo "$arg"
done
```

Funzioni:

```bash
saluta() {
    echo "Ciao, $1"
}

saluta "Mondo"
```

### Script tipici d'esame

Contare occorrenze in file `.txt`:

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 pattern directory"; exit 1
fi
if [ ! -d "$2" ]; then
    echo "Errore: $2 non è una directory"; exit 1
fi

for file in "$2"/*.txt; do
    [ -f "$file" ] || continue
    count=$(grep -c "$1" "$file")
    if [ "$count" -gt 0 ]; then
        echo "$file: $count match(es)"
    fi
done
```

Filtrare righe `chiave=valore` con valore positivo:

```bash
#!/bin/bash
awk -F '=' '
    ($0 !~ /^$/) && ($0 !~ /^#/) && $2 > 0 { print $1 ":" $2 }
' "$1"
```

Contare righe ERROR:

```bash
#!/bin/bash
grep -i "ERROR" "$1" | awk '
    { print $0; count++ }
    END { print "Totale righe ERROR:", count }
' > error_count.txt
```

## Riepilogo per l'esame

- `man` (sezioni 1, 2, 3, 5, 8; `man -k`).
- Metacaratteri: `#`, `var=5` / `$var` / `${var}`, backquote (command substitution), `'...'` (nessuna interpretazione), `"..."` (interpreta `$`, `\`, backquote).
- Operatori: `;` sequenza, `&&` solo se successo, `||` solo se fallimento.
- Redirect: `>`, `>>`, `<`, `2>`, `&>`; pipe `|` (output di sinistra = input di destra); `tee`, `/dev/null`.
- `grep`: opzioni `-i`, `-v`, `-n`, `-c`, `-E`, `-o`, `-w`, `-x`, `-A/-B`; regex con `^`, `$`, `.`, `[]`, `{n,m}`, `|`, `+`, `?`, `*`.
- `awk 'pattern {azione}'`: `$0`, `$1…$NF`, `NF`, `NR`; `BEGIN`/`END`; `-F`/`FS`, `OFS`, `RS`; `if (cond) {…}`; `~` e `!~`.
- Script: shebang, `chmod +x`, argomenti `$1…`, `$#`, `$@`, `$?`; test `-f`, `-d`, `-eq`, `-gt`, `=`; `if`, `case`, `while`, `for`, funzioni.

## Autoverifica

1. Differenza tra `grep -c` e `grep -n`?
2. Cosa rappresentano `$0`, `$1` e `$NF` in awk?
3. Come si cambia il separatore di campo in awk?
4. A cosa serve `BEGIN`/`END`?
5. Come si rende eseguibile uno script?
6. Differenza tra `$@` e `$*`?
7. Scrivi uno script che conta le righe di un file che contengono "error".
8. Che differenza c'è tra apici singoli, doppi e backquote?
9. Cosa fanno `;`, `&&` e `||`? Come si redirigono stdout e stderr su file diversi?
10. Scrivi una regex per i numeri da 0 a 255.
11. Cosa sono `OFS`, `RS` e `NR` in awk? Perché il pattern `1` esegue l'azione per ogni riga?
12. Come si calcola la media di una colonna con awk? Come si sommano i byte dei soli file (non cartelle) di `ls -l`?
