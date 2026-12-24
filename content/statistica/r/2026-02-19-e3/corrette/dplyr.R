# dplyr, etichette delle celle nello stesso ordine della traccia
library(dplyr)
b <- as_tibble(MASS::Boston) |> mutate(
  lstat_cat = case_when(lstat <= quantile(lstat, 1/3) ~ "basso", lstat <= quantile(lstat, 2/3) ~ "medio", TRUE ~ "alto"),
  rm_cat = if_else(rm > median(rm), "molte", "poche"))
medie_lstat <- b |> group_by(lstat_cat) |> summarise(m = mean(medv))
medie_rm <- b |> group_by(rm_cat) |> summarise(m = mean(medv))
medie_celle <- b |> group_by(lstat_cat, rm_cat) |> summarise(m = mean(medv), .groups = "drop")
b$cella <- paste(b$lstat_cat, b$rm_cat, sep = ".")
stripchart(medv ~ cella, data = b, vertical = TRUE)
m <- aov(medv ~ lstat_cat * rm_cat, data = b)
tab_anova <- summary(m)[[1]]
decisioni <- c("rifiuto", "rifiuto", "rifiuto")
diff_lstat <- TukeyHSD(m, "lstat_cat")$lstat_cat[, 1]
coppie_lstat <- names(diff_lstat)
v <- TukeyHSD(aov(medv ~ cella, data = b))$cella
coppie_celle <- rownames(v)[v[, "p adj"] < 0.05]
