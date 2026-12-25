# formule a mano, quantili letti sulle tavole, zona di rifiuto, valori arrotondati
x <- c(38.4, 41.2, 39.7, 42.5, 40.1, 37.9, 43.0, 39.2, 41.8, 40.6, 38.8, 42.1)
n <- 12
m <- sum(x) / n
s2 <- (sum(x^2) - n * m^2) / (n - 1)
es <- sqrt(s2 / n)
ic_99_media <- round(c(m - 3.106 * es, m + 3.106 * es), 2)
statistica <- (40 - m) / es
decisione <- if (abs(statistica) > 2.201) "Rifiuto" else "Non rifiuto"
p_value <- round(2 * pt(-abs(statistica), 11), 3)
stima_p <- 0.18
ic_99_p <- 0.18 + c(-1, 1) * 2.58 * sqrt(0.18 * 0.82) / 10
