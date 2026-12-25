# aggregate, classi con ifelse, coppie lette dalle righe di Tukey
d <- LifeCycleSavings
d$dpi_cat <- factor(ifelse(d$dpi <= quantile(d$dpi, 1/3), "basso", ifelse(d$dpi <= quantile(d$dpi, 2/3), "medio", "alto")))
d$ddpi_cat <- ifelse(d$ddpi <= 3, "bassa", "alta")
medie_dpi <- aggregate(sr ~ dpi_cat, d, mean)
medie_ddpi <- aggregate(sr ~ ddpi_cat, d, mean)
medie_celle <- aggregate(sr ~ ddpi_cat + dpi_cat, d, mean)
boxplot(sr ~ ddpi_cat + dpi_cat, data = d)
m <- aov(sr ~ dpi_cat * ddpi_cat, data = d)
tab_anova <- summary(m)
decisioni <- c("Rifiuto", "Rifiuto", "Non rifiuto")
tk <- TukeyHSD(m)
p_tukey_dpi <- tk$dpi_cat[, "p adj"]
coppie_dpi <- rownames(tk$dpi_cat)[tk$dpi_cat[, "p adj"] < 0.05]
p_tukey_ddpi <- tk$ddpi_cat[, "p adj"]
coppie_celle <- rownames(tk[[3]])[tk[[3]][, "p adj"] < 0.05]
