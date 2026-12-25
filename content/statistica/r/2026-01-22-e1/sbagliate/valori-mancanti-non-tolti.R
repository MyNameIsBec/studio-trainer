# fallisce: n_oss, variabilita, temp_media, ozono_alto, tab_doppia, tab_cond, correlazione, modello, t_pendenza, r2, previsione
# valori mancanti ignorati funzione per funzione, non tolti all'inizio
data(airquality)

# 1. Valori mancanti
d <- airquality
n_oss <- nrow(d)
n_oss

# 2. Distribuzioni
v <- d[c("Ozone", "Solar.R", "Wind", "Temp")]
summary(v)
par(mfrow = c(2, 4))
for (nome in names(v)) hist(v[[nome]], main = nome, xlab = nome, ylab = "Frequenza")
for (nome in names(v)) boxplot(v[[nome]], main = nome)
par(mfrow = c(1, 1))

# unità di misura diverse: coefficiente di variazione
variabilita <- sapply(v, sd, na.rm = TRUE) / sapply(v, mean, na.rm = TRUE)
variabilita
piu_variabile <- names(which.max(variabilita))

# 3. Temperatura media nei mesi
temp_media <- tapply(d$Temp, d$Month, mean)
temp_media
plot(5:9, temp_media, type = "b", xlab = "Mese", ylab = "Temperatura media (°F)")

# 4. Ozono alto
ozono_alto <- ifelse(d$Ozone > median(d$Ozone, na.rm = TRUE), 1, 0)
tab_doppia <- table(d$Month, ozono_alto)
tab_doppia
tab_cond <- prop.table(tab_doppia, 1)
tab_cond

# 5. Ozone e Wind
plot(d$Wind, d$Ozone, xlab = "Wind (mph)", ylab = "Ozone (ppb)")
correlazione <- cor(d$Ozone, d$Wind, use = "complete.obs")
correlazione
modello <- lm(Ozone ~ Wind, data = d)
abline(modello, col = "red")
sintesi <- summary(modello)
sintesi
t_pendenza <- sintesi$coefficients[2, "t value"]
p_pendenza <- sintesi$coefficients[2, "Pr(>|t|)"]
r2 <- sintesi$r.squared

residui <- residuals(modello)
par(mfrow = c(1, 2))
plot(fitted(modello), residui, xlab = "Valori stimati", ylab = "Residui")
abline(h = 0, lty = 2)
qqnorm(residui)
qqline(residui)
par(mfrow = c(1, 1))
shapiro.test(residui)

previsione <- predict(modello, data.frame(Wind = 12))
previsione
# per una singola giornata: intervallo di previsione
predict(modello, data.frame(Wind = 12), interval = "prediction")
