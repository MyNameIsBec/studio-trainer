**Classi.** I terzili di `dpi` sono 383,5 e 1455, la mediana di `ddpi` è 3%. Ogni combinazione contiene 8 o 9 paesi: il disegno è quasi bilanciato.

**1–2. Medie e grafico.** Il risparmio medio è 7,5% nei paesi a reddito basso, 10,8% in quelli a reddito medio e 10,7% in quelli a reddito alto: cresce passando da basso a medio, poi non più. È 8,1% dove il reddito cresce poco e 11,3% dove cresce molto. In tutte e tre le classi di reddito i paesi con crescita alta risparmiano di più (1,9, 4,1 e 3,3 punti in più).

**3. ANOVA.**

- **Interazione:** F = 0,30, p-value = 0,744. Non è significativa: non ci sono prove che l'effetto della crescita cambi con la classe di reddito, quindi gli effetti dei due fattori si possono descrivere separatamente.
- **Reddito (`dpi_cat`):** F = 3,53, p-value = 0,038. Effetto significativo al 5%, ma di poco.
- **Crescita (`ddpi_cat`):** F = 7,08, p-value = 0,011. Effetto significativo.

Scrivendo i fattori nell'altro ordine i p-value cambiano poco (0,049 per il reddito e 0,008 per la crescita) e le decisioni restano le stesse; anche con Tukey nessuna coppia di classi di reddito diventa significativa. Il modello spiega circa il 25% della variabilità del risparmio: il resto non è spiegato da questi due fattori.

**Ipotesi.** I residui sono compatibili con la normalità (Shapiro-Wilk, p-value = 0,68) e le varianze con l'uguaglianza (Bartlett, p-value = 0,77): l'ANOVA è applicabile.

**4. Tukey.**

- **Crescita:** i paesi con crescita alta hanno in media un tasso di risparmio più alto di 3,1 punti, con intervallo [0,7; 5,4] e p-value = 0,011.
- **Reddito:** nessuna coppia è significativa al 5%; medio − basso (3,3 punti, p-value = 0,064) e alto − basso (3,2 punti, p-value = 0,070) ci vanno vicino. Il test F e quello di Tukey non danno la stessa risposta perché il secondo corregge per i tre confronti: c'è un segnale che la classe a reddito basso risparmi meno, ma non abbastanza forte per indicare con sicurezza una coppia.
- **Combinazioni:** una sola coppia su 15 differisce: reddito medio con crescita alta (12,9%) contro reddito basso con crescita bassa (6,6%), 6,3 punti, p-value = 0,032.

**Conclusione.** Il risparmio è associato soprattutto alla crescita del reddito e, meno chiaramente, al suo livello. I dati sono osservazioni su paesi: non provano un rapporto di causa.
