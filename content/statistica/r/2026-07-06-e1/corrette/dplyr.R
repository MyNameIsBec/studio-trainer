# dplyr: tibble al posto di vettori, indici con il divisore n, percentuali
library(dplyr)
q <- quakes
sigma <- function(x) sqrt(mean((x - mean(x))^2))
tre <- select(q, depth, mag, stations)
medie <- summarise(tre, across(everything(), mean))
mediane <- summarise(tre, across(everything(), median))
deviazioni <- summarise(tre, across(everything(), sigma))
variabilita <- summarise(tre, across(everything(), ~ 100 * sigma(.x) / mean(.x)))
piu_variabile <- "depth"
boxplot(scale(tre))

q <- q |> mutate(
  depth_class = factor(if_else(depth > mean(depth), "profondo", "superficiale"), levels = c("superficiale", "profondo")),
  mag_class = case_when(mag >= quantile(mag, 0.75) ~ "high", TRUE ~ "standard")
)
freq_ass <- count(q, depth_class)
freq_rel <- q |> count(depth_class) |> mutate(p = 100 * n / sum(n)) |> select(depth_class, p)
mag_media <- q |> group_by(depth_class) |> summarise(m = mean(mag))
mag_sd <- q |> group_by(depth_class) |> summarise(s = sigma(mag))
boxplot(mag ~ depth_class, data = q)

tab_doppia <- count(q, depth_class, mag_class)
tab_cond <- q |> count(depth_class, mag_class) |> group_by(depth_class) |> mutate(perc = 100 * n / sum(n)) |> ungroup() |> select(-n)
classe_high <- "Superficiale"

plot(mag ~ stations, data = q)
correlazione <- summarise(q, r = cor(mag, stations))
modello <- lm(q$mag ~ q$stations)
r2 <- 100 * cor(q$mag, q$stations)^2
t_pendenza <- cor.test(q$mag, q$stations)$statistic
p_pendenza <- cor.test(q$mag, q$stations)$p.value
residui <- q$mag - predict(modello)
plot(residui)
