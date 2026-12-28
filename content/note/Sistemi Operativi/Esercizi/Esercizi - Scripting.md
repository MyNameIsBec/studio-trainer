# Esercizi - Scripting

[[Sistemi Operativi/Esercizi/Esercizi - grep e awk|← Esercizi - grep e awk]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java|Esercizi - Thread in C e Java →]]

**Riferimento:** Esercizi scripting (Lezione 14)
**Argomenti:** script bash svolti con validazione input, `grep`, `awk`, cicli e file di output.

---

## Esercizio 1 — Conteggio match nei file `.txt`

**Traccia:** prendere un pattern e una directory; validare gli argomenti e l'esistenza della directory; per ogni `.txt` contare le righe che corrispondono al pattern; stampare solo i file con conteggio > 0 nel formato `filename: N match(es)`; salvare in `results.txt`.

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 search_pattern directory"
    exit 1
fi
if [ ! -d "$2" ]; then
    echo "Errore: $2 non è una directory"
    exit 1
fi

for file in "$2"/*.txt; do
    if [ -f "$file" ]; then
        count=$(grep -c "$1" "$file")
        if [ "$count" -gt 0 ]; then
            echo "$file: $count match(es)" >> results.txt
        fi
    fi
done
```

- `$#` = numero di argomenti; `-d` verifica la directory; `-f` il file regolare.
- `grep -c` conta le righe corrispondenti.

## Esercizio 2 — Coppie chiave=valore positive

**Traccia:** leggere un file di configurazione con commenti (`#`), righe vuote e coppie `chiave = valore`; stampare solo le righe con valore strettamente positivo nel formato `chiave:valore`.

```bash
#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 config_file"
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato"
    exit 1
fi

awk -F '=' '
    ($0 !~ /^$/) && ($0 !~ /^#/) && $2 > 0 { print $1 ":" $2 }
' "$1"
```

- `-F '='` separa chiave e valore.
- Le condizioni escludono righe vuote e commenti.

## Esercizio 3 — Conteggio righe ERROR

**Traccia:** dato un file di log, contare le righe che contengono `ERROR` (case-insensitive), salvare in `error_count.txt` tutte le righe e il totale.

```bash
#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 log_file"
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato"
    exit 1
fi

grep -i "ERROR" "$1" | awk '
    { print $0; count++ }
    END { print "Totale righe ERROR:", count }
' > error_count.txt
```

## Esercizio 4 — File più grandi di una soglia

**Traccia:** dati una directory e una dimensione in byte, stampare i file che superano la soglia nel formato `filename: size`, salvando in `large_files.txt`.

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 directory size_in_bytes"
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory"
    exit 1
fi
if ! [[ "$2" =~ ^[0-9]+$ ]]; then
    echo "Errore: la dimensione deve essere un intero positivo"
    exit 1
fi

ls -l "$1" | awk -v t="$2" '$5 > t { print $9 ": " $5 }' > large_files.txt
```

- `awk -v` passa la soglia come variabile.

## Esercizio 5 — Join tra due file chiave-valore

**Traccia:** dati due file con coppie `chiave valore`, per ogni chiave del primo file stampare chiave e valore corrispondente nel secondo, se esiste.

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 file1.txt file2.txt"
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato"
    exit 1
fi
if [ ! -f "$2" ]; then
    echo "Errore: $2 non trovato"
    exit 1
fi

keys=$(awk '{ print $1 }' "$1")
for key in $keys; do
    awk -v k="$key" '$1 == k { print k, $2 }' "$2"
done
```

- Si estraggono le chiavi dal primo file, poi per ognuna si cerca la riga nel secondo con `awk -v`.

## Riepilogo dei controlli d'ingresso

```bash
if [ $# -ne N ]; then ...; exit 1; fi
if [ ! -d "$1" ]; then ...; exit 1; fi
if [ ! -f "$1" ]; then ...; exit 1; fi
if ! [[ "$2" =~ ^[0-9]+$ ]]; then ...; exit 1; fi
```

- Sempre: controllare numero argomenti, esistenza e tipo di file, validità numerica.
- `exit 1` segnala errore.
