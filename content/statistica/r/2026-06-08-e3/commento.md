**1. Medie.** L'aspettativa di vita media è più bassa nel Sud (69,71 anni) che nel Nord-Est (71,26), nell'Ovest (71,23) e nel North Central (71,77). Gli stati `low` hanno in media 69,78 anni, gli altri 71,26. In ogni regione con entrambe le classi la media degli stati `low` è un po' più bassa, tra 0,3 e 1 anno. Nel North Central nessuno stato è `low`: la combinazione è vuota.

**2. Grafico.** Nei boxplot le due scatole del Sud stanno più in basso delle altre. Alcune combinazioni hanno pochissimi stati (West e `low` uno solo, Northeast e `low` due), quindi quelle scatole dicono poco.

**3. ANOVA** (modello con `state.region` scritta per prima).

- **Regione**: F = 9,59 con 3 e 43 gradi di libertà, p-value = 0,00006. Si rifiuta l'ipotesi di medie uguali: almeno una regione differisce dalle altre.
- **Reddito**: F = 1,77, p-value = 0,190. Tenuto conto della regione, non ci sono prove di un effetto della classe di reddito.
- **Interazione**: F = 0,11 con 2 gradi di libertà, p-value = 0,897. Non ci sono prove che la differenza tra le classi di reddito cambi da una regione all'altra. I gradi di libertà sono 2 e non 3 perché una cella è vuota.

Il disegno non è bilanciato e i due fattori sono associati: 10 dei 13 stati `low` sono nel Sud. Per questo l'ordine conta. Scrivendo prima `low_income`, il reddito risulta significativo (F = 17,59, p-value = 0,0001) e la regione lo resta (F = 4,32, p-value = 0,0095). Il reddito da solo distingue quindi gli stati, ma gran parte di quella differenza coincide con quella tra il Sud e il resto del Paese.

**4. Tukey.** Ha senso sulle regioni, perché il fattore è significativo e ha quattro livelli. **Il Sud differisce da tutte le altre**: −1,56 anni rispetto al Nord-Est (p = 0,007), −2,06 rispetto al North Central (p = 0,00007), −1,53 rispetto all'Ovest (p = 0,003). Le altre tre regioni non differiscono tra loro in modo significativo (p oltre 0,6). Con i fattori nell'altro ordine resta significativa solo la differenza tra Sud e North Central (p = 0,045).

Tra le combinazioni, gli stati `low` del Sud differiscono da quelli `standard` delle altre tre regioni; i confronti con la cella vuota sono `NA`.

**Ipotesi del modello.** I residui sono compatibili con la normalità (Shapiro-Wilk, p-value = 0,47) e le varianze delle regioni non risultano diverse (Bartlett, p-value = 0,37).
