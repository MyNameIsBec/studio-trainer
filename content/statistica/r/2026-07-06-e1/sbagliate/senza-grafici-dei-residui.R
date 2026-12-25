# fallisce: grafici, r2
# due soli grafici e R² corretto al posto di R²
data(quakes)
d <- quakes

# 1. Variabili quantitative
v <- d[c("depth", "mag", "stations")]
summary(v)
medie <- sapply(v, mean)
mediane <- sapply(v, median)
deviazioni <- sapply(v, sd)


# unità di misura diverse: coefficiente di variazione
variabilita <- deviazioni / medie
variabilita
piu_variabile <- names(which.max(variabilita))

# 2. Classi di profondità
depth_class <- ifelse(d$depth <= mean(d$depth), "superficiale", "profondo")
freq_ass <- table(depth_class)
freq_rel <- prop.table(freq_ass)
freq_ass
freq_rel
mag_media <- tapply(d$mag, depth_class, mean)
mag_sd <- tapply(d$mag, depth_class, sd)
rbind(media = mag_media, sd = mag_sd)
boxplot(d$mag ~ depth_class, xlab = "Classe di profondità", ylab = "mag")

# 3. Classi di magnitudo
mag_class <- ifelse(d$mag >= quantile(d$mag, 0.75), "high", "standard")
tab_doppia <- table(depth_class, mag_class)
tab_cond <- prop.table(tab_doppia, 1)
tab_doppia
tab_cond
classe_high <- names(which.max(tab_cond[, "high"]))

# associazione tra due qualitative: chi-quadrato e V di Cramér
chisq.test(tab_doppia)

# 4. Relazione tra mag e stations
correlazione <- cor(d$mag, d$stations)
correlazione
modello <- lm(mag ~ stations, data = d)
sintesi <- summary(modello)
sintesi
r2 <- sintesi$adj.r.squared
t_pendenza <- sintesi$coefficients["stations", "t value"]
p_pendenza <- sintesi$coefficients["stations", "Pr(>|t|)"]
plot(d$stations, d$mag, xlab = "stations", ylab = "mag")
abline(modello, col = "red")

residui <- residuals(modello)
par(mfrow = c(1, 1))
shapiro.test(residui)
