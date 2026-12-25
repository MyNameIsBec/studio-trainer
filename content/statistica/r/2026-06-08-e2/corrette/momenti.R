# E(X^2) - E(X)^2, eventi complementari, prodotto di matrici, percentuali
p <- c(0.1, 0.25, NA, 0.2, 0.15)
p[3] <- 1 - sum(p, na.rm = TRUE)
k <- p[3]
prob_almeno_2 <- 100 * (1 - p[1] - p[2])
prob_da_1_a_3 <- 1 - p[1] - p[5]
valore_atteso <- 0:4 %*% p
varianza <- sum((0:4)^2 * p) - valore_atteso^2
deviazione <- round(varianza^0.5, 2)
prob_nessuna_in_due <- prod(rep(p[1], 2))
