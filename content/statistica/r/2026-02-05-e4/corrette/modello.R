# modello con la sola media, valori arrotondati
x <- c(78.5, 81.2, 79.8, 82.0, 80.5, 79.9, 80.1, 79.7, 81.0, 78.8, 79.5, 80.3)
m <- lm(I(x - 80) ~ 1)
r <- summary(m)$coefficients
statistica <- round(r[3], 3)
p_value <- round(r[4] / 2, 3)
decisione <- "non rifiuto"
ic_media <- round(80 + confint(m), 2)
v <- summary(m)$sigma^2
ic_varianza <- round(c(11 * v / 21.92005, 11 * v / 3.815748), 3)
ic_dev_std <- round(sqrt(11 * v / c(21.92005, 3.815748)), 3)
