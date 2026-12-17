# Determinante 3x3 con Sarrus (Java)

Scrivi la classe Java `Determinante` che calcola il determinante di una matrice 3×3 con la regola di Sarrus usando **due thread**: uno somma i prodotti delle diagonali principali, l'altro quelli delle secondarie.

```
| a b c |
| d e f | = aei + bfg + cdh - ceg - bdi - afh
| g h i |
```

**Invocazione:** `java Determinante a b c d e f g h i` (nove interi, per righe).

**Output atteso (stampa finale)**

```
Determinante: D
```

Esempio: `java Determinante 1 2 3 4 5 6 7 8 9` → `Determinante: 0`.

**Chiamate richieste:** `start`, `join`.

## Vincoli

- I due thread scrivono variabili diverse; `join()` su entrambi prima di sottrarre.
