# formule, percentuali arrotondate
x <- c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20)
m <- sum(x) / 10
s <- sqrt(sum((x - m)^2) / 9)
statistica <- round((m - 20) * sqrt(10) / s, 3)
p_value <- round(1 - pt((m - 20) * sqrt(10) / s, 9), 3)
decisione <- "non rifiuto"
ic_media <- round(m + c(-1, 1) * 1.96 * sqrt(8) / sqrt(10), 2)
p <- length(x[x >= 18]) / length(x)
p_sufficienti <- 100 * p
ic_proporzione <- round(100 * c(p - 1.96 * sqrt(p * (1 - p) / 10), p + 1.96 * sqrt(p * (1 - p) / 10)), 1)
