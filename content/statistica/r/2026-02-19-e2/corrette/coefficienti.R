# formula della binomiale; al più 5 non premium
p_film <- 1 - (0.15 * 0.4 + 0.5 * 0.6)
p_nopremium_dato_nofilm <- round(0.3 / 0.36, 3)
k <- 0:5
p_almeno15 <- sum(choose(20, k) * 0.6^k * 0.4^(20 - k))
