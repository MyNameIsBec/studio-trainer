# Fisica II — Corrente Elettrica e Circuiti RC

*Scheda di trasparenza — parte delle 9 ore di lezione su conducibilità e circuiti. Argomenti: corrente, Drude-Lorentz, Ohm, Joule, Kirchhoff, circuiti RC.*

---

## 1. Corrente elettrica

### Definizione

*La corrente elettrica è la carica che attraversa una sezione del conduttore nell'unità di tempo:*

$$i = \frac{dq}{dt}$$

Unità: **ampere** ($1\,\text{A} = 1\,\text{C/s}$). Convenzionalmente il verso è quello del moto delle cariche positive (opposto a quello degli elettroni).

### Velocità di deriva

Gli elettroni liberi, nonostante la velocità termica enorme, derivano lentamente sotto l'effetto del campo:

$$v_d = \frac{j}{n e} = \frac{i}{n e S}$$

dove $n$ è la densità di portatori, $e$ la carica elementare, $S$ la sezione del conduttore. Tipicamente $v_d \approx 10^{-4}\,\text{m/s}$: **il segnale (il campo) si propaga alla velocità della luce, non gli elettroni.**

---

## 2. Legge di Ohm

### Modello classico Drude–Lorentz

Gli elettroni accelerano tra un urto e l'altro col reticolo ionico, dissipando energia. La velocità di deriva risultante è proporzionale al campo:

$$\vec{v}_d = -\frac{e\tau}{m}\vec{E}$$

da cui la densità di corrente **proporzionale al campo**:

$$\vec{j} = \sigma_c \vec{E}, \qquad \sigma_c = \frac{ne^2\tau}{m}$$

dove $\sigma_c$ è la **conduttività** del materiale e $\tau$ il tempo medio tra gli urti.

### Resistività e resistenza

La **resistività** è $\rho = 1/\sigma_c$. Per un conduttore di lunghezza $l$ e sezione $S$:

$$R = \rho\frac{l}{S}$$

Unità della resistenza: **ohm** ($\Omega$). Unità della resistività: $\Omega\cdot\text{m}$.

### Legge di Ohm (forma macroscopica)

$$V = Ri$$

Vale per **materiali ohmici** (metalli): $R$ costante, indipendente da $V$ e $i$.

**Errore comune:** la "legge di Ohm" $V=Ri$ è una relazione che definisce la resistenza; la vera legge di Ohm è la **proporzionalità** $\vec{j} = \sigma\vec{E}$. Non tutti i dispositivi la rispettano (diodi, lampadine a incandescenza).

---

## 3. Effetti termici e dissipazione

### Dipendenza dalla temperatura

Nei metalli la resistività aumenta con la temperatura (più urti col reticolo):

$$\rho(T) = \rho_0\left[1 + \alpha(T - T_0)\right]$$

dove $\alpha$ è il coefficiente di temperatura. **Effetto termico:** la resistenza di una lampadina a incandescenza a caldo è molto maggiore che a freddo.

### Superconduttori e semiconduttori

| Materiale | Comportamento |
|-----------|---------------|
| **Metalli** | $\rho$ cresce con $T$ |
| **Superconduttori** | $\rho = 0$ sotto una temperatura critica $T_c$ |
| **Semiconduttori** | $\rho$ **diminuisce** con $T$ (portatori crescono con $T$; $\alpha < 0$) |

### Potenza e effetto Joule

La potenza dissipata in un resistore (trasformata in calore):

$$P = Vi = Ri^2 = \frac{V^2}{R}$$

**Effetto Joule:** l'energia elettrica si converte in calore a causa degli urti degli elettroni col reticolo.

---

## 4. Reti elettriche

### Resistori in serie e in parallelo

| Configurazione | Resistenza equivalente |
|----------------|------------------------|
| **Serie** | $R_{eq} = R_1 + R_2 + \dots$ (stessa $i$, tensioni sommate) |
| **Parallelo** | $\frac{1}{R_{eq}} = \frac{1}{R_1} + \frac{1}{R_2} + \dots$ (stessa $V$, correnti sommate) |

### Partitore resistivo e potenziometri

Due resistori in serie tra una tensione $V_{in}$: la tensione sul resistore $R_1$ è

$$V_1 = V_{in}\frac{R_1}{R_1 + R_2}$$

Un **potenziometro** è un resistore con un contatto mobile: permette di prelevare una tensione variabile da 0 a $V_{in}$.

### Leggi di Kirchhoff

**Prima legge (dei nodi — conservazione della carica):** la somma delle correnti entranti in un nodo è uguale alla somma delle uscenti:

$$\sum_i i_{in} = \sum_i i_{out}$$

**Seconda legge (delle maglie — conservazione dell'energia):** la somma algebrica delle differenze di potenziale lungo una maglia chiusa è nulla:

$$\sum_k V_k = 0$$

### Strumenti di misura

| Strumento | Misura | Collegamento |
|-----------|--------|--------------|
| **Amperometro** | Corrente | In **serie** col ramo; resistenza interna piccolissima ($\rightarrow 0$) |
| **Voltmetro** | Tensione | In **parallelo** al componente; resistenza interna grandissima |

**Errore comune:** un amperometro in parallelo (o un voltmetro in serie) altera il circuito e brucia lo strumento (corrente infinita se $R \to 0$ ai capi di una tensione).

---

## 5. Forze elettromotrici (fem)

*La forza elettromotrice (fem) $\mathcal{E}$ di un generatore è l'energia per unità di carica fornita al circuito. Non è una forza: si misura in volt.*

La relazione tensione-corrente ai capi di un generatore reale con resistenza interna $r$:

$$V = \mathcal{E} - ri$$

**Errore comune:** ai capi di un generatore che eroga corrente, la tensione è **minore** della fem a causa della caduta sulla resistenza interna.

---

## 6. Relazione tensione-corrente nel condensatore e corrente di spostamento

### Condensatore

*La corrente in un condensatore è proporzionale alla variazione nel tempo della tensione:*

$$i = C\frac{dV}{dt}$$

In regime stazionario ($V$ costante) la corrente è nulla: **il condensatore blocca la corrente continua** (a regime) e conduce solo durante i transitori.

### Corrente di spostamento

Tra le armature del condensatore non fluisce corrente di conduzione, ma il campo elettrico varia nel tempo. Maxwell introduce la **corrente di spostamento**:

$$i_s = \varepsilon_0\frac{d\Phi_E}{dt}$$

Questo completa la legge di Ampere e rende coerente la circuiteria (vedi [[Fisica II/07 - Induzione e Equazioni di Maxwell]]).

---

## 7. Circuito RC

### Equazione differenziale del transitorio

Per un circuito RC serie alimentato da un generatore di fem $\mathcal{E}$ (equazione di maglia):

$$\mathcal{E} = Ri + \frac{q}{C} \quad\Rightarrow\quad R\frac{dq}{dt} + \frac{q}{C} = \mathcal{E}$$

La soluzione è una **esponenziale**, identica per struttura al moto con attrito viscoso ($m\frac{dv}{dt} + bv = F_0$).

### Carica del condensatore ($q(0) = 0$)

$$q(t) = C\mathcal{E}\left(1 - e^{-t/\tau}\right), \qquad i(t) = \frac{\mathcal{E}}{R}e^{-t/\tau}$$

### Scarica del condensatore ($q(0) = Q_0$, $\mathcal{E} = 0$)

$$q(t) = Q_0 e^{-t/\tau}, \qquad i(t) = -\frac{Q_0}{RC}e^{-t/\tau}$$

### Costante di tempo

$$\tau = RC$$

Dopo $t = \tau$: 63% della carica finale (carica) o 37% della carica iniziale (scarica). Dopo $t \approx 5\tau$ il transitorio è praticamente concluso.

**Errore comune:** la tensione ai capi del condensatore **non salta** (continua), mentre la corrente sì. In $t = 0^+$ il condensatore si comporta come un cortocircuito ($V=0$); a regime come un circuito aperto ($i = 0$).

---

## Riepilogo

| Grandezza | Formula |
|-----------|---------|
| Densità di corrente | $j = nev_d = \sigma E$ |
| Resistenza | $R = \rho l/S$ |
| Legge di Ohm | $V = Ri$ |
| Potenza dissipata | $P = Vi = Ri^2 = V^2/R$ |
| Resistori serie / parallelo | $R_s = \sum R_i$; $\;1/R_p = \sum 1/R_i$ |
| Partitore | $V_1 = V_{in}R_1/(R_1+R_2)$ |
| Condensatore | $i = CdV/dt$ |
| Costante di tempo RC | $\tau = RC$ |
| Carica RC | $q(t) = C\mathcal{E}(1 - e^{-t/\tau})$ |
| Scarica RC | $q(t) = Q_0e^{-t/\tau}$ |
