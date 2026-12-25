# scomposizione della devianza a mano, ptukey(), coppie scritte a parole
y <- CO2$uptake
A <- as.character(CO2$Type); B <- as.character(CO2$Treatment)
medie_type <- c(mean(y[A == "Quebec"]), mean(y[A == "Mississippi"]))
medie_treatment <- c(mean(y[B == "nonchilled"]), mean(y[B == "chilled"]))
medie_combinazioni <- sapply(c("nonchilled", "chilled"), function(b) sapply(c("Quebec", "Mississippi"), function(a) mean(y[A == a & B == b])))
stripchart(y ~ paste(A, B), vertical = TRUE)
ss_a <- 42 * sum((medie_type - mean(y))^2)
ss_b <- 42 * sum((medie_treatment - mean(y))^2)
ss_ab <- 21 * sum((medie_combinazioni - mean(y))^2) - ss_a - ss_b
ss_e <- sum((y - ave(y, A, B))^2)
ss <- c(ss_a, ss_b, ss_ab, ss_e); gl <- c(1, 1, 1, 80)
ms <- ss / gl
f <- c(ms[1:3] / ms[4], NA)
tab_anova <- data.frame(Df = gl, "Sum Sq" = ss, "Mean Sq" = ms, "F value" = f, "Pr(>F)" = pf(f, 1, 80, lower.tail = FALSE), check.names = FALSE)
decisioni <- ifelse(f[1:3] > qf(0.95, 1, 80), "rifiuto", "non rifiuto")
m <- c("Quebec:nonchilled" = medie_combinazioni[1, 1], "Mississippi:nonchilled" = medie_combinazioni[2, 1],
       "Quebec:chilled" = medie_combinazioni[1, 2], "Mississippi:chilled" = medie_combinazioni[2, 2])
quali <- combn(4, 2)
q <- abs(m[quali[1, ]] - m[quali[2, ]]) / sqrt(ms[4] / 21)
p_tukey <- setNames(ptukey(q, 4, 80, lower.tail = FALSE), paste(names(m)[quali[1, ]], names(m)[quali[2, ]], sep = "-"))
coppie <- c("Mississippi:chilled vs Quebec:nonchilled", "Mississippi:chilled vs Quebec:chilled",
            "Mississippi:chilled vs Mississippi:nonchilled", "Quebec:nonchilled vs Mississippi:nonchilled")
