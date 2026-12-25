**1. Medie.** I terremoti `high` sono rilevati in media da 61,5 stazioni, gli `standard` da 24,0. I superficiali da 34,8, i profondi da 31,6. Le combinazioni raccontano però altro: tra gli `high` sono i **profondi** ad avere più stazioni (65,3 contro 59,6), tra gli `standard` le medie sono quasi uguali (23,6 e 24,3).

**2. Grafico.** I boxplot si separano per magnitudo, non per profondità. Le due celle `high` sono più alte e molto più disperse, con valori estremi oltre le 100 stazioni.

**3. ANOVA** (modello con `depth_class` scritta per prima).

- **Profondità**: F = 11,99 con 1 e 996 gradi di libertà, p-value = 0,0006: si rifiuta l'ipotesi di medie uguali.
- **Magnitudo**: F = 1241, p-value < 2·10⁻¹⁶: si rifiuta. È di gran lunga l'effetto più grande.
- **Interazione**: F = 8,65, p-value = 0,003: si rifiuta. L'effetto della profondità non è lo stesso nelle due classi di magnitudo.

Le celle non hanno la stessa numerosità e i fattori sono associati, quindi l'ordine conta: con `mag_class` per prima la profondità non è significativa (F = 0,62, p-value = 0,43). Le 3 stazioni in più dei superficiali dipendono infatti dal loro contenuto: tra loro ci sono più terremoti `high` (29,9% contro 19,4%). Non sono un effetto della profondità.

**4. Tukey.** L'interazione è significativa, quindi si confrontano le combinazioni. **Cinque coppie su sei differiscono**: tutte e quattro quelle con magnitudo diversa (da 35 a 42 stazioni di differenza, p < 0,0001) e, tra gli `high`, profondi e superficiali (5,7 stazioni, p = 0,017). Non differiscono profondi e superficiali tra gli `standard` (p = 0,89).

**5. Effetto principale e interazione.** L'effetto principale di un fattore è la differenza tra le medie dei suoi livelli, considerando insieme i livelli dell'altro. C'è interazione quando l'effetto di un fattore cambia secondo il livello dell'altro: nel grafico delle medie le linee non sono parallele. Se l'interazione è significativa, gli effetti principali da soli possono ingannare e si descrive l'effetto di un fattore separatamente per ogni livello dell'altro. Qui tra i terremoti forti i profondi sono rilevati da più stazioni, mentre tra gli `standard` non ci sono prove di una differenza.

**Ipotesi del modello.** Le varianze non sono uguali: la deviazione standard è 22–24 stazioni nelle celle `high` e 10 nelle `standard` (Bartlett, p-value < 0,0001), e i residui si allontanano dalla normale nelle code. I p-value sono quindi approssimati. L'effetto della magnitudo è così netto che la conclusione non cambia; quelli più vicini a 0,05, come la coppia con p = 0,017, vanno presi con cautela.
