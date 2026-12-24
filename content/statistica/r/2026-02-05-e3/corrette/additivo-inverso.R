# modello additivo con npreg_cat per primo, etichette delle celle scambiate, dplyr
library(MASS)
library(dplyr)
q <- Pima.tr |> mutate(npreg_cat = c("basso", "medio", "alto")[1 + (npreg > 1) + (npreg > 4)])
npreg_cat <- q$npreg_cat
q$npreg_cat <- factor(q$npreg_cat, levels = c("alto", "medio", "basso"))
medie_type <- q |> group_by(type) |> summarise(m = mean(glu))
medie_npreg <- q |> group_by(npreg_cat) |> summarise(m = mean(glu))
medie_celle <- q |> group_by(npreg_cat, type) |> summarise(m = mean(glu), .groups = "drop")
boxplot(glu ~ type + npreg_cat, data = q)
tab_anova <- anova(lm(glu ~ npreg_cat * type, data = q))
decisioni <- ifelse(tab_anova[2:3, 5] < 0.05, "rifiuto", "non rifiuto")
u <- TukeyHSD(aov(glu ~ npreg_cat + type, data = q))$npreg_cat
p_tukey_npreg <- u[, "p adj"]
coppie_npreg <- rownames(u)[u[, "p adj"] < 0.05]
q$cella <- paste(q$npreg_cat, q$type, sep = ".")
v <- TukeyHSD(aov(glu ~ cella, data = q))$cella
coppie_celle <- rownames(v)[v[, "p adj"] < 0.05]
