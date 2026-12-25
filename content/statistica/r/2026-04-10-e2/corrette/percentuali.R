# percentuali arrotondate, coda superiore
p_supera <- 59
p_nonsegue_dato_nonsupera <- round(100 * (1 - 0.25 * 0.6 / 0.41), 1)
distribuzione <- "Distribuzione di Poisson"
p_almeno4 <- round(100 * ppois(3, 3, lower.tail = FALSE), 1)
