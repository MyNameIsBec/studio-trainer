# tabella doppia completata per differenza
tab <- matrix(0, 2, 2, dimnames = list(dolcetto = c("si", "no"), caffe = c("si", "no")))
tab["si", "si"] <- 0.65 * 0.75
tab["si", "no"] <- 0.65 * 0.25
tab["no", "no"] <- 0.10
tab["no", "si"] <- 1 - sum(tab)
p_entrambi <- tab[1, 1]
p_dolcetto_dato_caffe <- prop.table(tab, 2)["si", "si"]
p_nocaffe_dato_nodolcetto <- prop.table(tab, 1)["no", "no"]
