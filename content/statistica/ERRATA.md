# Differenze fra le note e i valori ricalcolati

## Esercizi di calcolo (Esercizi 2 e 4)

Trovate preparando gli esercizi di calcolo; ogni valore è ricalcolato con R. Le note non sono state modificate.

| Nota | Punto | Scritto | Ricalcolato |
|---|---|---|---|
| Intervalli di Confidenza e Test di Ipotesi | §19, test unilaterale sui dati 992, 1003, … | s = 7,74 (da cui t = −1,7152), p = 0,0602, estremo 1000,09: «non si rifiuta H₀» | x̄ = 995,8, s = 5,94, t = −2,2358, p = 0,0261, estremo 999,24: al 5% **si rifiuta H₀**, la conclusione è l'altra |
| Intervalli di Confidenza e Test di Ipotesi | §10, intervallo sugli stessi dati | [992,11; 1000,49] | [991,55; 1000,05]; 1000 resta dentro, ma di pochissimo |
| Intervalli di Confidenza e Test di Ipotesi | §31, errore 2 | sarebbe sbagliato mettere χ² di 1 − α/2 al denominatore del limite inferiore | è la formula giusta, come dicono §13 e l'elenco degli errori della stessa nota: il quantile grande dà l'estremo piccolo |
| Intervalli di Confidenza e Test di Ipotesi | §30.2, confronto fra σ nota e ignota | i due effetti andrebbero nella stessa direzione | sono opposti: s piccola restringe l'intervallo, il quantile t lo allarga. Vince il primo |
| Intervalli di Confidenza e Test di Ipotesi | §30.3, intervallo per σ | gli estremi si ottengono «elevando al quadrato» quelli per σ² | si fa la radice quadrata |
| Intervalli di Confidenza e Test di Ipotesi | §30.5, intervallo per σ con s² = 0,05 | [0,166; 0,398] | [0,158; 0,380] |
| Probabilità e Teorema di Bayes | §3, passi 6 e 8, e §4 | P(A∩B) = 0,3125 e P(B) = 0,35 | P(A∩B) = 0,75 − 0,40 = 0,35 e P(B) = 0,3875; l'unione 0,7875 è giusta. Gli stessi numeri sono nella Simulazione d'Esame 18 Dicembre 2025 Risolta |
| Probabilità e Teorema di Bayes | §21.2 | l'esercizio su streaming e Binomiale è attribuito al 5 febbraio | è del 19 febbraio; il 5 febbraio l'Esercizio 2 è su caffè e dolcetti, senza Binomiale. Lo stesso scambio è nel Dossier, §3.3. Nella mappa del Dossier, §1, la riga del 19 febbraio è giusta; in quella del 5 febbraio «+ Binomiale» va tolto |
| Probabilità e Teorema di Bayes; Esami 2026 - Dossier e Template | §21.2; §3.3, blocco «5 feb» | `(1-.50)*.4 / (1-.64)` = 0,8333 | la riga dà 0,5556. Il fattore giusto è 0,6, cioè P(A′): `(1-.50)*.6 / (1-.64)` = 0,8333, come nello svolto del 19 febbraio |
| Probabilità e Teorema di Bayes | §21.4, Binomiale (12; 0,061) | P(X ≥ 2) = 0,131 | P(X ≥ 2) = 0,164; 0,131 è P(X = 2) |
| Esami 2026 - Dossier e Template | §3.4, 6 luglio | verifica se 0,5 sta nell'intervallo per σ | il testo chiede 0,3 |
| Esami Svolti/Esame 05 Febbraio 2026 - Svolto | Esercizio 4, s e s² | 1,0236 e 1,0477 | 0,9876 e 0,9754; t e gli intervalli scritti sotto sono giusti |
| Esami Svolti/Esame 10 Aprile 2026 - Svolto | Esercizio 4, quantile della t | t con 10 gradi di libertà = 2,201 | i gradi di libertà sono 11; il valore 2,201 è quello giusto per 11 |
| Esami Svolti/Esame 25 Giugno 2026 - Svolto | Esercizio 4, s | 1,6932 | 1,6925 |
| Esami Svolti/Esame 19 Febbraio 2026 - Svolto | Esercizio 4, s | 4,6387 | 4,6380 |

### Precisazioni

Punti incompleti o poco chiari, non errori di calcolo in un risultato.

| Nota | Punto | Scritto | Precisazione |
|---|---|---|---|
| Probabilità e Teorema di Bayes | §21.3, 6 luglio | usare errore al posto di nessun errore sposta la risposta «da 0.664 a 0.335» | 0,335 è P(smartphone dato nessun errore), cioè 1 − 0,664. Scambiando l'evento si ottiene P(computer dato errore) = 0,426 |
| Esami 2026 - Dossier e Template | §3.3, 8 giugno | P(1 ≤ X ≤ 3) = «0.65+0.20*...» | il conto è rimasto a metà: 0,25 + 0,30 + 0,20 = 0,75 |
