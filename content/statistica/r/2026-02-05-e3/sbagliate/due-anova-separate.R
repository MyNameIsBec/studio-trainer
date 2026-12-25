# fallisce: tab_anova, decisioni, p_tukey_npreg, coppie_npreg
# somme dei quadrati di due ANOVA a una via: ogni fattore ignora l'altro
library(MASS)
data(Pima.tr)
d <- Pima.tr

# Classi con i terzili
terzili <- quantile(d$npreg, c(0, 1/3, 2/3, 1))
terzili
npreg_cat <- cut(d$npreg, terzili, include.lowest = TRUE, labels = c("basso", "medio", "alto"))
d$npreg_cat <- npreg_cat
table(d$type, d$npreg_cat)

# 1. Medie
medie_type <- tapply(d$glu, d$type, mean)
medie_npreg <- tapply(d$glu, d$npreg_cat, mean)
medie_celle <- tapply(d$glu, list(d$type, d$npreg_cat), mean)
medie_type
medie_npreg
medie_celle

# 2. Grafici
boxplot(glu ~ type * npreg_cat, data = d, xlab = "Diabete e gravidanze", ylab = "Glucosio")
interaction.plot(d$npreg_cat, d$type, d$glu, xlab = "Gravidanze", ylab = "Media di glu", trace.label = "Diabete")

# 3. ANOVA con interazione
m <- aov(glu ~ type * npreg_cat, data = d)
una <- anova(aov(glu ~ type, data = d)); due <- anova(aov(glu ~ npreg_cat, data = d))
tab_anova <- rbind(una[1, ], due[1, ], anova(m)[3:4, ])
tab_anova
p <- tab_anova[1:3, "Pr(>F)"]
decisioni <- ifelse(p < 0.05, "rifiuto", "non rifiuto")
decisioni
# celle sbilanciate: con i fattori nell'altro ordine gli effetti principali cambiano
anova(aov(glu ~ npreg_cat * type, data = d))

# ipotesi
shapiro.test(residuals(m))
bartlett.test(glu ~ interaction(type, npreg_cat), data = d)

# 4. Confronti multipli
tukey <- TukeyHSD(m)
tukey
p_tukey_npreg <- TukeyHSD(aov(glu ~ npreg_cat, data = d))$npreg_cat[, "p adj"]
coppie_npreg <- names(which(p_tukey_npreg < 0.05))
p_celle <- tukey$`type:npreg_cat`[, "p adj"]
coppie_celle <- names(which(p_celle < 0.05))
coppie_celle
