# rm_cat per primo: cambiano effetti principali e differenze di Tukey; coppie scritte al contrario
library(MASS)
d <- Boston
d$lstat_cat <- factor(ifelse(d$lstat <= quantile(d$lstat, 1/3), "basso", ifelse(d$lstat <= quantile(d$lstat, 2/3), "medio", "alto")))
d$rm_cat <- ifelse(d$rm <= median(d$rm), "poche", "molte")
medie_lstat <- aggregate(medv ~ lstat_cat, d, mean)
medie_rm <- aggregate(medv ~ rm_cat, d, mean)
medie_celle <- aggregate(medv ~ rm_cat + lstat_cat, d, mean)
boxplot(medv ~ lstat_cat + rm_cat, data = d)
m <- aov(medv ~ rm_cat * lstat_cat, data = d)
tab_anova <- summary(m)
decisioni <- rep("Rifiuto", 3)
tk <- TukeyHSD(m)
diff_lstat <- tk$lstat_cat[, "diff"]
coppie_lstat <- rownames(tk$lstat_cat)[tk$lstat_cat[, "p adj"] < 0.05]
coppie_celle <- rownames(tk[[3]])[tk[[3]][, "lwr"] * tk[[3]][, "upr"] > 0]
