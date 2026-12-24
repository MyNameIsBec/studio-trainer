# modello binomiale con la sola intercetta, intervallo di Wald, percentuali
m <- glm(cbind(48, 32) ~ 1, family = binomial(link = "identity"))
stima_p <- 100 * coef(m)
ic_95 <- 100 * confint.default(m, level = 0.95)
esiti <- c("diminuisce", "aumenta")
ampiezza_n_maggiore <- esiti[1]
ampiezza_99 <- esiti[2]
