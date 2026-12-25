**1. Medie.** Le piante del Quebec assorbono in media 33,5 unità, quelle del Mississippi 20,9. Le piante non raffreddate assorbono 30,6, quelle raffreddate 23,8. Il raffreddamento si accompagna a un calo di 3,6 unità nel Quebec (da 35,3 a 31,8) e di 10,1 nel Mississippi (da 26,0 a 15,8).

**2. Grafico.** La combinazione Mississippi-raffreddate è nettamente più bassa delle altre e meno dispersa. Nel grafico delle medie le due linee non sono parallele: nel campione l'effetto del trattamento sembra più forte nel Mississippi.

**3. ANOVA** (disegno bilanciato, 21 osservazioni per cella).

- **Origine**: F = 52,51 con 1 e 80 gradi di libertà, p-value = 2·10⁻¹⁰. Si rifiuta l'ipotesi di medie uguali: le piante del Quebec assorbono di più.
- **Trattamento**: F = 15,42, p-value = 0,0002. Si rifiuta: il raffreddamento è associato a un assorbimento minore.
- **Interazione**: F = 3,52, p-value = 0,064. Al 5% non si rifiuta: la differenza di effetto vista nel campione non basta a concludere che ci sia nella popolazione. Il p-value è però vicino alla soglia, quindi non si può nemmeno dire che l'effetto sia lo stesso.

**4. Tukey.** Per i due fattori, che hanno due livelli, il test ripete l'ANOVA: Mississippi − Quebec = −12,7, raffreddate − non raffreddate = −6,9. Tra le combinazioni **quattro coppie su sei differiscono**: Mississippi-raffreddate assorbe meno di tutte le altre (p ≤ 0,0006) e Mississippi-non raffreddate meno di Quebec-non raffreddate (p = 0,002). Non sono significative la differenza tra i trattamenti nel Quebec (p = 0,47) e quella tra Quebec-raffreddate e Mississippi-non raffreddate (p = 0,096). Poiché l'interazione non è significativa, questi confronti vanno presi come approfondimento, non come risultato principale.

**Ipotesi del modello.** Non sono ben rispettate: i residui non sono normali (Shapiro-Wilk, p-value = 10⁻⁶) e le varianze delle celle differiscono (Bartlett, p-value = 0,002; deviazioni standard da 4,1 a 9,6). In più ogni pianta è misurata 7 volte, a concentrazioni diverse, che il modello ignora. Con celle di uguale numerosità l'ANOVA regge abbastanza bene varianze diverse; la dipendenza tra le misure è il limite più serio.
