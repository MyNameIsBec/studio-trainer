# dplyr, entropia, aov, percentuali
library(MASS)
library(dplyr)
p <- as_tibble(Pima.tr)
boxplot(p$bmi, p$glu)
estremi_classi <- reframe(p, q = quantile(glu, 0:4 / 4))$q
p <- mutate(p, classe = case_when(glu <= 100 ~ "Q1", glu <= 120.5 ~ "Q2", glu <= 144 ~ "Q3", TRUE ~ "Q4"))
freq_classi <- count(p, classe)
freq_ass <- count(p, type)
freq_rel <- p |> count(type) |> transmute(type, perc = 100 * n / sum(n))
f <- freq_rel$perc / 100
eterogeneita <- -sum(f * log(f))
g <- group_by(p, type)
glu_media <- summarise(g, m = mean(glu))
glu_mediana <- summarise(g, m = median(glu))
glu_sd <- summarise(g, s = sqrt(mean((glu - mean(glu))^2)))
boxplot(split(p$glu, p$type))
plot(glu ~ bmi, data = p)
modello <- aov(glu ~ bmi, data = p)
correlazione <- cor.test(p$glu, p$bmi)$estimate
r2 <- 100 * correlazione^2
t_pendenza <- cor.test(p$glu, p$bmi)$statistic
p_pendenza <- anova(modello)[["Pr(>F)"]][1]
residui <- p$glu - fitted(modello)
plot(residui)
