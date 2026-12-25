# modello con la sola media: confint() e la sua tabella dei coefficienti
x <- c(38.4, 41.2, 39.7, 42.5, 40.1, 37.9, 43.0, 39.2, 41.8, 40.6, 38.8, 42.1)
ic_99_media <- confint(lm(x ~ 1), level = 0.99)
scarto <- summary(lm(I(x - 40) ~ 1))$coefficients
statistica <- scarto[1, "t value"]
p_value <- scarto[1, "Pr(>|t|)"]
decisione <- ifelse(p_value > 0.05, "non rifiuto", "rifiuto")
stima_p <- 18
es <- sqrt(18 * 82 / 100)
ic_99_p <- c(18 - 2.576 * es, 18 + 2.576 * es)
