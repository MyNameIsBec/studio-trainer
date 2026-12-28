# Statistica — Statistica Descrittiva con R

---

## 1. Introduzione a R

R è un linguaggio di programmazione ad altissimo livello, orientato soprattutto all'uso in statistica. Non è un semplice "pacchetto di statistica": è un vero linguaggio di programmazione molto avanzato, che può essere adattato ad ogni compito informatico.

Riferimenti: CRAN e R homepage — http://www.r-project.org/

### Le funzioni di aiuto

- `help.start()` — le informazioni di aiuto appaiono nel browser;
- `?mean` — anteporre `?` al comando su cui si vuole sapere di più;
- `help.search()` — cerca informazioni su comandi di cui non si conosce il nome o su gruppi di comandi.

```r
help.search("trigo")
?Trig
```

### Organizzazione del lavoro

È utile specificare la **directory di lavoro**: la cartella dove R salva i file relativi a quella sessione. Spesso uno stesso utente lavora a più progetti contemporaneamente, quindi conviene avere una directory per progetto.

- `getwd()` — restituisce il percorso dell'attuale directory di lavoro;
- `setwd("percorso")` — la cambia (oppure dal menù *File*).

**Cosa salva R nella directory di lavoro:**

- **Salva cronologia**: file ASCII `.Rhistory` con i codici digitati sul prompt, senza le "risposte" di R. Creato automaticamente alla chiusura (se la sessione viene salvata), oppure dal menù *File*;
- **Salva su file**: il classico file *log*, ovvero le istruzioni digitate insieme alle risposte del sistema;
- **Salva area di lavoro**: il *workspace* (`.Rdata`) con tutti gli oggetti dell'ambiente durante la sessione.

```r
a <- c(1:10)
save(a, file = "LaboratorioStat1.Rdata")   # salva solo alcuni oggetti
save.image()                                # salva l'intero workspace
load("LaboratorioStat1.Rdata")              # importa un workspace in sessione
```

**Procedura consigliata per le esercitazioni:**
1. Creare sul desktop una cartella `LabStat1`;
2. Salvarci dentro un file `.Rdata` da usare per tutte le esercitazioni;
3. Alla fine di ogni lezione salvare il relativo file `.Rhistory`;
4. Salvare il workspace che si riavvierà ad ogni esercitazione successiva.

### Lista e rimozione di oggetti: `ls()`, `rm()`

Le entità che R crea sono chiamate **oggetti**, memorizzati con opportuni nomi. I nomi possono contenere caratteri alfanumerici e il punto (`.`); non possono iniziare con un numero e non è bene che coincidano con nomi di funzioni o operatori.

```r
ls()              # elenco degli oggetti nel workspace
rm(x, y, z, xx)   # rimuove gli oggetti elencati
rm(list = ls())   # elimina TUTTI gli oggetti (pericoloso!)
ls()              # character(0) se il workspace è vuoto
```

**Routine di inizio esercitazione:** visualizzare la lista di oggetti → cancellare tutto (`rm(list=ls())`) → verificare che il workspace sia vuoto → salvare il workspace.

---

## 2. I vettori

Un vettore di dimensione $n$ è una **sequenza ordinata di $n$ numeri**: ad esempio $(2, 5, 9.5, -3)$ ha primo elemento $2$ e quarto elemento $-3$.

### Costruzione: `c()`, `seq()`, `rep()`

```r
x <- c(2, 5, 9.5, -3)     # elenco di valori
x1 <- c(1:10)             # sequenza 1..10
x2 <- c(x, x1)            # combinazione di oggetti già creati
x3 <- c(10:1, x, 2*x, 4:1)

seq(from, to, by, length.out = NULL, ...)
a <- seq(1, 1000, length = 10)    # 10 valori equispaziati da 1 a 1000
b <- seq(1, 1000, by = 100)       # da 1 a 1000 con passo 100

rep(x, times)
rep(2, times = 10)        # il numero 2 ripetuto 10 volte
rep(x, times = 3)         # x ripetuto 3 volte
rep(c(1, 3), times = 4)   # (1,3) ripetuto 4 volte
rep(c(1, 9), c(3, 1))     # 1 ripetuto 3 volte, 9 ripetuto 1 volta
```

### Elementi di un vettore

```r
x[2]           # secondo elemento
x[c(2, 4)]     # elementi in posizione 2 e 4
x[-c(1, 3)]    # esclude le posizioni 1 e 3
x[x > 0]       # elementi positivi
x[!(x <= 0)]   # esclude gli elementi non strettamente positivi
```

### `which()` e funzioni collegate

```r
which(x > 0)     # POSIZIONI degli elementi che soddisfano la condizione
which.min(x)     # posizione del minimo
which.max(x)     # posizione del massimo
min(x); max(x)   # VALORI minimo e massimo (da non confondere con which.min/max!)
length(x)        # dimensione del vettore
length(x[x > 0])
length(c(x, x1, x2, 3))
```

### Ordinare: `sort()` e `order()`

```r
sort(x)                        # in ordine crescente
sort(x, decreasing = TRUE)     # in ordine decrescente
x[order(x)]                    # equivalente a sort(x)
x[order(x, decreasing = TRUE)]

xx <- c(100, 15, 20, 21)
x[order(xx)]                   # ordina x secondo i valori di xx
```

`order()` è più utile di `sort()` quando si vuole ordinare un vettore rispetto a un altro vettore.

### Vettori non numerici

Gli elementi non numerici vanno inseriti tra `" "` o `' '`.

```r
v <- c("Laurea", "Diploma", "Media")
length(v)                 # ok
which(v == "Laurea")      # ok: which() richiede sempre una condizione
which(v == "Media")
# which.min(v)            # ERRORE: non applicabile a vettori non numerici
```

---

## 3. Le matrici

Una matrice è un **quadro di numeri** in cui ciascun elemento è univocamente individuato da una coppia di interi: l'indice di riga e quello di colonna.

```r
X <- matrix(1:10, nrow = 4, ncol = 3)   # ERRORE: 4×3 = 12 > 10
# R "ricicla" il vettore per completare la matrice e stampa un warning
```

### Costruzione: `cbind()`, `rbind()`, `diag()`

```r
cbind(1:2, c(1, -2), c(0, 9))   # dispone i tre vettori per colonna
rbind(1:2, c(1, -2), c(0, 9))   # li dispone per righe
diag(X)                          # estrae la diagonale principale
diag(1:3)                        # costruisce una matrice diagonale
```

### Selezione di elementi

```r
X <- matrix(1:10, ncol = 5)
X[, 1]          # prima colonna
X[2, ]          # seconda riga
X[3, 2]         # elemento in posizione [3,2]
X[, 4:5]        # solo le colonne 4 e 5
X[, -c(2, 4)]   # colonne 1, 3 e 5
```

### Funzioni utili sulle matrici

```r
dim(X)                             # dimensione (righe, colonne)
X <- matrix(1:4, 2, 2)
solve(X)                           # matrice inversa
t(X)                               # matrice trasposta
colnames(X) <- c("eta", "peso")    # nomi alle colonne
rownames(X) <- c("Giuseppe", "Giulia")   # nomi alle righe
```

---

## 4. Le liste

Una **lista** è una raccolta di altri oggetti, anche differenti tra loro, comprese altre liste. Si crea con `list()`; il numero degli oggetti che la costituiscono definisce la sua dimensione.

Le componenti di una lista si individuano con **doppie parentesi** `[[ ]]`; i singoli elementi delle componenti con semplici `[ ]`.

```r
lista <- list(matrix(1:9, nrow = 3), rep(0, 3), c("buono", "cattivo"))

length(lista)           # dimensione della lista (NON usare dim())
lista[[3]]              # terza componente
length(lista[[3]])      # dimensione della terza componente
lista[[2]] + 2          # operazione sulla seconda componente
lista[[1]][2, 2]        # dalla componente 1 estraiamo l'elemento [2,2]
```

### Ancora sulle liste

```r
lista[3]                # sotto-lista (conserva la struttura di lista!)
length(lista[3])
unlist(lista[3])        # rimuove la struttura di lista
length(unlist(lista[3]))

names(lista)            # NULL se la lista è stata creata senza nomi
names(lista) <- c("primo", "secondo", "terzo")

is.list(lista)          # TRUE
is.matrix(X)            # verifica se un oggetto è una matrice
is.vector(x)            # verifica se un oggetto è un vettore
```

---

## 5. Il dataframe

Il **dataframe** è forse l'oggetto più importante di R per la gestione e l'analisi dei dati: è la *matrice dei dati* in cui ad ogni **riga** corrisponde una **osservazione** e ad ogni **colonna** una **variabile**. Viene trattato come una lista: ogni elemento è una variabile statistica, quindi `length()` restituisce il numero di variabili e `names()` i loro nomi.

### Costruzione: `data.frame()`

```r
X.df <- data.frame(a = 1:4, sesso = c("M", "F", "F", "M"))
dim(X.df)                    # 4 casi, 2 variabili
X.df$eta <- c(2.5, 3, 5, 6.2)   # aggiunge una variabile con l'operatore $
```

### Selezione di una variabile (3 modi)

```r
X.df$sesso        # 1) nome della variabile + $
X.df[, "sesso"]   # 2) colonna mediante il nome
X.df[, 2]         # 3) colonna mediante il numero di colonna
```

### `attach()` e `detach()`

```r
attach(X.df)   # le variabili del dataframe diventano oggetti del workspace
sesso          # ora utilizzabile direttamente per nome
detach(X.df)   # rimuove le variabili dalla memoria
```

### Selezione di casi

```r
X.df[X.df$sesso == "M", "eta"]   # valori di eta per i maschi
X.df[X.df$eta <= 3, "sesso"]     # sesso di chi ha eta <= 3

subset(X.df, sesso == "M", eta)  # equivalenti con subset()
subset(X.df, eta <= 3, sesso)
```

### Operatori logici `&` e `|`

`&` = le condizioni si verificano *simultaneamente*; `|` = le condizioni si verificano *alternativamente*.

```r
X.df[X.df$eta <= 5 & X.df$eta > 3, "a"]               # 3 < eta <= 5
X.df[X.df$eta < 3 | X.df$eta > 5, c("a", "sesso")]    # eta < 3 oppure eta > 5
```

### Operatori relazionali

| Operatore | Significato |
|---|---|
| `<` | minore |
| `>` | maggiore |
| `<=` | minore o uguale |
| `>=` | maggiore o uguale |
| `==` | uguale |
| `!=` | diverso |

```r
4 > 3
c(1, 5, 3) < c(3, 1, 0)
```

Applicati a vettori o matrici restituiscono **vettori/matrici logici** (di soli `TRUE`/`FALSE`).

### Esercizio di riepilogo (parte 1)

1. Costruire una sequenza da 1 a 100 di passo 5;
2. Assegnare all'oggetto creato il nome `s1`;
3. Determinare la lunghezza dell'oggetto;
4. Costruire un vettore non numerico `s2` con "M" ripetuto 10 volte e "F" ripetuto 10 volte usando una singola istruzione;
5. Mettere insieme i due oggetti in una matrice chiamata `M1`;
6. Verificare che l'oggetto creato sia una matrice;
7. Costruire il dataframe `M1.df` con gli stessi vettori e dare alle colonne della matrice `M1` i nomi `eta` e `sesso`;
8. Selezionare le sole osservazioni con `eta <= 50`.

```r
s1 <- seq(1, 100, by = 5)
length(s1)
s2 <- rep(c("M", "F"), times = c(10, 10))
M1 <- cbind(s1, s2)
is.matrix(M1)
colnames(M1) <- c("eta", "sesso")
M1.df <- data.frame(eta = s1, sesso = s2)
M1.df[M1.df$eta <= 50, ]
```

### Esercizio R 1 (dai materiali del laboratorio)

1. Costruire una sequenza da 10 a 200 con passo 10;
2. Assegnare all'oggetto creato il nome `v1`;
3. Determinare la lunghezza dell'oggetto `v1`;
4. Costruire un nuovo vettore non numerico `v2` in cui compaia il carattere `"A"` ripetuto 8 volte e il carattere `"B"` ripetuto 12 volte, utilizzando un'unica istruzione;
5. Unire i due oggetti (`v1` e `v2`) in una matrice chiamata `M2`;
6. Verificare che l'oggetto creato sia una matrice;
7. Costruire il data frame `M2.df` con gli stessi vettori e dare alle colonne i nomi `punteggio` e `gruppo`;
8. Selezionare solo le osservazioni con `punteggio >= 50` e `punteggio <= 150`.

```r
# 1-3. Sequenza, assegnazione, lunghezza
v1 <- seq(10, 200, by = 10)
length(v1)                        # 20

# 4. Vettore non numerico con rep() (una sola istruzione)
v2 <- rep(c("A", "B"), times = c(8, 12))

# 5-6. Unione in matrice e verifica
M2 <- cbind(v1, v2)
is.matrix(M2)                     # TRUE

# 7. Data frame con nomi delle colonne
colnames(M2) <- c("punteggio", "gruppo")
M2.df <- data.frame(punteggio = v1, gruppo = v2)

# 8. Filtro sulle osservazioni (AND logico con &)
M2.df[M2.df$punteggio >= 50 & M2.df$punteggio <= 150, ]
```

**Nota:** per combinare due condizioni si usa `&` (e non `&&`, che valuta solo il primo elemento).

---

## 6. Lettura dati da file esterni

Prima di importare dati in R bisogna analizzare il tipo di file, verificando tre elementi:
1. l'**estensione** del file;
2. se la **prima riga** contiene i nomi delle variabili o no;
3. cosa **separa** gli elementi (virgole, punti e virgola, tabulazioni, ecc.).

Le funzioni base sono `read.csv()`, `read.delim()` e `read.table()`, usate per file `.csv`, `.tsv`, `.txt`.

### Argomenti principali

- `file`: il file da importare — il semplice nome se è nella directory di lavoro, altrimenti l'intero percorso;
- `header=TRUE`: la prima riga contiene i nomi delle variabili;
- `sep=""`: il separatore dei dati (es. `sep=","`, `sep=";"`, `sep="\t"`), tra virgolette;
- `na.strings="NA"`: come riconoscere i valori mancanti;
- `dec="."`: il carattere usato come separatore decimale;
- `nrows`: numero massimo di righe da leggere; `skip`: numero di righe iniziali da saltare;
- `row.names`: nomi particolari da dare alle osservazioni.

```r
Dati.df <- read.table(file = "c:/documenti/dati.txt",
                      header = TRUE, sep = "\t",
                      na.strings = "NA", dec = ".")
```

**Osservazioni sul path:**
- il percorso si scrive con `/` (come negli ambienti unix) oppure con `\\`;
- se il file è nella directory di lavoro basta `read.table("nomefile.txt")`;
- `read.table(file.choose())` apre una finestra di navigazione per selezionare il file senza scrivere il percorso.

### File `.csv`: `read.csv()` vs `read.csv2()`

- `read.csv()`: usa la **virgola** come separatore di campi e il **punto** come separatore decimale (standard internazionale, es. Stati Uniti);
- `read.csv2()`: usa il **punto e virgola** come separatore di campi e la **virgola** come separatore decimale (standard europeo).

```r
data <- read.csv("file.csv", header = TRUE)
data <- read.csv2("file.csv", header = TRUE)
```

---

## 7. Esportazione dati: `write.table()`

```r
write.table(nomedataframe, "path\\nomefile.txt")
dati <- iris
write.table(dati, "C:\\laboratorioR\\mieidati.txt")
write.table(dati, "mieidati.txt")   # nella cartella corrente
```

**Attenzione:** R non avverte se si sovrascrive un file esistente!

---

## 8. I pacchetti di R

Le funzioni di R sono organizzate in **pacchetti**, di tre tipologie:
- pacchetti automaticamente installati e automaticamente avviati;
- pacchetti automaticamente installati ma **non** avviati (da caricare con `library()`);
- pacchetti reperibili in rete (da installare).

```r
library()                              # elenco dei pacchetti installati
search()                               # pacchetti attualmente caricati
library(MASS)                          # carica il pacchetto MASS
detach("package:MASS")                 # rimuove il pacchetto dai caricati
install.packages("MASS", dependencies = TRUE)   # installa con le dipendenze
update.packages(ask = TRUE)            # aggiorna i pacchetti
```

Esempio: `?kde2d` restituisce `No documentation for 'kde2d'` finché il pacchetto `MASS` non è caricato; dopo `library(MASS)` l'help è disponibile.

### Lettura di file Excel

- `.xls`: formato binario, leggibile da tutte le versioni di Excel;
- `.xlsx`: formato XML, leggibile da Excel 2007 e successive (legge anche `.xls`);

Pacchetti utili: `readxl` (funzione `read_excel()`) e `openxlsx` (funzione `read.xlsx()`).

```r
install.packages("readxl")
library(readxl)
MySheet <- read_excel("ExcelFile.xls", sheet = 1)   # primo foglio

install.packages("openxlsx")
library(openxlsx)
mydata <- read.xlsx("XlsxFile.xlsx", sheet = 1)
```

---

## 9. Struttura del dataset: `class()`, `str()`, `head()`, `fix()`

- `class()` — dice se un oggetto è un vettore, una matrice, un dataframe, ecc.;
- `str()` — mostra le caratteristiche: classe, numero di osservazioni e di variabili, natura di ciascuna variabile;
- `head()` — mostra le prime 6 righe (di default) della matrice dei dati;
- `fix()` — apre una finestra tipo foglio Excel che permette di visualizzare (e modificare) l'intero dataset, utile per matrici di dati molto grandi.

```r
class(iris)        # "data.frame"
str(iris)
head(iris)
fix(iris)

a <- 1:15
M <- matrix(a, 3, 5)
L <- list(a, M)
DF <- iris
class(a); class(M); class(L); class(DF)
str(a); str(M); str(L); str(DF)
```

### Tipi di variabili: `mode()` e `length()`

Tutti gli oggetti di R hanno due attributi intrinseci: il **tipo** (`mode()`) e la **dimensione** (`length()`).

| Tipo | Contenuto | Esempio |
|---|---|---|
| `numeric` | numeri reali | `x <- c(1:10)` |
| `character` | stringhe o sequenze di caratteri | `x1 <- c("Alto", "Basso")` |
| `complex` | numeri complessi | `x2 <- 3.4i` |
| `logical` | valori `TRUE` o `FALSE` | `mode(1 > 3)`, `mode(3 == 4)` |

### Classificazione delle variabili

- **Variabili qualitative (mutabili):**
  - *Sconnesse* (su scala nominale);
  - *Ordinali*;
- **Variabili quantitative:**
  - *Scala di intervalli*;
  - *Scala di rapporti*.

---

## 10. I fattori

La funzione `factor()` trasforma i numeri in **etichette**, creando una variabile su scala nominale (categoriale).

```r
x <- c(1, 1, 2, 3, 1)     # vettore numerico
xx <- factor(x)           # variabile categoriale
xx[1] + xx[2]             # NA + warning: "senza senso per variabili factor"
```

Con l'argomento `labels` si danno nomi ai livelli (modalità):

```r
x <- factor(c(1, 1, 2, 3, 1),
            labels = c("gruppo1", "gruppo2", "gruppo3"))
x
# [1] gruppo1 gruppo1 gruppo2 gruppo3 gruppo1
# Levels: gruppo1 gruppo2 gruppo3
```

La funzione `levels()` applicata a un fattore restituisce l'elenco delle modalità (in ordine alfabetico) che il fattore può assumere:

```r
x <- factor(c("Alto", "Medio", "Medio", "Alto", "Basso", "Basso"))
levels(x)   # "Alto" "Basso" "Medio"
```

### Attenzioni sui livelli

1. **Modalità prevista ma non osservata**: va specificata con l'argomento `levels`, altrimenti non appare e l'analisi è ERRATA.
   ```r
   Capelli <- factor(c("castano", "castano", "nero", "nero",
                       "nero", "biondo", "castano"),
                     levels = c("castano", "nero", "biondo", "rosso"))
   levels(Capelli)   # "castano" "nero" "biondo" "rosso"
   ```
2. **Ordine dei livelli**: se i livelli sono definiti con `levels=`, `levels()` li restituisce nell'ordine specificato, non alfabetico.
3. **Livelli in numero inferiore ai valori osservati**: in corrispondenza del carattere mancante compare `NA`.
4. **Stessa modalità scritta in modo diverso** (es. "castano" e "Castano") genera un livello in più → ERRATO.

### Fattori ordinati

Per le variabili qualitative **ordinali** si specifica l'argomento `ordered=TRUE`, introducendo la relazione d'ordine tra le modalità:

```r
studio <- c("laurea", "licenza media", "licenza media",
            "licenza elementare", "laurea", "laurea")
studiofs <- factor(studio,
                   levels = c("licenza elementare", "licenza media", "laurea"),
                   ordered = TRUE)
studiofs
# Levels: licenza elementare < licenza media < laurea
```

### Esercizio di riepilogo (parte 3)

Importare il file `DatiStat1.txt`, poi:
- controllare la natura delle variabili;
- assegnare a un nuovo vettore `alt` la variabile Altezza;
- definire il grado di istruzione del padre e della madre come fattori ordinali;
- selezionare gli studenti provenienti dal Liceo Scientifico;
- selezionare gli studenti più bassi di 168 cm e identificarne la posizione nel database;
- selezionare gli studenti i cui genitori hanno entrambi grado di istruzione "Laurea".

---

## 11. Distribuzioni di frequenza

Osservata la variabile $V$, il primo passo è la **classificazione delle unità statistiche** secondo le modalità di $V$, per passare da $V$ alla sua distribuzione di frequenza.

### Frequenze assolute e relative

- **Frequenza assoluta** di $v_j$: $n_j$ = numero di unità statistiche che presentano la modalità $v_j$;
- **Frequenza relativa** di $v_j$: $f_j = \dfrac{n_j}{n}$ = numero di unità con modalità $v_j$ sul totale $n$ di unità statistiche.

**Proprietà:**
$$0 \le n_j \le n, \quad \sum_{j=1}^m n_j = n \qquad \quad 0 \le f_j \le 1, \quad \sum_{j=1}^m f_j = 1$$

### In R: `table()`

```r
x <- c(11.7, 14.1, 18.9, 20.2, 14.6)
freq.ass <- table(x)          # frequenze assolute
N <- sum(freq.ass)            # totale
freq.rel <- table(x) / N      # frequenze relative
```

### Categorizzazione di una variabile quantitativa

Quando i valori sono molti e distribuiti in un campo di variazione molto ampio (es. le età degli spettatori di un film), è utile **raggruppare i dati in classi**. L'operazione di categorizzazione trasforma una variabile quantitativa in una qualitativa **ordinale**:

1. *Categorizzazione*: suddivisione del dominio in classi;
2. *Classificazione*: delle unità statistiche secondo le modalità della variabile.

$$v_j = x_j^* \dashv x_{j+1}^* \quad \text{(classe } j)$$

I valori soglia $x_j^*$ sono contrassegnati da un asterisco perché non sono necessariamente valori osservati: sono scelti arbitrariamente dal dominio della variabile. **Le classi sono categorie ordinali.**

**Problemi della categorizzazione:**
- **Numero di classi**: più piccolo è $m$, maggiore è la perdita di informazione;
- **Scelta dei valori soglia** $x_1^*, \dots, x_{m+1}^*$;
- **Ampiezza delle classi**: uguale o diversa;
- **Chiusura degli intervalli**: le classi devono essere **esaustive** e **mutuamente esclusive**.

### In R: `cut()`

La funzione `cut()` suddivide in classi una variabile continua, definendo i valori limite con l'argomento `breaks`:

```r
eta <- c(2, 22, 55, 24, 15, 16, 18, 74, 65, 32, 54, 50)
eta.cat <- cut(eta, breaks = c(0, 10, 20, 60, 80),
               labels = c("bambino", "giovane", "adulto", "anziano"))
```

`cut()` divide il range in intervalli del tipo $]x_i, x_{i+1}]$ e ricodifica $x$ in base all'intervallo in cui cadono i suoi valori: il primo intervallo corrisponde al primo livello, e così via.

**L'argomento `breaks`:**
- se è un singolo numero $m$: divide il range in $m$ intervalli di uguale lunghezza;
- se è un vettore di valori: questi saranno i valori soglia; il numero di modalità del fattore risultante è pari al numero di elementi del vettore meno uno.

**Attenzione ai valori soglia:**
- se la categorizzazione non è esaustiva (valori soglia esterni errati), le osservazioni senza collocazione ricevono `NA`;
- di default gli intervalli sono aperti a sinistra e chiusi a destra (il valore soglia è incluso all'estremo destro);
- il primo valore soglia non è incluso a meno di `include.lowest=TRUE` (intervallo chiuso a entrambi gli estremi);
- con `right=FALSE` gli intervalli sono aperti a destra.

```r
data(women)
wfact <- cut(women$weight, 3)
table(wfact)
wfact <- cut(women$weight, 3, include.lowest = TRUE)
wfact <- cut(women$weight, 3, right = FALSE)
```

### Frequenze cumulate: `cumsum()`

La distribuzione di frequenze (relative) cumulate si calcola **solo per variabili con modalità ordinabili**. I dati vanno ordinati (crescente o decrescente non è di particolare rilievo: il verso conta solo in fase di lettura).

- **Frequenza cumulata assoluta** di $v_j$: $C_j = \sum_{h=1}^j n_h$ = unità con modalità $\le v_j$;
- **Frequenza cumulata relativa** di $v_j$: $F_j = \sum_{h=1}^j f_h$ = frazione di unità con modalità $\le v_j$ sul totale $n$.

```r
data <- c(11, 18, 19, 21, 29, 46)
cmsm <- cumsum(data)
plot(x = seq_len(length(cmsm)), y = cmsm, col = "red",
     xlab = "Vector", ylab = "Somma cumulata",
     main = "Curva delle cumulate")
```

### Tabella di frequenza completa ($n_i, f_i, N_i, F_i$)

La tabella riepilogativa che si costruisce all'esame raccoglie tutte e quattro le colonne di frequenze:

| Colonna | Nome | Significato |
|---|---|---|
| $n_i$ | frequenza assoluta | conteggio nella classe |
| $f_i$ | frequenza relativa | $n_i / n$ (proporzione) |
| $N_i$ | frequenza assoluta cumulata | $\sum_{h \le i} n_h$ |
| $F_i$ | frequenza relativa cumulata | $\sum_{h \le i} f_h$ |

In R si assembla con `cbind()`:

```r
y <- c(11.7, 14.1, 18.9, 20.2, 14.6, 17.3, 19.1)
classi <- cut(y, breaks = quantile(y, probs = c(0, .25, .5, .75, 1)),
              include.lowest = TRUE)
ni <- table(classi)          # frequenze assolute
fi <- prop.table(ni)         # frequenze relative
Ni <- cumsum(ni)             # frequenze assolute cumulate
Fi <- cumsum(fi)             # frequenze relative cumulate
tab_completa <- cbind(ni, fi, Ni, Fi)
print(tab_completa)
```

**Nota:** `Ni` e `Fi` hanno senso solo per classi **ordinate**; con variabili nominali si calcolano solo $n_i$ e $f_i$.

---

## 12. Misure di tendenza centrale

### Moda

Non esiste in R un metodo automatico per estrarre il valore modale: guardando un istogramma, un diagramma a barre o a torta è facile intuire quale sia la moda.

**Nota Bene:** la moda è un **valore tra le modalità** che la variabile può assumere!

```r
data(mtcars)
table(mtcars$gear)                      # 1) distribuzione di frequenza
max(table(mtcars$gear))                 # 2) massimo valore di frequenza
moda <- which(table(mtcars$gear) == max(table(mtcars$gear)))
table(mtcars$gear)[moda]                # 3) moda

# Funzione pronta all'uso (restituisce tutte le mode, se plurimodale)
f_moda <- \(x) { t <- table(x); names(t)[t == max(t)] }
f_moda(mtcars$gear)
```

**Nota:** `f_moda()` restituisce un vettore di modalità: se la lunghezza è > 1 la distribuzione è **plurimodale**.

**Eccezioni:**
- se la variabile è raggruppata in classi di **ampiezza diversa**, si usano le **densità di frequenza** anziché le frequenze assolute: la moda è il punto medio dell'intervallo con densità più elevata;
- se più valori hanno la stessa frequenza massima, tutti sono mode e la distribuzione è detta **plurimodale**.

### Mediana

La mediana è il valore che occupa la **posizione centrale** in un insieme ordinato di dati. È una misura **robusta**, in quanto poco influenzata dalla presenza di dati anomali.

Si ordinano le unità in senso crescente: $x_1, x_2, \dots, x_n$ diventa $x_{(1)}, x_{(2)}, \dots, x_{(n)}$ (con $x_{(1)}$ il più piccolo valore osservato e $x_{(n)}$ il più grande).

- Se $n$ è **dispari**: $Me = X_{((n+1)/2)}$ (posizione $\frac{n+1}{2}$-esima);
- Se $n$ è **pari**: $Me = \dfrac{X_{(n/2)} + X_{(n/2 + 1)}}{2}$ (semisomma delle posizioni $\frac{n}{2}$-esima e $\frac{n}{2}+1$-esima).

```r
dati_ordinati <- sort(mtcars$wt)
n <- length(dati_ordinati)
mediana <- dati_ordinati[(n + 1) / 2]                      # n dispari
mediana <- (dati_ordinati[n/2] + dati_ordinati[n/2 + 1]) / 2   # n pari
mediana <- median(mtcars$wt)   # gestisce automaticamente i due casi
```

### Quartili e quantili

Procedimento per un quantile di ordine $p$:
1. ordinare le $n$ osservazioni in ordine crescente;
2. indicare con $p$ l'ordine del quantile (es. $p = 0.25$ per il primo quartile);
3. calcolare $n \cdot p$:
   - se $n \cdot p$ è un numero **intero**: $k = n \cdot p$ e $Q_p(X) = \dfrac{X_k + X_{k+1}}{2}$;
   - se $n \cdot p$ **non** è intero: $k = \lfloor n \cdot p \rfloor + 1$ e $Q_p(X) = X_k$.

```r
wt_ordinato <- sort(mtcars$wt)
n <- length(wt_ordinato)
p <- 0.25
pos <- n * p
quantile_p <- (wt_ordinato[pos] + wt_ordinato[pos + 1]) / 2   # se pos è intero
quantile_p <- wt_ordinato[floor(pos) + 1]                     # se non lo è

quantile(x, probs = p)
quantili <- quantile(mtcars$wt, probs = c(0.25, 0.5, 0.75))
```

### Media aritmetica

$$\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i$$

```r
mean(mtcars$wt)
```

### Media aritmetica ponderata

Tiene conto della **distribuzione di frequenza** dei dati. È **assolutamente ERRATO** calcolare la media ignorando le frequenze (cioè `mean(Eta)`).

```r
Eta <- c(18, 19, 20, 21, 22, 23, 24, 25)
FreqAss <- c(6, 8, 2, 7, 7, 10, 9, 4)
n <- sum(FreqAss)
WM <- sum(Eta * FreqAss) / n
```

### Media per variabile divisa in classi

Si usano i **punti medi (centroidi)** delle classi e le rispettive frequenze assolute:

$$Media = \frac{\sum (x_i \cdot n_i)}{\sum n_i}$$

dove $x_i$ è il punto medio della classe e $n_i$ la frequenza assoluta.

```r
classi <- c(154.5, 164.5, 174.5, 184.5)
frequenze <- c(5, 10, 8, 4)
media <- sum(classi * frequenze) / sum(frequenze)
```

### Media condizionata

Media di una variabile calcolata in base a una **variabile di condizionamento**, con `tapply()`:

```r
altezza <- c(180, 175, 160, 165, 170, 158)
genere <- c("Maschio", "Maschio", "Femmina", "Femmina", "Maschio", "Femmina")
media_condizionata <- tapply(altezza, genere, mean)
```

### Media geometrica e media armonica

$$MG = \left( \prod_{i=1}^n x_i \right)^{1/n}$$

In un limite, la media geometrica può essere vista come la media potenziata di ordine $r$ quando $r \to 0$:
$$MG = \lim_{r \to 0} \left( \frac{1}{n} \sum_{i=1}^n x_i^r \right)^{1/r}$$

La media geometrica è particolarmente utile quando le variabili derivano da **prodotti o rapporti di valori lineari**: confronto di superfici o volumi, analisi di tassi di crescita o sopravvivenza.

$$MA = \frac{n}{\sum_{i=1}^n \frac{1}{x_i}}$$

La media armonica è utile quando si lavora con dati espressi come **rapporti di un totale costante** o in misure di tempi di reazione: fornisce una stima più corretta della tendenza centrale per distribuzioni in cui devono essere usati gli inversi.

```r
a <- c(10, 2, 19, 24, 6, 23, 47, 24, 54, 77)
Ma <- 1 / mean(1 / a)       # media armonica
n <- length(a)
Mg <- prod(a)^(1 / n)       # media geometrica
```

### Media aritmetica vs mediana

- **Media aritmetica**: sfrutta tutta l'informazione quantitativa contenuta nei dati; è sensibile ai valori anomali o estremi;
- **Mediana**: sfrutta l'informazione derivante dall'ordinamento; è meno influenzata dai valori estremi.

**Esempio:** redditi $15, 20, 25, 30, 350$ (un errore di trascrizione sull'ultimo valore): Media $= 88$, Mediana $= 25$. L'errore ha influenzato drasticamente la media mentre la mediana resta al centro: la mediana è quindi un indice di posizione **più robusto**. In generale è buona norma fornire **sia la media che la mediana**.

---

## 13. Indici di variabilità

### Varianza campionaria

$$s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})^2$$

*Perché $n-1$ (correzione di Bessel):* con $\bar{x}$ al posto di $\mu$ si perde un grado di libertà. Dividere per $n-1$ rende $s^2$ uno **stimatore non distorto** di $\sigma^2$: $E[s^2] = \sigma^2$.

La **varianza della popolazione** (parametro, quasi mai nota) si scrive invece:

$$\sigma^2 = \frac{1}{N}\sum_{i=1}^{N}(x_i - \mu)^2$$

```r
var(mtcars$mpg)  # 36.32 → stima di σ²
```

### Deviazione standard

$$s = \sqrt{s^2}$$

```r
sd(mtcars$mpg)  # 6.03
```

**`var()` e `sd()` sono sempre campionari (dividono per $n-1$).** Se serve la versione di *popolazione* (dividere per $n$) — ad esempio per calcolare i CV dei dati del laboratorio — si può usare:

```r
f_var_pop <- \(x) var(x) * (length(x) - 1) / length(x)   # σ² (diviso n)
f_sd_pop  <- \(x) sqrt(f_var_pop(x))                      # σ
```

**Nota:** le esercitazioni di laboratorio usano spesso il CV calcolato con la deviazione standard **di popolazione**:

```r
f_cv_pop <- \(x) (f_sd_pop(x) / mean(x)) * 100            # CV % su σ
# equivalente: sqrt(var(x) * (length(x) - 1) / length(x)) / mean(x) * 100
```

### Intervallo interquartile (IQR)

$$\text{IQR} = Q_3 - Q_1$$

```r
IQR(mtcars$mpg)  # 7.375
```

### Range

```r
range(mtcars$mpg)          # min, max
diff(range(mtcars$mpg))    # max - min
```

### Coefficiente di variazione

$$CV = \frac{s}{\bar{x}} \cdot 100$$

```r
f_cv <- \(v) (sd(v) / mean(v)) * 100   # funzione del coefficiente di variazione
f_cv(mtcars$mpg)                       # 29.99%
```

### Popolazione vs campione — notazione

| Concetto | Popolazione (parametro, ignoto) | Campione (stima, da R) |
|---|---|---|
| Numero unità | $N$ | $n$ |
| Media | $\mu = \frac{1}{N}\sum x_i$ | $\bar{x} = \frac{1}{n}\sum x_i$ — `mean(x)` |
| Varianza | $\sigma^2 = \frac{1}{N}\sum (x_i - \mu)^2$ | $s^2 = \frac{1}{n-1}\sum (x_i - \bar{x})^2$ — `var(x)` |
| Deviazione standard | $\sigma$ | $s$ — `sd(x)` |

**Regole mnemoniche:** i parametri usano lettere greche ($\mu$, $\sigma$) e dividono per $N$; le statistiche usano lettere latine ($\bar{x}$, $s$) e dividono per $n$ (varianza per $n-1$). Gli indici descrittivi calcolati con `mean()`, `var()`, `sd()` sono **sempre** le versioni campionarie.

---

## 14. Indici di forma

### Asimmetria (skewness)

$$\text{Skew} = \frac{1}{n}\sum_{i=1}^{n}\left(\frac{x_i - \bar{x}}{s}\right)^3$$

- Skew > 0: coda a destra (asimmetria positiva)
- Skew < 0: coda a sinistra (asimmetria negativa)
- Skew = 0: simmetrica

```r
skewness(mtcars$mpg)  # 0.64 → leggera asimmetria positiva
                     # (da moments; vedi nota sotto per la versione R base)
```

### Curtosi

$$\text{Kurt} = \frac{1}{n}\sum_{i=1}^{n}\left(\frac{x_i - \bar{x}}{s}\right)^4 - 3$$

- Kurt > 0: leptocurtica (code pesanti, più appuntita della normale)
- Kurt < 0: platicurtica (code leggere, più appiattita)
- Kurt = 0: mesocurtica (normale)

```r
kurtosis(mtcars$mpg)            # 2.80 → kurtosi GREZZA (normale = 3)
kurtosis(mtcars$mpg) - 3        # -0.20 → eccesso di curtosi ≈ mesocurtica
```

> **Attenzione:** `moments::kurtosis(x)` **NON sottrae 3** (restituisce la kurtosi grezza, che per la normale vale 3). Per l'**eccesso di curtosi** (normale = 0) usa `kurtosis(x) - 3`. Il pacchetto `e1071` (`e1071::kurtosis`) restituisce invece già l'eccesso corretto. Il `-3` azzera il riferimento sulla gaussiana: $\mathbb{E}[(X-\mu)^4] = 3\sigma^4$, quindi la kurtosi grezza della normale vale $3\sigma^4/\sigma^4 = 3$.

> ### ⚠️ Se `moments` non è disponibile
> `moments` **è installato su questa macchina** (verificato con `requireNamespace`), quindi `skewness()` e `kurtosis()` funzionano. Ma sulla macchina dell'aula potrebbe non esserci, e in quel caso **`library(moments)` fallisce**. Due alternative:
>
> **1. Installarlo** (richiede internet): `install.packages("moments")`
>
> **2. Scrivere le due funzioni in R base** — restituiscono **esattamente** gli stessi valori di `moments` (verificato: `skewness(mtcars$mpg)` = 0.6404, `kurtosis(mtcars$mpg)` = 2.7995):
>
> ```r
> # momenti centrali con divisore n (la convenzione usata da moments)
> skew_moments <- function(x){
>   n <- length(x); m <- mean(x)
>   m2 <- sum((x-m)^2)/n; m3 <- sum((x-m)^3)/n
>   m3 / m2^1.5                       # 0.6404 per mtcars$mpg
> }
> kurt_moments <- function(x){
>   n <- length(x); m <- mean(x)
>   m2 <- sum((x-m)^2)/n; m4 <- sum((x-m)^4)/n
>   m4 / m2^2                        # 2.7995 GREZZA (normale = 3)
> }
> eccesso_kurt <- function(x) kurt_moments(x) - 3
> ```
>
> | Dataset | `skew_moments` | `kurt_moments` (grezza) | eccesso |
> |---|---|---|---|
> | `mtcars$mpg` | 0.640 | 2.799 | −0.201 |
> | `airquality$Ozone` (senza NA) | 1.231 | 4.129 | **+1.129** |
> | `airquality$Wind` (senza NA) | 0.449 | 3.222 | +0.222 |
>
> `Ozone` ha asimmetria positiva netta e coda destra pesante: è esattamente il commento richiesto al 22 gennaio.

---

## 15. Rappresentazioni Grafiche

### Istogramma

```r
data(mtcars)
pesi <- mtcars$wt
hist(pesi, main = "Istogramma del Peso delle Auto",
     xlab = "Peso (1000 lbs)", ylab = "Frequenza", col = "lightblue")
```

**Istogramma con divisione in classi** (`breaks` = vettore di soglie o quartili):

```r
classi <- seq(min(pesi), max(pesi) + 0.5, by = 0.5)
hist(pesi, breaks = classi,
     main = "Istogramma del Peso delle Auto con Classi",
     xlab = "Peso (1000 lbs)", ylab = "Frequenza", col = "lightgreen")

qnt <- quantile(pesi, c(0, 0.25, 0.5, 0.75, 1))
hist(pesi, breaks = qnt, ...)
```

**Istogramma equipopolato** (classi basate sui quantili, stessa numerosità per classe) + curva di densità:

```r
tagli_quantili <- quantile(y, probs = seq(0, 1, by = 0.1))  # decili
hist(y, breaks = tagli_quantili, freq = FALSE, col = "lightblue",
     main = "Istogramma Equipopolato")
lines(density(y), col = "red", lwd = 2)   # curva di densità stimata
```

Con `freq = FALSE` l'asse y è la *densità* (l'area totale vale 1): necessario per sovrapporre `density()`.

### Boxplot

```r
boxplot(mtcars$mpg,
        main = "Boxplot consumo",
        ylab = "mpg",
        col = "lightblue")
```

Il boxplot mostra: mediana (linea centrale), Q1-Q3 (scatola), whiskers (1.5 IQR), outlier (punti oltre i whiskers).

### Boxplot per confronto gruppi

```r
boxplot(mpg ~ am, data = mtcars,
        names = c("Automatica", "Manuale"),
        main = "Consumo per tipo di trasmissione",
        xlab = "Trasmissione",
        ylab = "mpg",
        col = c("red", "blue"))
```

### Density plot

```r
plot(density(mtcars$mpg),
     main = "Densità consumo",
     xlab = "mpg")
```

### QQ-plot (normalità)

```r
qqnorm(mtcars$mpg)
qqline(mtcars$mpg, col = "red")
```

I punti dovrebbero stare sulla retta per indicare normalità.

---

## 16. Distribuzioni Condizionate

### Medie condizionate

```r
tapply(mtcars$mpg, mtcars$am, mean)
#       0        1
# 17.14737 24.39231
```

### Sintesi per gruppo

```r
aggregate(mpg ~ am, data = mtcars, FUN = summary)
```

### Deviazione standard per gruppo

```r
tapply(mtcars$mpg, mtcars$am, sd)
#        0        1
# 3.833966 6.166504
```

---

## 17. Variabili Categoriali

### Creare variabile categoriale da numerica (classi di pari numerosità)

```r
# Usando ntile da dplyr
library(dplyr)
mtcars$peso_cat <- ntile(mtcars$wt, 3)

# Oppure con cut e quantili come breakpoints
breaks <- quantile(mtcars$wt, probs = seq(0, 1, length.out = 4))
mtcars$peso_cat <- cut(mtcars$wt,
                       breaks = breaks,
                       labels = c("Leggera", "Media", "Pesante"),
                       include.lowest = TRUE)
```

### Tabella di frequenza semplice

```r
table(mtcars$cyl)
prop.table(table(mtcars$cyl))  # frequenze relative
```

### Tabella di frequenza doppia (contingenza)

```r
tab <- table(mtcars$peso_cat, mtcars$cyl)
tab
prop.table(tab)       # freq relative totali
prop.table(tab, 1)    # freq relative per riga
prop.table(tab, 2)    # freq relative per colonna

# Test chi-quadro per associazione
chisq.test(tab)
```

### Indice di Gini normalizzato (eterogeneità)

L'indice di Gini misura **l'eterogeneità** di una variabile qualitativa (o di classi): quanto le unità sono distribuite tra le modalità. Con $k$ modalità di frequenze relative $f_j$:

$$G = 1 - \sum_{j=1}^k f_j^2, \qquad G_{\text{norm}} = \frac{G}{1 - \frac{1}{k}} = \left(1 - \sum f_j^2\right) \cdot \frac{k}{k-1}$$

- $G_{\text{norm}} = 0$: **omogeneità totale** (tutte le unità in una sola modalità);
- $G_{\text{norm}} = 1$: **massima eterogeneità** (unità equidistribuite tra le $k$ modalità).

```r
f_gini <- \(x) { p <- prop.table(table(x)); (1 - sum(p^2)) * (length(p) / (length(p) - 1)) }

# Esempio: variabile binaria basata sulla mediana
mediana_ozono <- median(y)
ozono_alto <- ifelse(y > mediana_ozono, "Sì", "No")
tab_rel <- prop.table(table(ozono_alto))
gini_ass  <- 1 - sum(tab_rel^2)                    # G assoluto
gini_norm <- gini_ass / ((2 - 1) / 2)              # normalizzato (k = 2)

# Stesso risultato con la funzione
f_gini(ozono_alto)   # ≈ 1 → massima eterogeneità (classi bilanciate)
```

**Versione per classi di una variabile quantitativa** (istogramma equipopolato): se si taglia con i quantili, la variabile è quasi equidistribuita e $G_{\text{norm}}$ è vicino a 1.

```r
classi <- cut(y, breaks = quantile(y), include.lowest = TRUE)
p <- prop.table(table(classi))
gini_norm <- (1 - sum(p^2)) * (length(p) / (length(p) - 1))
# gini_norm vicino a 1 → massima eterogeneità (unità distribuite equamente tra classi)
```

**Il Gini e la scelta dei break point**: il valore di $G_{\text{norm}}$ dipende da come sono state costruite le classi, quindi va sempre dichiarato il metodo.

| Suddivisione di `pop15` (10 aprile 2026) | Conteggi | $f$ | $G$ assoluto | $G_{\text{norm}}$ |
|---|---|---|---|---|
| **uguale ampiezza** (larghezza costante: 21.44, 30.17, 38.91, 47.64) | 20 / 7 / 23 | .40 / .14 / .46 | **0.6088** | 0.9132 |
| **uguale numerosità** (terzili: 21.44, 28.41, 42.09, 47.64) | 17 / 16 / 17 | .34 / .32 / .34 | **0.6664** | 0.9996 |

Il massimo **assoluto** per $k=3$ è $1-\tfrac13 = 0.6667$ (quello normalizzato è 1). Con i **terzili** $G = 0.6664$ è praticamente al massimo: è una **costruzione tautologica**, perché le classi sono per definizione equipopolari, quindi l'indice **non informa**. Con **uguale ampiezza** le classi sono molto sbilanciate (7 contro 20 e 23) e $G = 0.6088 < 0.6667$ segnala eterogeneità reale. Morale: scegliere la suddivisione che rende l'analisi informativa, e dichiararla.

Attenzione alla notazione: $G_{\text{ass}} = 1-\sum f_j^2$ ha il massimo $1-\tfrac1k$, mentre $G_{\text{norm}} = G_{\text{ass}}\cdot\tfrac{k}{k-1}$ ha il massimo $1$. Confrontare sempre valori della stessa specie. Per `low income` (8 giugno, 13/37): $G_{\text{ass}} = 0.3848$ su un massimo di $0.5$, quindi $G_{\text{norm}} = 0.7696$.

### V di Cramér: intensità dell'associazione fra due qualitative

Il **Gini** descrive l'eterogeneità di **una** variabile. Per misurare l'**associazione** fra due variabili qualitative si usa il test $\chi^2$ e la sua normalizzazione, il **V di Cramér**:

$$\chi^2 = \sum_{i=1}^{r}\sum_{j=1}^{c}\frac{(n_{ij} - n_{i\cdot}n_{\cdot j}/n)^2}{n_{i\cdot}n_{\cdot j}/n}, \qquad V = \sqrt{\frac{\chi^2}{n\cdot\min(r-1,\,c-1)}}$$

- $V = 0$: nessuna associazione; $V = 1$: associazione perfetta;
- $V$ cresce al diminuire di $\min(r-1,c-1)$ → confrontare $V$ solo a parità di dimensioni della tabella;
- il test $\chi^2$ dà il $p$-value: $H_0$ = indipendenza.

```r
# NB: non chiamare le variabili 'c' e 'r', sono nomi che 'copiano' le funzioni base
v_cramer <- function(tab){
  N <- sum(tab); rr <- nrow(tab); cc <- ncol(tab)
  x2 <- unname(chisq.test(tab, correct = FALSE)$statistic)   # correct=FALSE = Pearson
  sqrt(x2 / (N * min(rr - 1, cc - 1)))
}
```

> La funzione si chiama `cramersV` nel pacchetto `rcompanion`, che **non è installato** qui: la funzione sopra è l'equivalente in R base. `correct = FALSE` serve a ottenere la statistica $\chi^2$ di Pearson, quella della formula; con la correzione di Yates (che `R` applica per default su tabelle $2\times2$) il valore cambia leggermente.

**Esempio reale — 8 giugno 2026, `state.region` × `low income`.** `low income` = `Income` $\le Q_1 = 3992.75$ (13 stati su 50):

| | low | standard | totale |
|---|---|---|---|
| Northeast | 2 | 7 | 9 |
| South | **10** | 6 | 16 |
| North Central | **0** | 12 | 12 |
| West | 1 | 12 | 13 |
| totale | 13 | 37 | 50 |

```r
dati <- as.data.frame(state.x77); dati$state.region <- state.region
dati$low_income <- ifelse(dati$Income <= quantile(dati$Income, 0.25), "low", "standard")
tab <- table(dati$state.region, dati$low_income)
prop.table(tab, 1) * 100        # 22.2 / 62.5 / 0.0 / 7.7  % di "low" per regione

# --- V di Cramer in R base (NON usare cramersV(): richiede 'rcompanion') ---
v_cramer <- function(tab) sqrt(chisq.test(tab, correct = FALSE)$statistic /
                               (sum(tab) * min(nrow(tab)-1, ncol(tab)-1)))

chisq.test(tab)                # X2 = 17.63, df = 3, p = 0.000525
v_cramer(tab)                  # 0.5937
```

**Commento**: il **South** concentra il 62.5% degli stati a basso reddito contro lo 0% del North Central; i redditi medi confermano la differenza (South 4011.9, Northeast 4570.2, North Central 4611.1, West 4702.6). $V = 0.5937$ indica un'**associazione forte** e $p = 5.2\cdot10^{-4}$ porta al rigetto dell'indipendenza.

> **Attenzione ai conteggi attesi.** **Quattro celle su otto** hanno atteso $<5$ (2.34, 4.16, 3.12, 3.38: le quattro della colonna *low*), quindi R avvisa che *«Chi-squared approximation may be incorrect»*. Nessun atteso è però $<1$, e il risultato resta leggibile. In questo caso è preferibile il **test esatto di Fisher**, che non richiede l'approssimazione: $p = 0.000327$, stessa conclusione. In generale: attendi $\ge 5$ → $\chi^2$; altrimenti accorpare classi oppure usare Fisher.

### I dataset degli appelli 2026 (mappa rapida)

| Appello | Dataset | Oggetto/variabile | Cosa chiede |
|---|---|---|---|
| 5 feb | `MASS::Pima.tr` | `bmi`, `glu`, `type` | quartili, Gini su `type`, `glu` per `type`, regressione `glu ~ bmi` |
| 10 apr | `LifeCycleSavings` | `sr`, `dpi`, `ddpi`, `pop15` | descrittive, classi `pop15`, Gini, regressione `sr ~ dpi` |
| 8 giu | `state.x77` + `state.region` | `Income`, `Illiteracy`, `Life.Exp` | media per regione, tabella doppia, V di Cramér, ANOVA a due vie |
| 6 lug | dataset R su `mag` (magnesio) | quartile, `standard` | variabile categoriale per quartile |

```r
library(MASS)
data(Pima.tr); str(Pima.tr)                 # 200 osservazioni, 8 variabili
str(state.x77)                              # 50 stati, 8 colonne (matrix, non data.frame!)
str(LifeCycleSavings)                    # 50 paesi, 5 variabili: sr, pop15, pop75, dpi, ddpi
```

> ⚠️ **`state.x77` è una *matrix*, non un *data.frame***: si indicizza con `state.x77[, "Income"]`, **non** con `state.x77$Income` (che dà errore). Le 8 colonne sono `Population, Income, Illiteracy, Life Exp, Murder, HS Grad, Frost, Area`: le prime 7 sono le "classiche", `Area` è un'aggiunta. Inoltre `state.x77` è già disponibile senza `data()`, e chiamarla produce un avviso inutile.
>
> ⚠️ **Tutte le variabili di `LifeCycleSavings` sono continue**: `pop15` ha 50 valori tutti distinti. Applicare `factor(pop15)` produce **50 livoli con una osservazione ciascuno**, cioè un adattamento perfetto: `anova(lm(sr ~ factor(pop15)) restituisce 0 gradi di libertà residui e $F = NaN$. Per creare le classi richieste dagli appelli usa **`cut()`** (per ampiezza con `seq(min, max, length.out = 4)`, oppure per terzili con `quantile(x, c(0, 1/3, 2/3, 1))`), non `factor()`.
>
> ⚠️ **`Pima.tr` ha 200 righe**, non 332. Il 332 che gira nei testi è la dimensione di **`Pima.te`** (il set di test): `MASS` fornisce `Pima.tr` (200), `Pima.te` (332) e `Pima.tr2`. Agli appelli si usa **`Pima.tr`**, quindi `$n = 200$.

> **`attach()` e dataset "separati".** `state.region` e `mag` (6 luglio) **non** sono colonne di `state.x77`: vanno allegati con `attach()` o uniti con `cbind()`. Se si usa `attach()`, ricordare il `detach()` finale.

---

## 18. Esercizi di riepilogo

### Cpus data (parte 5)

- Importare il dataframe "Cpus data";
- Trovare i percentili $0.1, 0.22, 0.4, 0.75, 0.99$ della variabile "Recommended Customer Price";
- Dividere la distribuzione in classi utilizzando i percentili trovati;
- Calcolare le frequenze assolute e relative cumulate;
- Calcolare la media della variabile "Recommended Customer Price":
  - sulla distribuzione originale;
  - sulla distribuzione divisa in classi;
- Rappresentare i boxplot della variabile condizionata a "Product Collection".

---

## 19. Tabella Riepilogativa — Comandi R

| Scopo | Comando |
|---|---|
| Directory di lavoro | `getwd()`, `setwd("...")` |
| Elenco/rimozione oggetti | `ls()`, `rm(list=ls())` |
| Help | `help.start()`, `?fun`, `help.search("...")` |
| Vettori | `c()`, `seq()`, `rep()`, `length()` |
| Posizioni (min/max, condizioni) | `which()`, `which.min()`, `which.max()` |
| Ordinamento | `sort()`, `order()` |
| Matrici | `matrix()`, `cbind()`, `rbind()`, `diag()`, `dim()`, `solve()`, `t()` |
| Liste | `list()`, `[[ ]]`, `unlist()`, `names()`, `is.list()` |
| Dataframe | `data.frame()`, `$`, `subset()`, `attach()`, `detach()`, `dim()` |
| Lettura dati | `read.csv()`, `read.csv2()`, `read.delim()`, `read.table()`, `file.choose()` |
| Esportazione | `write.table()` |
| Pacchetti | `library()`, `install.packages()`, `update.packages()`, `detach("package:...")` |
| File Excel | `read_excel()` (readxl), `read.xlsx()` (openxlsx) |
| Struttura dataset | `class()`, `str()`, `head()`, `fix()` |
| Tipo variabile | `mode()`, `is.vector()`, `is.matrix()`, `is.list()` |
| Fattori | `factor()`, `levels()`, `ordered=TRUE`, `labels=` |
| Tabella di frequenza | `table(x)`, `table(x)/N`, `prop.table()` |
| Tabella completa | `cbind(ni, fi, Ni, Fi)` con `ni=table()`, `fi=prop.table()`, `Ni=cumsum()`, `Fi=cumsum(fi)` |
| Categorizzazione | `cut()`, `breaks=`, `labels=`, `include.lowest=TRUE`, `right=FALSE` |
| Frequenze cumulate | `cumsum()` |
| Moda | `which(table(x) == max(table(x)))`, `f_moda(x)` |
| Mediana | `median(x)`, `sort(x)[(n+1)/2]` |
| Quantili/quartili | `quantile(x, probs = c(0.25, 0.5, 0.75))` |
| Media | `mean(x)` |
| Media ponderata | `sum(x * freq) / sum(freq)` |
| Media condizionata | `tapply(x, group, mean)` |
| Media geometrica/armonica | `prod(x)^(1/n)`, `1/mean(1/x)` |
| Varianza | `var(x)` |
| Dev. std | `sd(x)` |
| Varianza di popolazione | `f_var_pop(x)` (`var(x)*(n-1)/n`) |
| Dev. std di popolazione | `f_sd_pop(x)` |
| IQR | `IQR(x)` |
| Range | `range(x)`, `diff(range(x))` |
| Coeff. variazione | `f_cv(x)` |
| Coeff. variazione (pop) | `f_cv_pop(x)` (`f_sd_pop(x)/mean(x)*100`) |
| Indice di Gini norm. | `f_gini(x)` |
| Asimmetria | `skewness(x)` (library moments) |
| Curtosi | `kurtosis(x)` (library moments) |
| Istogramma | `hist(x)`, `hist(x, breaks = ...)`, `hist(x, breaks = quantile(x, ...), freq = FALSE)` |
| Boxplot | `boxplot(x)`, `boxplot(y ~ group)` |
| Density | `plot(density(x))` |
| QQ-plot | `qqnorm(x); qqline(x)` |
| Sintesi | `summary(x)`, `aggregate(y ~ group, FUN = summary)` |
| Test chi-quadro | `chisq.test(table)` |

---

## Collegamenti

- [[Statistica/Indice]]
- [[Statistica/Formula Sheet - Statistica]]
- [[Statistica/Guida Pratica all'Esame di Statistica]]
- [[Statistica/Regressione Lineare con R]]
- [[Statistica/ANOVA con R]]
- [[Statistica/Intervalli di Confidenza e Test di Ipotesi]]
- [[Statistica/Probabilità e Teorema di Bayes]]
- [[Statistica/Simulazione d'Esame 18 Dicembre 2025 Risolta]]
