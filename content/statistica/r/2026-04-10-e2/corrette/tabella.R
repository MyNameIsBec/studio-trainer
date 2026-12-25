# tabella doppia e somma delle probabilità di Poisson con la formula
tab <- rbind(segue = 0.6 * c(0.75, 0.25), non_segue = 0.4 * c(0.35, 0.65))
colnames(tab) <- c("supera", "non_supera")
p_supera <- sum(tab[, "supera"])
p_nonsegue_dato_nonsupera <- prop.table(tab, 2)["non_segue", "non_supera"]
distribuzione <- "Poissoniana"
k <- 0:3
p_almeno4 <- 1 - sum(3^k * exp(-3) / factorial(k))
