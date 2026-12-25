# prodotto fra vettori
priori <- c(.5, .3, .2)
p_supera <- priori %*% c(.8, .5, .9)
p_tutoraggio_supera <- (priori * c(.8, .5, .9) / drop(p_supera))[3]
