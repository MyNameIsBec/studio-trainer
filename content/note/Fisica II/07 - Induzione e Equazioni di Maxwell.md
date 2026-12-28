# Fisica II — Induzione Elettromagnetica ed Equazioni di Maxwell

*Scheda di trasparenza — 8 ore di lezione. Argomenti: flusso di B, Faraday-Lenz, alternatore, mutua induzione, Maxwell.*

---

## 1. Flusso del campo magnetico

*Il flusso del campo magnetico attraverso una superficie:*

$$\Phi_B = \int_S \vec{B}\cdot d\vec{A} = BA\cos\theta$$

Unità: **weber** ($1\,\text{Wb} = 1\,\text{T}\cdot\text{m}^2$).

**Proprietà fondamentale:** le linee di $\vec{B}$ sono chiuse, quindi il flusso attraverso una **superficie chiusa** è sempre nullo:

$$\oint_S \vec{B}\cdot d\vec{A} = 0 \qquad \text{(non esistono monopoli magnetici)}$$

---

## 2. Esperienze di Faraday

Faraday osserva che una fem viene indotta in un circuito quando varia il flusso del campo magnetico:

- Spostando un magnete verso/da una spira
- Muovendo la spira verso/da un magnete
- Variando la corrente in un circuito vicino
- Ruotando una spira in un campo uniforme

**Conclusione:** ciò che conta è la **variazione del flusso** $\Phi_B$, non il valore del campo o del flusso stesso.

---

## 3. Legge di Faraday-Lenz

### Enunciato

*La forza elettromotrice indotta in un circuito è uguale e opposta alla variazione nel tempo del flusso magnetico concatenato:*

$$\mathcal{E} = -\frac{d\Phi_B}{dt}$$

Per una bobina di $N$ spire: $\Phi_B$ si moltiplica per $N$:

$$\mathcal{E} = -N\frac{d\Phi_B}{dt}$$

### Legge di Lenz (segno)

*La fem indotta genera una corrente il cui effetto magnetico **si oppone** alla variazione di flusso che l'ha prodotta.*

- Se $\Phi_B$ aumenta, la corrente indotta produce campo magnetico **opposto** (che tende a ridurre il flusso)
- Se $\Phi_B$ diminuisce, la corrente indotta produce campo che tende a **mantenere** il flusso

**Errore comune:** la corrente indotta si oppone alla *variazione di flusso*, non al campo magnetico stesso.

### Origine della fem indotta

Quando il flusso varia, nello spazio si genera un **campo elettrico indotto** $\vec{E}_{ind}$: è un campo **non conservativo** (la circuitazione non è nulla), anche in assenza di cariche che lo producano:

$$\mathcal{E} = \oint \vec{E}_{ind}\cdot d\vec{l} = -\frac{d\Phi_B}{dt}$$

**Risultato chiave:** la fem indotta è la circuitazione del campo elettrico indotto; un campo elettrico che varia nel tempo (o un moto) "sposta" le cariche nel circuito.

### Esempio: spira che si muove in campo uniforme (fem di moto)

Una barretta conduttrice di lunghezza $l$ che si muove con velocità $v$ perpendicolare a $\vec{B}$:

$$\mathcal{E} = Blv$$

È una conseguenza della forza di Lorentz sulle cariche della barretta.

---

## 4. Generatore di corrente alternata

### Alternatore

Una spira di area $S$ che ruota con velocità angolare $\omega$ in campo uniforme $\vec{B}$: il flusso varia sinusoidalmente

$$\Phi_B(t) = BS\cos(\omega t)$$

e la fem indotta è:

$$\mathcal{E}(t) = -\frac{d\Phi_B}{dt} = BS\omega\sin(\omega t) = \mathcal{E}_0\sin(\omega t)$$

con **ampiezza** $\mathcal{E}_0 = BS\omega$ (per $N$ spire: $\mathcal{E}_0 = NBS\omega$). La frequenza è $f = \omega/2\pi$ (in Italia rete a 50 Hz).

### Valore efficace

*Il valore efficace di una grandezza alternata sinusoidale è il valore di corrente continua che dissipa la stessa potenza media:*

$$\mathcal{E}_{eff} = \frac{\mathcal{E}_0}{\sqrt{2}}, \qquad I_{eff} = \frac{I_0}{\sqrt{2}}$$

Potenza media dissipata: $P_{med} = \mathcal{E}_{eff}I_{eff}$.

---

## 5. Applicazioni della legge di Faraday

### Correnti parassite (di Foucault)

*Correnti indotte nel volume di conduttori massicci sottoposti a flusso variabile.* Dissipano energia per effetto Joule → riscaldamento (forni a induzione) e frenatura.

**Contromisure:** lamellizzazione del nucleo dei trasformatori (si interrompono le correnti parassite riducendone gli effetti).

### Coefficiente di mutua induzione

Se il flusso creato dal circuito 1 attraversa il circuito 2, la fem indotta in 2 è:

$$\mathcal{E}_2 = -M\frac{di_1}{dt}$$

dove $M$ è il **coefficiente di mutua induzione** (unità: henry, $\text{H}$). La fem nel circuito 1 per la variazione della propria corrente definisce l'**autoinduzione** ($\mathcal{E} = -L\frac{di}{dt}$, $L$ induttanza).

---

## 6. Campi magnetici indotti e legge di Ampere-Maxwell

### Simmetria incompleta

Il flusso di $\vec{B}$ che varia genera $\vec{E}$ (Faraday). Per simmetria, un campo elettrico che varia dovrebbe generare campo magnetico: la legge di Ampere incompleta ($\oint\vec{B}\cdot d\vec{l} = \mu_0 i_{conc}$) predice però $\oint\vec{B}\cdot d\vec{l} = 0$ durante la carica di un condensatore, dove non scorre corrente di conduzione.

### Corrente di spostamento

Maxwell introduce la corrente di spostamento associata alla variazione del flusso di $\vec{E}$:

$$i_s = \varepsilon_0\frac{d\Phi_E}{dt}$$

Nel condensatore in carica, $i_s$ tra le armature uguaglia la corrente di conduzione nel filo.

### Legge di Ampere-Maxwell

$$\oint \vec{B}\cdot d\vec{l} = \mu_0\left(i_{conc} + \varepsilon_0\frac{d\Phi_E}{dt}\right)$$

---

## 7. Equazioni di Maxwell

Le quattro equazioni in forma integrale (nel vuoto, senza sorgenti di carica libera... in forma generale):

| Equazione | Significato |
|-----------|-------------|
| $\oint \vec{E}\cdot d\vec{A} = \frac{q_{int}}{\varepsilon_0}$ | **Gauss** — le cariche sono sorgenti del campo elettrico |
| $\oint \vec{B}\cdot d\vec{A} = 0$ | **Gauss per B** — non esistono monopoli magnetici |
| $\oint \vec{E}\cdot d\vec{l} = -\frac{d\Phi_B}{dt}$ | **Faraday-Lenz** — un flusso magnetico variabile genera campo elettrico |
| $\oint \vec{B}\cdot d\vec{l} = \mu_0\left(i + \varepsilon_0\frac{d\Phi_E}{dt}\right)$ | **Ampere-Maxwell** — correnti e campi elettrici variabili generano campo magnetico |

**Conseguenza fondamentale:** nelle regioni senza cariche e correnti le equazioni si accoppiano e ammettono soluzioni **ondulatorie**: le onde elettromagnetiche, che si propagano nel vuoto con velocità

$$c = \frac{1}{\sqrt{\mu_0\varepsilon_0}} \approx 3{,}00 \times 10^8\,\text{m/s}$$

---

## Riepilogo

| Legge | Formula |
|-------|---------|
| Flusso di $\vec{B}$ | $\Phi_B = BA\cos\theta$ |
| Faraday-Lenz | $\mathcal{E} = -N\frac{d\Phi_B}{dt}$ |
| fem di moto | $\mathcal{E} = Blv$ |
| Alternatore | $\mathcal{E} = NBS\omega\sin(\omega t)$ |
| Valore efficace | $\mathcal{E}_{eff} = \mathcal{E}_0/\sqrt{2}$ |
| Mutua induzione | $\mathcal{E}_2 = -M\,di_1/dt$ |
| Corrente di spostamento | $i_s = \varepsilon_0\,d\Phi_E/dt$ |

**Errore comune:** Faraday e Lenz non sono leggi separate: Lenz è solo il segno meno della legge di Faraday. Il segno meno esprime l'opposizione alla variazione di flusso.
