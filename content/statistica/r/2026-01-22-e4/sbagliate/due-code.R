# fallisce: p_nota, p_ignota, decisione_ignota
# p-value a due code, ma l'ipotesi alternativa è unilaterale
x <- c(36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8)
n <- length(x)
media <- mean(x)
media
mu0 <- 37

# (a) Intervallo con varianza nota: normale
es_nota <- sqrt(2 / n)
ic_nota <- media + c(-1, 1) * qnorm(0.975) * es_nota
ic_nota

# (b) Test con varianza nota, coda sinistra
statistica_nota <- (media - mu0) / es_nota
p_nota <- 2 * pnorm(-abs(statistica_nota))
decisione_nota <- ifelse(p_nota < 0.05, "rifiuto", "non rifiuto")
c(statistica_nota, p_nota)
decisione_nota

# (c) Varianza ignota: t di Student con n - 1 gradi di libertà
s <- sd(x)
s
es_ignota <- s / sqrt(n)
ic_ignota <- media + c(-1, 1) * qt(0.975, n - 1) * es_ignota
ic_ignota
statistica_ignota <- (media - mu0) / es_ignota
p_ignota <- 2 * pt(-abs(statistica_ignota), n - 1)
decisione_ignota <- ifelse(p_ignota < 0.05, "rifiuto", "non rifiuto")
c(statistica_ignota, p_ignota)
decisione_ignota

# confronto fra le ampiezze
c(nota = diff(ic_nota), ignota = diff(ic_ignota))
piu_ampio <- ifelse(diff(ic_nota) > diff(ic_ignota), "nota", "ignota")
piu_ampio
