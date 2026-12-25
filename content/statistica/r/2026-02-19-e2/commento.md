**1.** Gli utenti con e senza premium formano una partizione, quindi per la probabilità totale
P(B) = 0,85 · 0,40 + 0,50 · 0,60 = 0,34 + 0,30 = **0,64**.
Il 64% degli utenti guarda almeno un film nella settimana.

**2.** Si applica Bayes ai complementari. Chi non ha il premium non guarda film con probabilità 1 − 0,50 = 0,50; in generale P(Bᶜ) = 1 − 0,64 = 0,36. Quindi
P(Aᶜ | Bᶜ) = 0,50 · 0,60 / 0,36 = 0,30 / 0,36 = **0,833**.
Fra gli utenti che non hanno guardato film, l'83,3% non ha il premium, contro il 60% fra tutti gli utenti: non guardare film è un indizio forte dell'assenza dell'abbonamento.

**3.** Il numero X di abbonati premium fra 20 utenti indipendenti, ciascuno con probabilità 0,40, ha distribuzione binomiale con n = 20 e p = 0,40. La probabilità è
P(X ≥ 15) = 1 − P(X ≤ 14) = **0,00161**, cioè lo 0,161%.
È un evento molto raro: in media ci si aspettano 8 abbonati su 20, con deviazione standard 2,2, e 15 è più di tre deviazioni standard sopra la media. Se succedesse davvero, verrebbe da dubitare che la quota di premium sia 0,40 o che gli utenti siano stati scelti a caso.
