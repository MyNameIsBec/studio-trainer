# fallisce: p_almeno15
# conta chi guarda film (0,64) e non chi ha il premium (0,40)
p_premium <- 0.40
p_film_dato_premium <- 0.85
p_film_dato_nopremium <- 0.50

# 1. Probabilità totale
p_film <- p_film_dato_premium * p_premium + p_film_dato_nopremium * (1 - p_premium)
p_film

# 2. Bayes sui complementari
p_nopremium_dato_nofilm <- (1 - p_film_dato_nopremium) * (1 - p_premium) / (1 - p_film)
p_nopremium_dato_nofilm

# 3. Numero di premium su 20: binomiale con n = 20 e p = 0.40
p_almeno15 <- 1 - pbinom(14, size = 20, prob = p_film)
p_almeno15
# valore atteso e deviazione standard, per il commento
c(media = 20 * p_premium, sd = sqrt(20 * p_premium * (1 - p_premium)))
