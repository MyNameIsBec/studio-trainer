# modello scritto per esteso, celle con interaction(), valori arrotondati
attach(LifeCycleSavings)
dpi_cat <- cut(dpi, c(0, quantile(dpi, c(1/3, 2/3)), Inf), labels = c("Basso", "Medio", "Alto"))
ddpi_cat <- cut(ddpi, c(0, 3, 20), labels = c("Bassa", "Alta"))
medie_dpi <- round(sapply(split(sr, dpi_cat), mean), 2)
medie_ddpi <- round(sapply(split(sr, ddpi_cat), mean), 2)
cella <- interaction(dpi_cat, ddpi_cat)
medie_celle <- tapply(sr, cella, mean)
boxplot(sr ~ cella)
tab_anova <- anova(lm(sr ~ dpi_cat + ddpi_cat + dpi_cat:ddpi_cat))
decisioni <- ifelse(tab_anova[1:3, 5] < 0.05, "rifiuto", "non rifiuto")
per_fattore <- TukeyHSD(aov(sr ~ dpi_cat + ddpi_cat + dpi_cat:ddpi_cat))
p_tukey_dpi <- round(per_fattore$dpi_cat[, "p adj"], 4)
coppie_dpi <- "nessuna"
p_tukey_ddpi <- round(per_fattore$ddpi_cat[, "p adj"], 5)
u <- TukeyHSD(aov(sr ~ cella))$cella
coppie_celle <- names(which(u[, "p adj"] < 0.05))
