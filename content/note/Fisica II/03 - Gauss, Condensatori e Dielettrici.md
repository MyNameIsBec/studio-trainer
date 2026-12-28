# Fisica II — Teorema di Gauss, Condensatori e Dielettrici

*Scheda di trasparenza — 5 ore di lezione. Argomenti: flusso, angolo solido, Gauss, gusci sferici, condensatori, dielettrici.*

---

## 1. Flusso del campo elettrico

### Definizione

*Il flusso del campo elettrico attraverso una superficie è il numero netto di linee di campo che l'attraversano:*

$$\Phi_E = \int_S \vec{E}\cdot d\vec{A}$$

Per una superficie piana in campo uniforme:

$$\Phi_E = EA\cos\theta$$

dove $\theta$ è l'angolo tra $\vec{E}$ e la normale alla superficie. Unità: $\text{N}\cdot\text{m}^2/\text{C}$.

### Angolo solido

L'angolo solido sotteso da una superficie $dA$ vista da un punto a distanza $r$:

$$d\Omega = \frac{dA\cos\theta}{r^2}$$

Unità: steradianti ($\text{sr}$). L'angolo solido dell'intero spazio è $4\pi$.

**Risultato utile:** il flusso di una sorgente puntiforme attraverso una superficie che la racchiude **non dipende dalla forma** della superficie — ogni linea di campo passa una volta sola.

---

## 2. Teorema di Gauss

### Enunciato

*Il flusso del campo elettrico attraverso una superficie chiusa è uguale alla carica totale interna divisa per $\varepsilon_0$:*

$$\Phi_E = \oint_S \vec{E}\cdot d\vec{A} = \frac{q_{int}}{\varepsilon_0}$$

### Dimostrazione (idea)

Per una carica puntiforme in una sfera di raggio $r$: $\vec{E}$ è radiale e costante in modulo sulla superficie, quindi $\Phi_E = E \cdot 4\pi r^2 = \frac{1}{4\pi\varepsilon_0}\frac{q}{r^2}\cdot 4\pi r^2 = \frac{q}{\varepsilon_0}$. Per l'invarianza dell'angolo solido il risultato vale per qualsiasi superficie chiusa; per più cariche si usa la sovrapposizione.

**Errore comune:** nelle cariche che concorrono al flusso contano solo quelle **interne** alla superficie di Gauss. Le cariche esterne danno flusso netto nullo (le linee entrano ed escono).

---

## 3. Applicazioni del teorema di Gauss

Il teorema è utile solo quando la simmetria permette di portare fuori $E$ dall'integrale (campo uniforme sulla superficie di Gauss).

### Gusci sferici carichi

| Regione | Campo |
|---------|-------|
| Dentro un guscio sferico carico | $E = 0$ |
| Fuori un guscio sferico ($r > R$) | $E = \frac{1}{4\pi\varepsilon_0}\frac{q}{r^2}$ |

**Teorema del guscio sferico (Newton/Coulomb):** un guscio sferico carico uniformemente agisce, all'esterno, come se tutta la carica fosse concentrata al centro; all'interno il campo è nullo.

### Filo rettilineo indefinito (densità lineare $\lambda$)

$$E = \frac{\lambda}{2\pi\varepsilon_0 r}$$

Superficie di Gauss: cilindro coassiale di raggio $r$ e lunghezza $L$.

### Piano uniformemente carico (densità superficiale $\sigma$)

$$E = \frac{\sigma}{2\varepsilon_0}$$

Superficie di Gauss: cilindro (scatola a pillola) con basi parallele al piano. Il campo è uniforme e perpendicolare al piano, indipendente dalla distanza.

### Disco carico (sull'asse, per $\sigma$ uniforme)

$$E_z = \frac{\sigma}{2\varepsilon_0}\left(1 - \frac{z}{\sqrt{R^2+z^2}}\right)$$

Limiti: per $z \to 0$ si ottiene il piano infinito $E = \sigma/2\varepsilon_0$; per $z \to \infty$ decadimento da carica puntiforme.

### Teorema di Coulomb (superficie di un conduttore)

Campo subito all'esterno di un conduttore carico:

$$E = \frac{\sigma}{\varepsilon_0}$$

(dove $\sigma$ è la densità superficiale locale). Nota il fattore 2: il campo fuori da un conduttore è il **doppio** di quello di un piano isolato (le due facce contribuiscono).

---

## 4. Conduttori in equilibrio elettrostatico

1. Il campo è **nullo** all'interno di un conduttore
2. Ogni carica in eccesso sta sulla **superficie esterna**
3. La superficie del conduttore è una **superficie equipotenziale**
4. Il campo è **perpendicolare** alla superficie e vale $E = \sigma/\varepsilon_0$
5. La carica si accumula di più dove la curvatura è maggiore (punte)

**Errore comune:** "dentro" un conduttore significa nel materiale conduttore, non nella cavità. Nella cavità il campo dipende dalle cariche in essa contenute; il materiale conduttore è sempre a campo nullo in equilibrio.

### Cavità e gabbia di Faraday

- **Cavità vuota** in un conduttore: il campo elettrico interno alla cavità è nullo, qualunque sia la carica sulla superficie esterna (o il campo esterno). Il conduttore è equipotenziale: se esistesse un campo nella cavità, la circuitazione lungo un percorso che passa per la cavità non sarebbe nulla.
- **Cavità contenente una carica $Q$**: sulla superficie interna si induce $-Q$ e sulla superficie esterna $+Q$ (per Gauss: $q_{int} = Q_{int} + Q = 0$; per conservazione della carica $Q_{ext} = +Q$).
- **Gabbia di Faraday:** le cariche si concentrano sulla superficie esterna e non influenzano l'interno (esperimento di Faraday, 1836). Applicazioni: schermatura elettrostatica, cavità metallica dei forni a microonde.

### Guscio sferico conduttore (campo e potenziale per regioni)

Guscio conduttore di raggi interno $b$ ed esterno $c$ con carica $Q$ sulla superficie esterna:

| Regione | Campo elettrico | Potenziale |
|---------|-----------------|------------|
| $0 \le r \le b$ | $E = 0$ | costante |
| $b \le r \le c$ (nel conduttore) | $E = 0$ | costante $= k_e Q/c$ |
| $r \ge c$ | $E = k_e\frac{Q}{r^2}$ | $V = k_e\frac{Q}{r}$ |

**Problema:** un guscio sferico conduttore di raggio esterno $a$ collegato a una f.e.m. di valore $V_0$ (terra all'infinito) acquista carica

$$V_0 = k_e\frac{Q}{a} \quad\Rightarrow\quad Q = 4\pi\varepsilon_0\,a\,V_0$$

Aggiungendo una carica $+q$ dentro la cavità, la superficie interna si carica $-q$ e quella esterna mantiene $Q$ (il generatore fornisce la carica necessaria a mantenere $V_0$); le cariche sulle superfici non dipendono dalla posizione di $q$.

---

## 5. Condensatori

### Definizione

*Un condensatore è un sistema di due conduttori (armature) isolati tra loro. La capacità è il rapporto tra la carica sulle armature e la differenza di potenziale:*

$$C = \frac{q}{V_1 - V_2} = \frac{q}{V}$$

Unità: **farad** ($1\,\text{F} = 1\,\text{C/V}$).

### Condensatore a facce piane parallele

$$C = \varepsilon_0\frac{A}{d}$$

dove $A$ è l'area delle armature e $d$ la distanza.

### Forma generale: $C = \varepsilon_0\mathcal{L}$

La capacità di qualunque condensatore con dielettrico il vuoto si scrive $C = \varepsilon_0\mathcal{L}$, dove $\mathcal{L}$ (in metri) dipende solo dalla geometria:

| Condensatore | $\mathcal{L}$ |
|--------------|---------------|
| Piano (area $A$, distanza $d$) | $\frac{A}{d}$ |
| Cilindrico (raggi $a,b$, lunghezza $l$) | $\frac{2\pi l}{\ln(b/a)}$ |
| Sferico (raggi $a,b$) | $4\pi\frac{ab}{b-a}$ |
| Sfera isolata (raggio $a$, terra all'infinito) | $4\pi a$ |

Per la **sfera isolata**: $C = 4\pi\varepsilon_0 a$ (si ottiene dal condensatore sferico per $b \to \infty$).

**Nota sulla notazione:** la tensione è **$\Delta V$**, non $V$ — $\Delta V$ è una *differenza* di potenziale. È pratica comune ma fuorviante indicare con $V$ tanto il potenziale quanto la differenza di potenziale.

### Condensatore sferico e cilindrico (formule utili)

Sferico (raggi $R_1$, $R_2$): $C = 4\pi\varepsilon_0\frac{R_1 R_2}{R_2 - R_1}$

Cilindrico (raggi $R_1$, $R_2$, lunghezza $L$): $C = \frac{2\pi\varepsilon_0 L}{\ln(R_2/R_1)}$

### Partitore capacitivo

Due condensatori $C_1$, $C_2$ in serie su un generatore $\Delta V$: la tensione del generatore si ripartisce in modo **inversamente proporzionale alle capacità**:

$$\Delta V_1 = \Delta V\frac{C_2}{C_1 + C_2}, \qquad \Delta V_2 = \Delta V\frac{C_1}{C_1 + C_2}, \qquad \frac{\Delta V_2}{\Delta V_1} = \frac{C_1}{C_2}$$

Per $C_1 = C_2 = C$: $C_{eq} = C/2$; per $C_2 \gg C_1$: $C_{eq} \approx C_1$.

### Energia elettrostatica immagazzinata

$$U = \frac{1}{2}\frac{q^2}{C} = \frac{1}{2}CV^2 = \frac{1}{2}qV$$

**Densità di energia** del campo elettrico (nel condensatore piano):

$$u = \frac{1}{2}\varepsilon_0 E^2 \qquad (\text{J/m}^3)$$

### Collegamenti

| Configurazione | Capacità equivalente | Note |
|----------------|---------------------|------|
| **Parallelo** | $C_{eq} = C_1 + C_2 + \dots$ | Stessa $V$, cariche che si sommano |
| **Serie** | $\frac{1}{C_{eq}} = \frac{1}{C_1} + \frac{1}{C_2} + \dots$ | Stessa $q$, tensioni che si sommano |

**Errore comune:** in serie la capacità equivalente è **minore** della più piccola; in parallelo è sempre maggiore della più grande. È l'opposto dei resistori.

---

## 6. Dielettrici

### Polarizzazione

*Un dielettrico è un materiale isolante. Sottoposto a un campo elettrico, le molecole si polarizzano (si orientano o le nubi elettroniche si deformano), creando cariche di polarizzazione sulle superfici.*

### Vettore di polarizzazione $\vec{P}$

*La polarizzazione $\vec{P}$ è il momento di dipolo per unità di volume.* La densità superficiale di carica di polarizzazione è:

$$\sigma_p = \vec{P}\cdot\hat{n}$$

### Suscettività e costante dielettrica

Per un dielettrico lineare e isotropo:

$$\vec{P} = \varepsilon_0\chi_e\vec{E}$$

dove $\chi_e$ è la **suscettività elettrica** del materiale. La **costante dielettrica relativa** è:

$$\kappa = \varepsilon_r = 1 + \chi_e$$

La permittività assoluta: $\varepsilon = \kappa\varepsilon_0$.

### Effetto sul condensatore

Inserendo un dielettrico tra le armature (a batteria scollegata, carica costante) il campo interno si riduce e la capacità aumenta:

$$C = \kappa C_0 = \kappa\varepsilon_0\frac{A}{d}, \qquad E = \frac{E_0}{\kappa}$$

| Materiale | $\kappa$ |
|-----------|----------|
| Vuoto | $1$ |
| Aria | $1{,}0006$ |
| Vetro | $4{,}7$–$10$ |
| Acqua | $80$ |

### Rigidità dielettrica e tensione nominale

Per ogni distanza $d$ fissata, la differenza di potenziale massima applicabile senza scarica dipende dalla **rigidità dielettrica** (massima intensità di campo) del materiale: superata, le proprietà isolanti vengono meno e il dielettrico comincia a condurre. I condensatori hanno una **tensione nominale** (tensione di lavoro) pari alla tensione massima applicabile senza superare la rigidità dielettrica.

### Forza di risucchio nei dielettrici

Quando un condensatore carico resta **collegato alla batteria** ($V$ costante), il dielettrico viene risucchiato tra le armature: l'energia cresce perché la batteria fornisce carica aggiuntiva. Quando il condensatore è **isolato** ($q$ costante), il dielettrico è respinto verso l'esterno (l'energia diminuisce). Il comportamento dipende dal tipo di esperimento.

**Errore comune:** i due casi (batteria collegata o scollegata) danno risultati opposti. Bisogna sempre specificare se $V$ o $q$ è costante.

---

## 7. Esercizi svolti

### Condensatori $C_1 = 18{,}0\,\mu\text{F}$ e $C_2 = 36{,}0\,\mu\text{F}$ in serie su $\Delta V = 12{,}0\,\text{V}$

$$C_{eq} = \frac{C_1 C_2}{C_1 + C_2} = \frac{18{,}0\times36{,}0}{18{,}0+36{,}0} = 12{,}0\ \mu\text{F}$$

Energia totale: $U_E = \frac{1}{2}C_{eq}\Delta V^2 = \mathbf{0{,}864\ \text{mJ}}$. Partitore capacitivo:

$$\Delta V_1 = \Delta V\frac{C_2}{C_1+C_2} = 8{,}00\ \text{V}, \qquad \Delta V_2 = \Delta V\frac{C_1}{C_1+C_2} = 4{,}00\ \text{V}$$

$$U_{E1} = \frac{1}{2}C_1\Delta V_1^2 = 0{,}576\ \text{mJ}, \qquad U_{E2} = \frac{1}{2}C_2\Delta V_2^2 = 0{,}288\ \text{mJ}$$

con $U_{E1} + U_{E2} = U_E$. In serie la capacità più grande (qui $C_2$) immagazzina meno energia. Per $N$ condensatori in serie l'energia totale è la somma: $U_E = \sum_i U_{Ei}$ (in serie $Q^2/C_{eq} = \sum Q^2/C_i$).

### Condensatore piano con lastra metallica spessa $a$

Sulla lastra si ha **induzione completa**: densità $-\sigma$ sulla superficie superiore e $+\sigma$ su quella inferiore ($\sigma = Q/A$). Il campo vale $\sigma/\varepsilon_0$ in ciascuna delle due zone tra armature e lastra, quindi $\Delta V = E(d-a)$ e:

$$C = \frac{Q}{\Delta V} = \varepsilon_0\frac{A}{d-a}$$

### Condensatore piano con dielettrico che riempie una frazione $f$ dello spazio

Con $E_0 = \sigma/\varepsilon_0$ nel vuoto e $E_\kappa = E_0/\kappa$ nel dielettrico:

$$\Delta V = E_0(1-f)d + \frac{E_0}{\kappa}fd \quad\Rightarrow\quad C = C_0\frac{\kappa}{(1-f)\kappa + f}$$

Dove $C_0 = \varepsilon_0 A/d$. Per $f = 1$ (dielettrico pieno) si ritrova $C = \kappa C_0$.

---

## Riepilogo

| Argomento | Formula |
|-----------|---------|
| Flusso (superficie chiusa) | $\Phi_E = \oint \vec{E}\cdot d\vec{A} = q_{int}/\varepsilon_0$ |
| Filo indefinito | $E = \lambda/(2\pi\varepsilon_0 r)$ |
| Piano carico | $E = \sigma/2\varepsilon_0$ |
| Superficie conduttore | $E = \sigma/\varepsilon_0$ |
| Capacità facce piane | $C = \kappa\varepsilon_0 A/d$ |
| Energia condensatore | $U = \frac{1}{2}CV^2$ |
| Densità di energia | $u = \frac{1}{2}\varepsilon_0 E^2$ |
