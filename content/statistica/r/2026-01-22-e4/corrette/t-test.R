# t.test per la parte (c), regione critica per le decisioni
x <- c(36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8)
ic_nota <- round(c(mean(x) - 1.96 * sqrt(2) / sqrt(12), mean(x) + 1.96 * sqrt(2) / sqrt(12)), 2)
z <- (mean(x) - 37) / (sqrt(2) / sqrt(12))
statistica_nota <- round(z, 3)
p_nota <- 1 - pnorm(-z)
decisione_nota <- if (z < qnorm(0.05)) "Rifiuto" else "Non rifiuto"
ic_ignota <- t.test(x)$conf.int
prova <- t.test(x, mu = 37, alternative = "less")
statistica_ignota <- prova$statistic
p_ignota <- prova$p.value
decisione_ignota <- if (prova$statistic < qt(0.05, 11)) "Rifiuto" else "Non rifiuto"
piu_ampio <- "Nota"
