# Fisica II — Magnetismo: Sorgenti di Campo e Proprietà della Materia

*Scheda di trasparenza — parte delle 9 ore di lezione su magnetismo. Argomenti: Laplace, Biot-Savart, Ampere, campo nella materia, isteresi.*

---

## 1. Campo magnetico prodotto da correnti

### Prima legge elementare di Laplace

*Un elemento di corrente $i\,d\vec{l}$ genera in un punto a distanza $\vec{r}$ un campo magnetico infinitesimo:*

$$d\vec{B} = \frac{\mu_0}{4\pi}\frac{i\,d\vec{l}\times\hat{r}}{r^2}$$

dove $\mu_0 = 4\pi \times 10^{-7}\,\text{T}\cdot\text{m}/\text{A}$ è la **permeabilità del vuoto**. Il modulo:

$$dB = \frac{\mu_0}{4\pi}\frac{i\,dl\sin\theta}{r^2}$$

### Legge di Biot-Savart

*Il campo totale prodotto da un circuito si ottiene integrando la legge elementare di Laplace su tutto il circuito:*

$$\vec{B} = \frac{\mu_0}{4\pi}\int\frac{i\,d\vec{l}\times\hat{r}}{r^2}$$

Il nome "Biot-Savart" è talvolta usato per la forma integrale del filo rettilineo (v. sotto).

---

## 2. Campi di configurazioni note

### Filo rettilineo indefinito

$$\boxed{\,B = \frac{\mu_0 i}{2\pi r}\,}$$

Il campo ha linee circolari concentriche col filo; il verso si trova con la regola della mano destra (pollice nella direzione della corrente).

### Spira circolare (sull'asse, a distanza $z$ dal centro)

$$B(z) = \frac{\mu_0 i R^2}{2(R^2 + z^2)^{3/2}}$$

Al centro della spira ($z = 0$): $B = \frac{\mu_0 i}{2R}$.

### Solenoide ideale (n spire per metro, $B$ dentro uniforme)

$$B = \mu_0 n i = \mu_0 \frac{N}{l}\,i$$

- **Dentro:** campo uniforme e parallelo all'asse
- **Fuori:** campo ≈ nullo (solenoide ideale infinito)
- Estremità: $B_{estremità} = \frac{1}{2}B_{interno}$

---

## 3. Teorema di Ampere

### Enunciato

*La circuitazione del campo magnetico lungo una linea chiusa è proporzionale alla corrente totale concatenata:*

$$\oint \vec{B}\cdot d\vec{l} = \mu_0 i_{conc}$$

dove $i_{conc}$ è la corrente netta che attraversa la superficie che ha come bordo la linea chiusa (correnti **concatenate**).

**Errore comune:** contano solo le correnti concatenate col cammino di integrazione; una corrente che passa fuori dal cammino ha circuitazione nulla, anche se produce campo sul cammino.

### Applicazioni

**Filo rettilineo:** con un cammino circolare di raggio $r$ centrato sul filo: $B \cdot 2\pi r = \mu_0 i$ da cui $B = \mu_0 i/(2\pi r)$.

**Solenoide:** cammino rettangolare che abbraccia $N$ spire: $B\,l = \mu_0 N i$ da cui $B = \mu_0 n i$.

**Toroide:** $B = \frac{\mu_0 N i}{2\pi r}$ (dentro la bobina, funzione di $r$).

**Errore comune:** il teorema di Ampere si applica facilmente solo con **simmetria** sufficiente (come Gauss per $\vec{E}$). Per un campo senza simmetria l'integrale non si risolve analiticamente.

---

## 4. Campo magnetico nella materia

### Classificazione dei materiali

| Tipo | Comportamento | Suscettività $\chi_m$ |
|------|---------------|-----------------------|
| **Diamagnetici** | Debole respinta: $\vec{B}_{int} < \vec{B}_{est}$ ($\mu$ indotto opposto) | $\chi_m < 0$ (piccola) |
| **Paramagnetici** | Debole attrazione: $\mu$ molecolari si allineano in parte | $\chi_m > 0$ (piccola) |
| **Ferromagnetici** | Magnetizzazione forte e permanente, isteresi (Fe, Ni, Co) | $\chi_m \gg 1$, non lineare |

### Magnetizzazione ed eccitazione magnetica

Il **vettore magnetizzazione** $\vec{M}$ è il momento magnetico per unità di volume (analogo di $\vec{P}$ per l'elettrostatica). Il **vettore eccitazione magnetica** (campo $\vec{H}$) è definito come:

$$\vec{H} = \frac{\vec{B}}{\mu_0} - \vec{M}$$

Per un materiale lineare, isotropo e omogeneo:

$$\vec{M} = \chi_m \vec{H}, \qquad \vec{B} = \mu \vec{H}$$

con **permeabilità relativa** $\mu_r = 1 + \chi_m$ e permeabilità assoluta $\mu = \mu_0\mu_r$. Per i ferromagnetici questa relazione **non** vale (vedi isteresi).

---

## 5. Ciclo di isteresi

*Per un materiale ferromagnetico, la relazione $B$–$H$ non è lineare né univoca: dipende dalla storia del materiale.*

1. Da $H = 0$ si magnetizza fino a saturazione ($B_{sat}$)
2. Riducendo $H$ a zero rimane una **magnetizzazione residua** $B_r$ (i materiali restano magnetizzati)
3. Serve un campo **coercitivo** $H_c$ (negativo) per annullare $B$
4. Il ciclo si richiude per valori negativi/positivi di $H$: è il **ciclo di isteresi**

**Applicazioni:**
- **Ferromagneti duri** (isteresi ampia): magneti permanenti
- **Ferromagneti dolci** (isteresi stretta): nuclei di trasformatori e induttori (perdite di isteresi minime)

---

## Riepilogo

| Configurazione | Campo magnetico |
|----------------|-----------------|
| Filo rettilineo indefinito | $B = \mu_0 i / (2\pi r)$ |
| Spira circolare al centro | $B = \mu_0 i / (2R)$ |
| Solenoide ideale | $B = \mu_0 n i$ |
| Toroide | $B = \mu_0 N i / (2\pi r)$ |
| Teorema di Ampere | $\oint \vec{B}\cdot d\vec{l} = \mu_0 i_{conc}$ |
| Materiale lineare | $\vec{B} = \mu\vec{H}$, $\mu = \mu_0(1 + \chi_m)$ |

**Confronto con l'elettrostatica:** Ampere $\leftrightarrow$ Gauss; Biot-Savart $\leftrightarrow$ Coulomb; $\vec{M} \leftrightarrow \vec{P}$; $\vec{H} \leftrightarrow \vec{E}$.
