# dplyr, modello additivo con ddpi_cat per primo, celle con i nomi scambiati
library(dplyr)
s <- LifeCycleSavings |> mutate(
  dpi_cat = case_when(dpi <= quantile(dpi, 1/3) ~ "basso", dpi <= quantile(dpi, 2/3) ~ "medio", TRUE ~ "alto"),
  ddpi_cat = if_else(ddpi > median(ddpi), "alta", "bassa"))
medie_dpi <- s |> group_by(dpi_cat) |> summarise(m = mean(sr))
medie_ddpi <- s |> group_by(ddpi_cat) |> summarise(m = mean(sr))
medie_celle <- s |> group_by(dpi_cat, ddpi_cat) |> summarise(m = mean(sr), .groups = "drop")
s$cella <- paste(s$ddpi_cat, s$dpi_cat, sep = ".")
stripchart(sr ~ cella, data = s, vertical = TRUE)
tab_anova <- anova(lm(sr ~ ddpi_cat * dpi_cat, data = s))
decisioni <- c("rifiuto", "rifiuto", "non rifiuto")
u <- TukeyHSD(aov(sr ~ ddpi_cat + dpi_cat, data = s))
p_tukey_dpi <- u$dpi_cat[, 4]
coppie_dpi <- names(which(p_tukey_dpi < 0.05))
p_tukey_ddpi <- u$ddpi_cat[, 4]
v <- TukeyHSD(aov(sr ~ cella, data = s))$cella
coppie_celle <- rownames(v)[v[, "p adj"] < 0.05]
