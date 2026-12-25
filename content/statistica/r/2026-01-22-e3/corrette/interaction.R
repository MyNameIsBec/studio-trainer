# celle come un solo fattore: interaction() e Tukey sulle combinazioni
attach(warpbreaks)
medie_wool <- sapply(split(breaks, wool), mean)
medie_tension <- round(sapply(split(breaks, tension), mean), 2)
cella <- interaction(wool, tension)
medie_celle <- tapply(breaks, cella, mean)
boxplot(breaks ~ cella)
m <- aov(breaks ~ wool + tension + wool:tension)
tab_anova <- summary(m)
decisioni <- ifelse(tab_anova[[1]][["Pr(>F)"]][1:3] < .05, "rifiuto", "non rifiuto")
p_tukey_tension <- TukeyHSD(m, "tension")$tension[, "p adj"]
coppie_tension <- names(p_tukey_tension)[p_tukey_tension <= .05]
u <- TukeyHSD(aov(breaks ~ cella))$cella
coppie_celle <- rownames(u)[u[, "lwr"] > 0 | u[, "upr"] < 0]
