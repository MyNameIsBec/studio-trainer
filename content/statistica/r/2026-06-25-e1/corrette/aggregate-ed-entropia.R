# aggregate(), entropia normalizzata al posto di Gini, aov(), percentuali
d <- as.data.frame(CO2)
medie <- colMeans(d[, 4:5])
mediane <- c(conc = median(d$conc), uptake = median(d$uptake))
deviazioni <- sqrt(diag(cov(d[, 4:5])))
variabilita <- 100 * c(IQR(d$conc) / median(d$conc), IQR(d$uptake) / median(d$uptake))
piu_variabile <- "conc"
boxplot(scale(d[, 4:5]))
media_pianta <- aggregate(uptake ~ Plant, data = d, FUN = mean)
max_pianta <- aggregate(uptake ~ Plant, data = d, FUN = max)
min_pianta <- aggregate(uptake ~ Plant, data = d, FUN = min)
ordine <- media_pianta[order(media_pianta$uptake), ]
pianta_piu_alta <- tail(ordine$Plant, 1)
pianta_piu_bassa <- ordine$Plant[1]
dotchart(ordine$uptake, labels = as.character(ordine$Plant))
freq_ass_type <- as.data.frame(table(d$Type))
freq_rel_type <- 100 * proportions(table(d$Type))
freq_ass_plant <- summary(d$Plant)
freq_rel_plant <- round(100 * summary(d$Plant) / nrow(d), 1)
entropia <- function(x) { p <- table(x) / length(x); -sum(p * log(p)) / log(length(p)) }
eterogeneita <- sapply(d[c("Type", "Plant")], entropia)
piu_eterogenea <- "Nessuna"
plot(uptake ~ conc, data = d)
correlazione <- cor(d[, 4:5])["conc", "uptake"]
modello <- aov(uptake ~ conc, data = d)
r2 <- 100 * summary.lm(modello)$r.squared
t_pendenza <- coef(summary.lm(modello))[2, 3]
p_pendenza <- summary(modello)[[1]][1, 5]
residui <- modello$residuals
plot(d$conc, residui)
