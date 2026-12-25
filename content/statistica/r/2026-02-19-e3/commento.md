**Classi.** I terzili di `lstat` sono 8,32% e 14,70%, la mediana di `rm` è 6,21 stanze. Le combinazioni sono molto sbilanciate, da 20 (`lstat` basso, poche stanze) a 149 zone (`lstat` basso, molte stanze): dove `lstat` è basso le abitazioni hanno quasi sempre molte stanze.

**1–2. Medie e grafico.** Il valore medio scende da 31,0 (`lstat` basso) a 21,7 (medio) a 14,9 (alto), in migliaia di dollari; è 26,9 con molte stanze e 18,2 con poche. La differenza fra molte e poche stanze però cambia: 9,1 nella classe bassa (32,0 contro 23,0), 2,1 nella media (23,1 contro 21,0), −0,5 nell'alta (14,5 contro 15,0).

**3. ANOVA.** Tutti e tre gli effetti sono significativi al 5%:

- **Interazione:** F = 13,9, p-value = 1,4·10⁻⁶. La differenza fra molte e poche stanze dipende dalla classe di `lstat`, come si vedeva dalle medie: è la lettura principale.
- **`lstat_cat`:** F = 289, p-value < 2·10⁻¹⁶. È il fattore che spiega di più.
- **`rm_cat`:** F = 15,1, p-value = 0,0001.

Il modello spiega circa il 55% della variabilità di `medv`. Le celle sono sbilanciate, quindi le somme dei quadrati degli effetti principali dipendono dall'ordine: con `rm_cat` per primo il suo F sale a 251 e quello di `lstat_cat` scende a 172. Le decisioni non cambiano. Cambiano invece le differenze di Tukey fra le classi di `lstat`: con l'altro ordine sarebbero −4,7, −10,7 e −6,0, perché calcolate al netto del numero di stanze.

**Ipotesi.** Non sono rispettate: i residui non sono normali e le varianze delle celle sono diverse (Shapiro-Wilk e Bartlett, p-value < 2·10⁻¹⁶; deviazioni standard da 4,2 a 8,7). Con 506 osservazioni gli effetti così netti restano credibili, ma i p-value sono approssimati.

**4. Tukey.** Le tre classi di `lstat` differiscono tutte fra loro: medio − basso = −9,2, alto − basso = −16,1, alto − medio = −6,9, con p-value praticamente nulli.

Fra le 15 coppie di combinazioni ne sono significative 11. Le più interessanti sono quelle con la stessa classe di `lstat`: **la differenza fra molte e poche stanze è significativa solo nella classe bassa** (+9,1, p-value < 0,0001); nella media (p-value = 0,26) e nell'alta (p-value = 0,997) non ci sono prove di una differenza.

**Conclusione.** Dove `lstat` è più alto il valore delle abitazioni è in media più basso; un numero alto di stanze è associato a un valore più alto in modo chiaro solo nelle zone con `lstat` basso. Sono associazioni fra zone, non effetti causali.
