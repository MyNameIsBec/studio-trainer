# fallisce: tab_anova, diff_lstat
# rm_cat scritto per primo: con celle sbilanciate cambiano effetti principali e differenze di Tukey
library(MASS)
data(Boston)
d <- Boston

# Classi: terzili per lstat, mediana per rm
terzili <- quantile(d$lstat, c(0, 1/3, 2/3, 1))
terzili
lstat_cat <- cut(d$lstat, terzili, include.lowest = TRUE, labels = c("basso", "medio", "alto"))
rm_cat <- factor(ifelse(d$rm > median(d$rm), "molte", "poche"), levels = c("poche", "molte"))
d$lstat_cat <- lstat_cat
d$rm_cat <- rm_cat
table(d$lstat_cat, d$rm_cat)

# 1. Medie
medie_lstat <- tapply(d$medv, d$lstat_cat, mean)
medie_rm <- tapply(d$medv, d$rm_cat, mean)
medie_celle <- tapply(d$medv, list(d$lstat_cat, d$rm_cat), mean)
medie_lstat
medie_rm
medie_celle

# 2. Grafici
boxplot(medv ~ rm_cat * lstat_cat, data = d, xlab = "Stanze e status", ylab = "medv")
interaction.plot(d$lstat_cat, d$rm_cat, d$medv, xlab = "Classe di lstat", ylab = "Media di medv", trace.label = "Stanze")

# 3. ANOVA con interazione
m <- aov(medv ~ rm_cat * lstat_cat, data = d)
tab_anova <- anova(m)
tab_anova
p <- tab_anova[1:3, "Pr(>F)"]
decisioni <- ifelse(p < 0.05, "rifiuto", "non rifiuto")
decisioni
# celle sbilanciate: controllo con i fattori nell'altro ordine
anova(aov(medv ~ rm_cat * lstat_cat, data = d))

# ipotesi
shapiro.test(residuals(m))
bartlett.test(medv ~ interaction(lstat_cat, rm_cat), data = d)

# 4. Confronti multipli
tukey <- TukeyHSD(m)
tukey
diff_lstat <- tukey$lstat_cat[, "diff"]
coppie_lstat <- names(which(tukey$lstat_cat[, "p adj"] < 0.05))
p_celle <- tukey$`rm_cat:lstat_cat`[, "p adj"]
coppie_celle <- names(which(p_celle < 0.05))
coppie_celle
