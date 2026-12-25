# formule con i quantili delle tavole, valori arrotondati
x <- c(63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4)
m <- sum(x) / 12
s2 <- (sum(x^2) - 12 * m^2) / 11
statistica <- round((m - 64) / sqrt(s2 / 12), 3)
p_value <- round(1 - pt((64 - m) / sqrt(s2 / 12), 11), 4)
decisione <- "rifiuto"
ic_media <- round(c(m - 1.96 * 0.5 / sqrt(12), m + 1.96 * 0.5 / sqrt(12)), 2)
ic_varianza <- round(c(11 * s2 / 21.920, 11 * s2 / 3.816), 3)
ic_dev_std <- round(sqrt(c(11 * s2 / 21.920, 11 * s2 / 3.816)), 3)
