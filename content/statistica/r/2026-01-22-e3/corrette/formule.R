# somme dei quadrati e Tukey calcolati con le formule
library(dplyr)
w <- warpbreaks
g <- mean(w$breaks)
medie_wool <- w |> group_by(wool) |> summarise(m = mean(breaks))
medie_tension <- w |> group_by(tension) |> summarise(m = mean(breaks))
celle <- w |> group_by(wool, tension) |> summarise(n = n(), m = mean(breaks), .groups = "drop")
medie_celle <- select(celle, wool, tension, m)
boxplot(breaks ~ tension + wool, data = w)
ss_w <- 27 * sum((medie_wool$m - g)^2)
ss_t <- 18 * sum((medie_tension$m - g)^2)
ss_i <- 9 * sum((celle$m - g)^2) - ss_w - ss_t
ss_e <- sum((w$breaks - ave(w$breaks, w$wool, w$tension))^2)
ss <- c(ss_w, ss_t, ss_i, ss_e); gl <- c(1, 2, 2, 48); ms <- ss / gl
f <- c(ms[1:3] / ms[4], NA)
tab_anova <- data.frame(gl, ss, ms, f, p = pf(f, gl, 48, lower.tail = FALSE))
decisioni <- ifelse(f[1:3] > qf(.95, gl[1:3], 48), "rifiuto", "non rifiuto")
q <- function(a, b, n) ptukey(abs(a - b) / sqrt(ms[4] / n), if (n == 18) 3 else 6, 48, lower.tail = FALSE)
mt <- medie_tension$m
p_tukey_tension <- c("M-L" = q(mt[2], mt[1], 18), "H-L" = q(mt[3], mt[1], 18), "H-M" = q(mt[3], mt[2], 18))
coppie_tension <- c("M vs L", "H vs L")
nomi <- paste(celle$tension, celle$wool, sep = ".")
coppie_celle <- c()
for (i in 1:5) for (j in (i + 1):6) if (q(celle$m[i], celle$m[j], 9) < .05) coppie_celle <- c(coppie_celle, paste(nomi[i], nomi[j], sep = "-"))
