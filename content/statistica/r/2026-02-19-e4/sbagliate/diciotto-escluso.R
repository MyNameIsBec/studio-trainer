# fallisce: p_sufficienti, ic_proporzione
# conta come sufficienti solo i voti maggiori di 18
x <- c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20)
n <- length(x)
media <- mean(x)
s <- sd(x)
c(media = media, s = s)

# 1. Test t, coda destra, livello 1%
statistica <- (media - 20) / (s / sqrt(n))
p_value <- pt(statistica, n - 1, lower.tail = FALSE)
decisione <- ifelse(p_value < 0.01, "rifiuto", "non rifiuto")
c(statistica = statistica, critico = qt(0.99, n - 1), p_value = p_value)
decisione

# 2. Varianza nota: normale
ic_media <- media + c(-1, 1) * qnorm(0.975) * sqrt(8 / n)
ic_media

# 3. Proporzione di sufficienti
p_sufficienti <- mean(x > 18)
p_sufficienti
errore <- sqrt(p_sufficienti * (1 - p_sufficienti) / n)
ic_proporzione <- p_sufficienti + c(-1, 1) * qnorm(0.975) * errore
ic_proporzione
# condizioni per l'approssimazione normale: almeno 5 successi e 5 insuccessi
c(successi = sum(x >= 18), insuccessi = sum(x < 18))
