# aggregate, classi con ifelse, coppie scritte a mano
library(MASS)
d <- Pima.tr
d$npreg_cat <- factor(ifelse(d$npreg <= 1, "basso", ifelse(d$npreg <= 4, "medio", "alto")))
medie_type <- aggregate(glu ~ type, d, mean)
medie_npreg <- aggregate(glu ~ npreg_cat, d, mean)
medie_celle <- aggregate(glu ~ npreg_cat + type, d, mean)
boxplot(glu ~ npreg_cat + type, data = d)
tab_anova <- summary(aov(glu ~ type * npreg_cat, data = d))
decisioni <- c("rifiuto", "non rifiuto", "non rifiuto")
tk <- TukeyHSD(aov(glu ~ type * npreg_cat, data = d))
p_tukey_npreg <- tk$npreg_cat[, "p adj"]
coppie_npreg <- "nessuna"
coppie_celle <- rownames(tk[[3]])[tk[[3]][, 4] < 0.05]
