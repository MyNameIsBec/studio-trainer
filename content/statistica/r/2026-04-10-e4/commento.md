La capacità media del campione è 63,70 GB, con s = 0,551 GB e n = 12.

**1. Test.** Si vuole dimostrare che la capacità è **inferiore** al valore dichiarato, quindi il test è unilaterale sinistro: H₀: μ = 64 contro H₁: μ < 64. Il testo ufficiale non dà il valore dichiarato; si assume 64 GB. La varianza è ignota e la popolazione è normale: si usa la t di Student con 11 gradi di libertà.

t = (63,70 − 64) / (0,551/√12) = −1,886, minore del valore critico −1,796; p-value = 0,043 < 0,05. **Si rifiuta H₀**: c'è evidenza che la capacità media sia inferiore a 64 GB. Il risultato è vicino alla soglia: all'1% non si rifiuterebbe. La differenza stimata è piccola, 0,3 GB, circa lo 0,5%.

**2. Intervallo con varianza nota.** Si usa la normale: 63,70 ± 1,96 · √(0,25/12), cioè **[63,42; 63,98] GB**.

Con varianza ignota si userebbe s al posto di σ e la t di Student con 11 gradi di libertà al posto della normale. La t ha code più pesanti, perché tiene conto dell'incertezza su σ, quindi il suo quantile è maggiore: a parità di errore standard l'intervallo sarebbe più ampio. L'ampiezza dipende però anche da s: qui s è maggiore di 0,5, e questo lo allargherebbe ancora; con una s molto minore di σ l'intervallo potrebbe invece risultare più stretto. Al crescere di n la differenza fra le due distribuzioni si riduce.

**3. Varianza e deviazione standard.** Con (n − 1)s² = 3,34 e i quantili 21,92 e 3,816 del chi-quadrato con 11 gradi di libertà, l'intervallo per σ² è **[0,152; 0,875] GB²** e quello per σ, prendendo le radici, **[0,390; 0,936] GB**. Il valore 0,25 usato nel punto 2 sta nel primo intervallo: è compatibile con i dati. L'intervallo è ampio e non simmetrico intorno a s², perché il campione è piccolo e il chi-quadrato è asimmetrico.
