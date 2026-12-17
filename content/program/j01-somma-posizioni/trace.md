# Somme pari e dispari con due thread (Java)

Scrivi la classe Java `SommaPosizioni` che, dato un array di interi, usa **due thread** per calcolare la somma degli elementi in posizione pari (0, 2, …) e dispari (1, 3, …). Il `main` avvia i thread, li attende e stampa i risultati.

**Invocazione:** `java SommaPosizioni n1 n2 ...` (almeno un numero; posizioni da 0 sull'elenco dei numeri).

**Output atteso (stampa finale)**

```
Pari: X, Dispari: Y
```

Esempio: `java SommaPosizioni 1 2 3 4 5 6 7 8` → `Pari: 16, Dispari: 20`.

**Chiamate richieste:** `start`, `join`.

## Vincoli

- Due oggetti `Thread` (con `Runnable`/lambda o con una sottoclasse); i thread scrivono variabili diverse.
- `join()` prima di stampare.
