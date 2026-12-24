# fallisce: coppie_tension, coppie_celle
# elenca le coppie con p-value alto, cioè quelle che non differiscono
data(warpbreaks)
d <- warpbreaks

# 1. Medie
medie_wool <- tapply(d$breaks, d$wool, mean)
medie_tension <- tapply(d$breaks, d$tension, mean)
medie_celle <- tapply(d$breaks, list(d$wool, d$tension), mean)
medie_wool
medie_tension
medie_celle

# 2. Grafici
boxplot(breaks ~ wool * tension, data = d, xlab = "Lana e tensione", ylab = "Rotture")
interaction.plot(d$tension, d$wool, d$breaks, xlab = "Tensione", ylab = "Media delle rotture", trace.label = "Lana")

# 3. ANOVA con interazione
m <- aov(breaks ~ wool * tension, data = d)
tab_anova <- anova(m)
tab_anova
p <- tab_anova[1:3, "Pr(>F)"]
decisioni <- ifelse(p < 0.05, "rifiuto", "non rifiuto")
decisioni

# ipotesi: normalità dei residui e varianze uguali
shapiro.test(residuals(m))
bartlett.test(breaks ~ interaction(wool, tension), data = d)

# 4. Confronti multipli
tukey <- TukeyHSD(m)
tukey
p_tukey_tension <- tukey$tension[, "p adj"]
coppie_tension <- names(which(p_tukey_tension > 0.05))
p_celle <- tukey$`wool:tension`[, "p adj"]
coppie_celle <- names(which(p_celle > 0.05))
coppie_celle
