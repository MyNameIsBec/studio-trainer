# modello scritto per esteso, celle con interaction(), valori arrotondati
attach(MASS::Pima.tr)
npreg_cat <- cut(npreg, c(-1, 1, 4, 14), c("Basso", "Medio", "Alto"))
medie_type <- sapply(split(glu, type), mean)
medie_npreg <- round(sapply(split(glu, npreg_cat), mean), 2)
gruppo <- interaction(type, npreg_cat)
medie_celle <- tapply(glu, gruppo, mean)
stripchart(glu ~ gruppo, vertical = TRUE)
completo <- lm(glu ~ type + npreg_cat + type:npreg_cat)
tab_anova <- anova(completo)
decisioni <- c("Rifiuto", "Non rifiuto", "Non rifiuto")
per_tukey <- aov(glu ~ type + npreg_cat + type:npreg_cat)
p_tukey_npreg <- round(TukeyHSD(per_tukey, "npreg_cat")$npreg_cat[, 4], 3)
coppie_npreg <- "nessuna"
celle <- TukeyHSD(aov(glu ~ gruppo))$gruppo
coppie_celle <- names(which(celle[, "p adj"] < 0.05))
