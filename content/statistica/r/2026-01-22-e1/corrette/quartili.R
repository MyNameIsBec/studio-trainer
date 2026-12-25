# IQR su mediana in percentuale
d <- airquality[complete.cases(airquality), ]
n_oss <- sum(complete.cases(airquality))
variabilita <- sapply(d[1:4], function(x) 100 * diff(quantile(x, c(0.25, 0.75), names = FALSE)) / quantile(x, 0.5, names = FALSE))
piu_variabile <- names(sort(variabilita, decreasing = TRUE))[1]
for (k in 1:4) plot(density(d[[k]]))
temp_media <- with(d, by(Temp, Month, mean))
temp_media <- c(temp_media)
plot(temp_media)
ozono_alto <- ifelse(d$Ozone <= 31, "0", "1")
tab_doppia <- table(ozono_alto, d$Month)
tab_cond <- prop.table(tab_doppia, 2)
plot(d$Wind, d$Ozone)
modello <- lm(Ozone ~ 1 + Wind, d)
correlazione <- cov(d$Wind, d$Ozone) / (sd(d$Wind) * sd(d$Ozone))
t_pendenza <- summary(modello)$coefficients[2, 3]
p_pendenza <- summary(modello)$coefficients[2, 4]
r2 <- correlazione^2
previsione <- predict(modello, list(Wind = 12))
plot(modello)
