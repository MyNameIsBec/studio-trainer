# fallisce: esecuzione, modello, r2, t_pendenza, p_pendenza, residui, grafici
# Life.Exp non esiste: il codice si ferma, ciò che precede resta corretto
dati <- as.data.frame(state.x77)

# 1. Income e regioni
summary(dati$Income)
reddito_media <- mean(dati$Income)
reddito_mediana <- median(dati$Income)
reddito_sd <- sd(dati$Income)
par(mfrow = c(1, 2))
hist(dati$Income, main = "Reddito pro capite", xlab = "Income", ylab = "Frequenza")
boxplot(dati$Income, main = "Reddito pro capite", ylab = "Income")
par(mfrow = c(1, 1))

dati$state.region <- state.region
state.region <- dati$state.region # la colonna come oggetto a sé: serve solo al correttore
n_stati <- table(dati$state.region)
reddito_regione <- tapply(dati$Income, dati$state.region, mean)
n_stati
reddito_regione

# 2. Illiteracy per regione
tapply(dati$Illiteracy, dati$state.region, summary)
analf_media <- tapply(dati$Illiteracy, dati$state.region, mean)
analf_mediana <- tapply(dati$Illiteracy, dati$state.region, median)
analf_sd <- tapply(dati$Illiteracy, dati$state.region, sd)
rbind(media = analf_media, mediana = analf_mediana, sd = analf_sd)
boxplot(Illiteracy ~ state.region, data = dati, xlab = "Regione", ylab = "Illiteracy (%)")

# 3. Classi di reddito
low_income <- ifelse(dati$Income <= quantile(dati$Income, 0.25), "low", "standard")
tab_doppia <- table(dati$state.region, low_income)
tab_cond <- prop.table(tab_doppia, 1)
tab_doppia
tab_cond

# associazione tra due qualitative: chi-quadrato e V di Cramér
prova <- chisq.test(tab_doppia)
prova
prova$expected
sqrt(unname(prova$statistic) / sum(tab_doppia))

# 4. Relazione tra Illiteracy e Life Exp
correlazione <- cor(dati$Illiteracy, dati$`Life Exp`)
correlazione
modello <- lm(Life.Exp ~ Illiteracy, data = dati)
sintesi <- summary(modello)
sintesi
r2 <- sintesi$r.squared
t_pendenza <- sintesi$coefficients["Illiteracy", "t value"]
p_pendenza <- sintesi$coefficients["Illiteracy", "Pr(>|t|)"]
plot(dati$Illiteracy, dati$`Life Exp`, xlab = "Illiteracy (%)", ylab = "Life Exp (anni)")
abline(modello, col = "red")

residui <- residuals(modello)
par(mfrow = c(1, 2))
plot(fitted(modello), residui, xlab = "Valori stimati", ylab = "Residui")
abline(h = 0, lty = 2)
qqnorm(residui)
qqline(residui)
par(mfrow = c(1, 1))
shapiro.test(residui)
