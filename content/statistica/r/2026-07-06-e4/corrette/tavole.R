# quantili letti sulle tavole, valori arrotondati, scritta senza accento
x <- c(2.8, 3.4, 3.1, 3.6, 3.0, 3.7, 3.3, 3.5, 2.9, 3.6, 3.1, 3.4)
z <- sqrt(12) * (mean(x) - 3.2) / 0.3
statistica <- round(z, 3)
decisione <- if (z > 1.645) "Rifiuto" else "Non rifiuto"
p_value <- round(1 - pnorm(z), 3)
varianza <- cov(x, x)
deviazione <- round(sqrt(varianza), 3)
ic_varianza <- round(c(11 * varianza / 21.920, 11 * varianza / 3.816), 4)
ic_sigma <- round(sqrt(c(11 * varianza / 21.920, 11 * varianza / 3.816)), 3)
sigma_nota <- 0.09^0.5
appartiene <- "Si"
