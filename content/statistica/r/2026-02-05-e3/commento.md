**Classi.** I terzili di `npreg` sono 1 e 4: `basso` comprende 0–1 gravidanze (73 donne), `medio` 2–4 (65), `alto` 5–14 (62). Le combinazioni sono molto sbilanciate, da 13 a 52 donne.

**1–2. Medie e grafico.** Il glucosio medio è 145,1 con il diabete e 113,1 senza. Per numero di gravidanze è 121,1 (basso), 118,8 (medio), 132,8 (alto). In ogni classe le donne con diabete hanno valori più alti: la differenza è 42,0 nella classe bassa, 21,4 nella media, 26,7 nell'alta.

**3. ANOVA**, con `type` scritto per primo:

- **Interazione:** F = 1,98, p-value = 0,141. Non si rifiuta l'ipotesi di assenza di interazione: i dati non provano che l'effetto del diabete cambi con il numero di gravidanze.
- **Diabete:** F = 59,2, p-value = 7·10⁻¹³. L'effetto è molto significativo.
- **Gravidanze:** F = 0,30, p-value = 0,738. Non si rifiuta: tenuto conto del diabete, non c'è prova di differenze fra le classi di gravidanze.

Le celle non hanno la stessa numerosità, quindi le somme dei quadrati dipendono dall'ordine. Con `npreg_cat` per primo il suo effetto risulta significativo (F = 4,65, p-value = 0,011). Il motivo è che le donne con molte gravidanze hanno più spesso il diabete (55% contro 29% e 20%): senza tenere conto del diabete le classi di gravidanze differiscono, ma la differenza riflette in buona parte la diversa quota di diabetiche. Anche Tukey cambia: con quell'ordine alto-basso (p-value = 0,042) e alto-medio (0,014) diventano significative. Il diabete resta significativo in entrambi gli ordini.

**Ipotesi.** Residui compatibili con la normalità, anche se al limite (Shapiro-Wilk, p-value = 0,057), e varianze omogenee (Bartlett, p-value = 0,78): l'ANOVA è applicabile.

**4. Tukey.** Fra le classi di gravidanze nessuna coppia differisce in modo significativo (p-value da 0,76 a 0,995). Per `type`, che ha due soli livelli, la differenza è 32,0, con intervallo [23,8; 40,1]. Fra le 15 coppie di combinazioni ne risultano significative 7, **tutte fra una cella con diabete e una senza**; la sola classe in cui la differenza fra Yes e No non è significativa è quella media (p-value = 0,136), dove le diabetiche sono appena 13.

**Conclusione.** Il glucosio è associato alla presenza di diabete; tenuto conto del diabete, questi dati non danno prove di un'associazione con il numero di gravidanze.
