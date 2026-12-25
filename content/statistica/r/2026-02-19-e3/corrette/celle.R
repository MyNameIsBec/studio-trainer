# lm + anova, interaction() per le celle, valori arrotondati
attach(MASS::Boston)
lstat_cat <- cut(lstat, c(0, quantile(lstat, c(1/3, 2/3)), 100), labels = c("Basso", "Medio", "Alto"))
rm_cat <- c("poche", "molte")[1 + (rm > median(rm))]
medie_lstat <- round(sapply(split(medv, lstat_cat), mean), 2)
medie_rm <- tapply(medv, rm_cat, mean)
cella <- interaction(rm_cat, lstat_cat)
medie_celle <- round(tapply(medv, cella, mean), 2)
boxplot(medv ~ cella)
fit <- lm(medv ~ lstat_cat + rm_cat + lstat_cat:rm_cat)
tab_anova <- anova(fit)
decisioni <- ifelse(tab_anova$`Pr(>F)`[1:3] < 0.05, "rifiuto", "non rifiuto")
diff_lstat <- c("Basso-Medio" = 9.24, "Basso-Alto" = 16.09, "Medio-Alto" = 6.85)
coppie_lstat <- c("Basso-Medio", "Basso-Alto", "Medio-Alto")
u <- TukeyHSD(aov(medv ~ cella))$cella
coppie_celle <- names(which(u[, "p adj"] < 0.05))
