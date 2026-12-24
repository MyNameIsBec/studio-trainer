# percentuali arrotondate, coda superiore, passando dai premium
p_film <- 100 * (0.4 * 0.85 + 0.6 * 0.5)
premium_nofilm <- 0.4 * (1 - 0.85) / 0.36
p_nopremium_dato_nofilm <- round(100 * (1 - premium_nofilm), 1)
p_almeno15 <- round(100 * pbinom(14, 20, 0.4, lower.tail = FALSE), 3)
