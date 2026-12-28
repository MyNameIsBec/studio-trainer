# Fisica II — Magnetismo: Forze e Moto di Cariche

*Scheda di trasparenza — parte delle 9 ore di lezione su magnetismo. Argomenti: campo B, forza di Lorentz, spire, momento magnetico, Hall, moto in campo B.*

---

## 1. Campo magnetico

### Definizione

*Il campo magnetico $\vec{B}$ descrive l'interazione magnetica. Le linee del campo magnetico sono sempre chiuse (non esistono monopoli magnetici): escono dal polo nord e rientrano nel polo sud di un magnete.*

Unità di misura: **tesla** ($1\,\text{T} = 1\,\text{N}/(\text{A}\cdot\text{m})$). Unità precedente: gauss ($1\,\text{G} = 10^{-4}\,\text{T}$).

### Interazione magnetica

- I poli magnetici uguali si respingono, diversi si attraggono
- Origine fisica del magnetismo: **cariche in moto** (correnti)
- Il campo magnetico è prodotto da correnti; agisce su cariche in moto

---

## 2. Forza magnetica su una carica in moto

### Forza di Lorentz (parte magnetica)

$$\vec{F} = q\,\vec{v}\times\vec{B}, \qquad F = qvB\sin\theta$$

- La forza è **sempre perpendicolare** a $\vec{v}$ e a $\vec{B}$
- **Non compie lavoro**: il modulo della velocità non cambia, cambia solo la direzione
- È nulla se $\vec{v} \parallel \vec{B}$ o $v = 0$

**Errore comune:** la forza magnetica non può accelerare (cambiare modulo della velocità) o aumentare l'energia cinetica: lavora solo modificando la traiettoria.

### Moto di una particella carica in campo magnetico uniforme

**Caso $\theta = 90°$ ($\vec{v} \perp \vec{B}$):** moto circolare uniforme con:

$$r = \frac{mv}{|q|B}, \qquad \omega_c = \frac{|q|B}{m}, \qquad T = \frac{2\pi m}{|q|B}$$

**Caso $\theta$ generico:** moto elicoidale — circonferenza nel piano perpendicolare a $\vec{B}$ più moto rettilineo uniforme lungo $\vec{B}$.

### Bottiglia magnetica e fasce di Van Allen

Le linee di campo convergenti creano una **bottiglia magnetica**: le particelle vengono riflesse verso le regioni a campo più intenso (specchio magnetico, $v_{\parallel}$ si riduce a favore di $v_{\perp}$). Le fasce di Van Allen sono particelle cariche (vento solare) intrappolate dal campo geomagnetico.

### Spettrometro di massa di Dempster

Uno ione accelerato da una ddp nota entra in un campo $\vec{B}$ uniforme: il raggio $r = mv/(qB)$ della traiettoria circolare dipende da $m/q$, quindi da $r$ si ricava la massa:

$$m = \frac{qBr}{v}$$

Strumento per misurare masse isotopiche e rapporto carica/massa.

---

## 3. Forza su un conduttore percorso da corrente

### Forza su un tratto di filo rettilineo

Per un filo rettilineo di lunghezza $l$ percorso da corrente $i$ in campo uniforme:

$$\vec{F} = i\,\vec{l}\times\vec{B}, \qquad F = ilB\sin\theta$$

Regola pratica (mano destra): con $\vec{B}$ entrante nel palmo, le dita lungo $\vec{i}$, il pollice indica $\vec{F}$.

---

## 4. Momenti meccanici su spire e momento magnetico

### Momento torcente su una spira

Una spira percorsa da corrente in campo uniforme è sottoposta a una coppia che tende ad allinearla:

$$\vec{\tau} = \vec{\mu}\times\vec{B}, \qquad \tau = \mu B\sin\theta$$

### Momento magnetico di una spira

$$\vec{\mu} = i\,\vec{S} = iS\hat{n}$$

dove $S$ è l'area della spira e $\hat{n}$ la normale (regola della vite). Per $N$ spire: $\mu = NiS$.

### Energia potenziale magnetica di una spira

$$U = -\vec{\mu}\cdot\vec{B} = -\mu B\cos\theta$$

Analogia con il dipolo elettrico ($U = -\vec{p}\cdot\vec{E}$): il momento magnetico si allinea al campo.

| Dipolo elettrico | Dipolo magnetico |
|------------------|------------------|
| $\vec{p} = q\vec{d}$ | $\vec{\mu} = i\vec{S}$ |
| $\tau = \vec{p}\times\vec{E}$ | $\tau = \vec{\mu}\times\vec{B}$ |
| $U = -\vec{p}\cdot\vec{E}$ | $U = -\vec{\mu}\cdot\vec{B}$ |

### Galvanometro

*Strumento basato su una bobina (spire) immersa in campo magnetico: la corrente produce un momento che fa ruotare l'ago contro una molla di richiamo. La rotazione è proporzionale alla corrente.* È il principio alla base di amperometri e voltmetri a bobina mobile.

---

## 5. Effetto Hall

*Quando una corrente scorre in un conduttore immerso in campo $\vec{B}$ perpendicolare alla corrente, le cariche vengono deviate lateralmente dalla forza di Lorentz, creando una differenza di potenziale trasversale (tensione di Hall):*

$$V_H = \frac{Bi}{n e d}$$

dove $d$ è lo spessore del conduttore nella direzione di $\vec{B}$.

**Usi:**
- Determinare il **segno dei portatori** (la tensione di Hall cambia segno se i portatori sono positivi o negativi)
- Misurare la densità $n$ dei portatori
- Sensori di campo magnetico (sonda Hall)

**Errore comune:** nell'effetto Hall la forza di Lorentz devia le cariche **trasversalmente** alla corrente, non lungo di essa: è proprio questo a generare la ddp trasversale.

---

## Riepilogo

| Argomento | Formula |
|-----------|---------|
| Forza su carica in moto | $\vec{F} = q\vec{v}\times\vec{B}$ |
| Raggio moto circolare | $r = mv/(qB)$ |
| Forza su filo | $\vec{F} = i\vec{l}\times\vec{B}$ |
| Momento magnetico spira | $\vec{\mu} = i\vec{S}$ |
| Coppia su spira | $\vec{\tau} = \vec{\mu}\times\vec{B}$ |
| Energia spira | $U = -\vec{\mu}\cdot\vec{B}$ |
| Tensione di Hall | $V_H = Bi/(ned)$ |

**Analogia da ricordare:** elettrostatica e magnetismo hanno la stessa struttura matematica — campo prodotto da "cariche" (elettriche $\leftrightarrow$ correnti), forza su cariche in moto, dipoli che si allineano al campo con energia $-\vec{p}\cdot\vec{E}$ / $-\vec{\mu}\cdot\vec{B}$.
