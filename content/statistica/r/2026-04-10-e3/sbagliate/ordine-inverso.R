# fallisce: tab_anova, p_tukey_dpi, p_tukey_ddpi
# ddpi_cat scritto per primo: con celle non tutte uguali cambiano effetti principali e Tukey
data(LifeCycleSavings)
d <- LifeCycleSavings

# Classi: terzili per dpi, mediana per ddpi
terzili <- quantile(d$dpi, c(0, 1/3, 2/3, 1))
terzili
dpi_cat <- cut(d$dpi, terzili, include.lowest = TRUE, labels = c("basso", "medio", "alto"))
ddpi_cat <- factor(ifelse(d$ddpi > median(d$ddpi), "alta", "bassa"), levels = c("bassa", "alta"))
d$dpi_cat <- dpi_cat
d$ddpi_cat <- ddpi_cat
table(d$dpi_cat, d$ddpi_cat)

# 1. Medie
medie_dpi <- tapply(d$sr, d$dpi_cat, mean)
medie_ddpi <- tapply(d$sr, d$ddpi_cat, mean)
medie_celle <- tapply(d$sr, list(d$dpi_cat, d$ddpi_cat), mean)
medie_dpi
medie_ddpi
medie_celle

# 2. Grafici
boxplot(sr ~ dpi_cat * ddpi_cat, data = d, xlab = "Reddito e crescita", ylab = "sr")
interaction.plot(d$dpi_cat, d$ddpi_cat, d$sr, xlab = "Classe di reddito", ylab = "Media di sr", trace.label = "Crescita")

# 3. ANOVA con interazione
m <- aov(sr ~ ddpi_cat * dpi_cat, data = d)
tab_anova <- anova(m)
tab_anova
p <- tab_anova[1:3, "Pr(>F)"]
decisioni <- ifelse(p < 0.05, "rifiuto", "non rifiuto")
decisioni
# celle non tutte uguali: controllo con i fattori nell'altro ordine
anova(aov(sr ~ ddpi_cat * dpi_cat, data = d))

# ipotesi
shapiro.test(residuals(m))
bartlett.test(sr ~ interaction(dpi_cat, ddpi_cat), data = d)

# 4. Confronti multipli
tukey <- TukeyHSD(m)
tukey
p_tukey_dpi <- tukey$dpi_cat[, "p adj"]
coppie_dpi <- names(which(p_tukey_dpi < 0.05))
p_tukey_ddpi <- tukey$ddpi_cat[, "p adj"]
p_celle <- tukey$`ddpi_cat:dpi_cat`[, "p adj"]
coppie_celle <- names(which(p_celle < 0.05))
coppie_celle
