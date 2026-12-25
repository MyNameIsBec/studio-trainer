# fallisce: tab_anova, decisioni
# fattori nell'altro ordine: con celle sbilanciate cambia l'effetto della profondità; i confronti tra le combinazioni no
data(quakes)
d <- quakes
d$depth_class <- factor(ifelse(d$depth <= mean(d$depth), "superficiale", "profondo"))
d$mag_class <- factor(ifelse(d$mag >= quantile(d$mag, 0.75), "high", "standard"))
table(d$depth_class, d$mag_class)

# 1. Medie
medie_depth <- tapply(d$stations, d$depth_class, mean)
medie_mag <- tapply(d$stations, d$mag_class, mean)
medie_combinazioni <- tapply(d$stations, list(d$depth_class, d$mag_class), mean)
medie_depth
medie_mag
medie_combinazioni

# 2. Grafici
par(mfrow = c(1, 2))
boxplot(stations ~ depth_class + mag_class, data = d, las = 2, cex.axis = 0.6, xlab = "", ylab = "stations")
interaction.plot(d$mag_class, d$depth_class, d$stations, xlab = "mag_class", ylab = "stations (media)", trace.label = "depth_class")
par(mfrow = c(1, 1))

# 3. ANOVA a due vie con interazione
modello <- aov(stations ~ mag_class * depth_class, data = d)
tab_anova <- anova(modello)
tab_anova
decisioni <- ifelse(tab_anova[c("depth_class", "mag_class", "mag_class:depth_class"), "Pr(>F)"] < 0.05, "rifiuto", "non rifiuto")
decisioni

# 4. Confronti multipli tra le combinazioni
confronti <- TukeyHSD(modello)
confronti
p_tukey <- confronti[["mag_class:depth_class"]][, "p adj"]
coppie <- names(p_tukey)[p_tukey < 0.05]
coppie

# assunzioni
tapply(d$stations, list(d$depth_class, d$mag_class), sd)
bartlett.test(stations ~ interaction(depth_class, mag_class), data = d)
qqnorm(residuals(modello))
qqline(residuals(modello))
