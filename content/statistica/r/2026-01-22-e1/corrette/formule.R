# formule a mano, deviazione standard con n in percentuale, valori arrotondati e senza nomi
a <- airquality[!is.na(airquality$Ozone) & !is.na(airquality$Solar.R), ]
attach(a)
n_oss <- length(Ozone)
cv <- function(x) sqrt(sum((x - mean(x))^2) / length(x)) / mean(x)
variabilita <- round(100 * c(cv(Ozone), cv(Solar.R), cv(Wind), cv(Temp)), 1)
piu_variabile <- c("Ozone", "Solar.R", "Wind", "Temp")[which.max(variabilita)]
par(mfrow = c(2, 2)); hist(Ozone); hist(Solar.R); hist(Wind); hist(Temp); par(mfrow = c(1, 1))
temp_media <- c()
for (m in 5:9) temp_media <- c(temp_media, round(mean(Temp[Month == m]), 2))
plot(5:9, temp_media, type = "l")
ozono_alto <- factor(as.numeric(Ozone > 31))
tab_doppia <- addmargins(table(Month, ozono_alto))
alto <- tapply(Ozone > 31, Month, mean)
tab_cond <- round(cbind(1 - alto, alto), 3)
plot(Wind, Ozone)
sxy <- sum((Wind - mean(Wind)) * (Ozone - mean(Ozone)))
sxx <- sum((Wind - mean(Wind))^2)
syy <- sum((Ozone - mean(Ozone))^2)
correlazione <- round(sxy / sqrt(sxx * syy), 3)
b1 <- sxy / sxx
b0 <- mean(Ozone) - b1 * mean(Wind)
modello <- lm(Ozone ~ Wind)
e <- Ozone - b0 - b1 * Wind
r2 <- round(1 - sum(e^2) / syy, 3)
t_pendenza <- b1 / sqrt(sum(e^2) / (n_oss - 2) / sxx)
p_pendenza <- 2 * pt(-abs(t_pendenza), n_oss - 2)
previsione <- round(b0 + b1 * 12, 1)
hist(e)
