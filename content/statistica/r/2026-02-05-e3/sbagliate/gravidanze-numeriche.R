# fallisce: npreg_cat, medie_npreg, medie_celle, tab_anova, p_tukey_npreg, coppie_celle
# usa npreg numerica al posto delle tre classi
library(MASS)
data(Pima.tr)
d <- Pima.tr

# Classi con i terzili
terzili <- quantile(d$npreg, c(0, 1/3, 2/3, 1))
terzili
npreg_cat <- d$npreg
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
tab_anova <- anova(m)
tab_anova
p <- tab_anova[c(1, 3), "Pr(>F)"]
decisioni <- ifelse(p < 0.05, "rifiuto", "non rifiuto")
decisioni
# celle sbilanciate: con i fattori nell'altro ordine gli effetti principali cambiano
anova(aov(glu ~ npreg_cat * type, data = d))

# ipotesi
shapiro.test(residuals(m))


# 4. Confronti multipli
tukey <- TukeyHSD(aov(glu ~ type, data = d))
tukey
p_tukey_npreg <- NA
coppie_npreg <- names(which(p_tukey_npreg < 0.05))
coppie_celle <- "nessuna"
coppie_celle
