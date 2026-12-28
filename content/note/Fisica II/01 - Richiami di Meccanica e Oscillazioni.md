# Fisica II — Richiami di Meccanica e Oscillazioni

*Scheda di trasparenza — 5 ore di lezione. Prerequisiti: meccanica classica, equazioni differenziali del 1° e 2° ordine.*

---

## 1. Moto armonico semplice

### Definizione

*Il moto armonico semplice è il moto di un punto la cui accelerazione è proporzionale e opposta allo spostamento dalla posizione di equilibrio:*

$$a(t) = -\omega^2 x(t)$$

### Legge oraria

La soluzione dell'equazione differenziale è una funzione sinusoidale:

$$x(t) = A\cos(\omega t + \varphi)$$

dove:
- $A$ = **ampiezza** (spostamento massimo, $\text{m}$)
- $\omega$ = **pulsazione** ($\text{rad/s}$)
- $\varphi$ = **fase iniziale** ($\text{rad}$)

### Velocità e accelerazione

$$v(t) = \frac{dx}{dt} = -A\omega\sin(\omega t + \varphi)$$
$$a(t) = \frac{d^2x}{dt^2} = -A\omega^2\cos(\omega t + \varphi)$$

**Risultato chiave:** $v_{max} = A\omega$, $a_{max} = A\omega^2$.

### Periodo e frequenza

$$T = \frac{2\pi}{\omega}, \qquad f = \frac{1}{T} = \frac{\omega}{2\pi}$$

---

## 2. Oscillatore armonico (massa-molla)

Per una massa $m$ su una molla di costante elastica $k$ (legge di Hooke $F = -kx$):

$$m\frac{d^2x}{dt^2} = -kx \quad\Rightarrow\quad \omega = \sqrt{\frac{k}{m}}$$

$$T = 2\pi\sqrt{\frac{m}{k}}$$

### Energia dell'oscillatore

$$E = \frac{1}{2}mv^2 + \frac{1}{2}kx^2 = \frac{1}{2}kA^2$$

L'energia totale è **costante**: l'energia si converte continuamente da cinetica a potenziale, ma la somma non cambia (senza attrito).

---

## 3. Pendolo semplice

Un punto materiale di massa $m$ sospeso a un filo di lunghezza $l$, per **piccole oscillazioni** ($\theta \lesssim 15°$):

$$\omega = \sqrt{\frac{g}{l}}, \qquad T = 2\pi\sqrt{\frac{l}{g}}$$

**Risultato importante:** il periodo del pendolo semplice non dipende dalla massa né (per piccole oscillazioni) dall'ampiezza.

---

## 4. Moto con attrito viscoso

### Equazione del moto

Per un corpo che si muove in un mezzo con forza di resistenza proporzionale alla velocità:

$$m\frac{dv}{dt} = -bv$$

### Velocità limite

Sotto l'azione di una forza costante $F_0$ (es. peso) e attrito viscoso $F = -bv$:

$$m\frac{dv}{dt} = F_0 - bv \quad\Rightarrow\quad v(t) = v_L\left(1 - e^{-t/\tau}\right)$$

con **velocità limite** e **tempo caratteristico**:

$$v_L = \frac{F_0}{b}, \qquad \tau = \frac{m}{b}$$

**Errore comune:** la velocità limite non si raggiunge mai in un tempo finito; ci si avvicina esponenzialmente. Dopo un tempo $t = \tau$ si raggiunge circa il 63% di $v_L$.

**Nota:** questa equazione è formalmente identica a quella del circuito RC (vedi [[Fisica II/04 - Corrente Elettrica e Circuiti RC]]): $\tau = RC$ è l'analogo del tempo $m/b$.

---

## Riepilogo

| Sistema | Pulsazione $\omega$ | Periodo $T$ |
|---------|--------------------|-------------|
| Massa-molla | $\sqrt{k/m}$ | $2\pi\sqrt{m/k}$ |
| Pendolo semplice (piccoli angoli) | $\sqrt{g/l}$ | $2\pi\sqrt{l/g}$ |

**Perché serve questo richiamo?** Le oscillazioni sono l'analogo meccanico dei circuiti LC/risonanza e i problemi con equazione differenziale lineare (attrito viscoso, RC) si risolvono tutti con la stessa tecnica: soluzione particolare + soluzione dell'omogenea.
