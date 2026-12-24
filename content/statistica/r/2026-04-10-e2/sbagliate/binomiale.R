# fallisce: distribuzione, p_almeno4
# usa una binomiale con un numero di prove inventato
p_segue <- 0.60
p_supera_dato_segue <- 0.75
p_supera_dato_nonsegue <- 0.35

# 1. Probabilità totale
p_supera <- p_supera_dato_segue * p_segue + p_supera_dato_nonsegue * (1 - p_segue)
p_supera

# 2. Bayes sui complementari
p_nonsegue_dato_nonsupera <- (1 - p_supera_dato_nonsegue) * (1 - p_segue) / (1 - p_supera)
p_nonsegue_dato_nonsupera

# 3. Arrivi in un'ora con media 3: Poisson
distribuzione <- "binomiale"
p_almeno4 <- 1 - pbinom(3, 10, 0.3)
p_almeno4
