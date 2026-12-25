#!/usr/bin/env Rscript
# Varianti e valori attesi degli esercizi di calcolo di Statistica.
#
#   Rscript scripts/genera-calcolo-statistica.R              riscrive content/statistica/calcolo/*.json
#   Rscript scripts/genera-calcolo-statistica.R --controlla  non scrive: esce con 1 se i file non corrispondono allo script
#
# Solo R di base. I testi stanno in server/src/calc/statistica; le regole (tolleranze, errori) nel README di quella cartella.
# Ogni file ha una variante per riga: contesto, dati della traccia, valori attesi e valori a cui portano gli errori tipici.
# La prima variante è quella della nota o dell'appello; `origine` nomina l'appello delle altre prese da un appello.

RNGkind("Mersenne-Twister", "Inversion", "Rejection")
VARIANTI <- 60
MAX_PROVE <- 20000

# ---- attrezzi ------------------------------------------------------------------------------------------------------

# Una grandezza chiesta. `tol` è assoluta. `errori`: valori da riconoscere, lontani dal valore giusto; `vicini`: errori
# che per certi dati quasi coincidono con il valore giusto. `validi`: conti leciti con arrotondamenti, da accettare tutti.
parte <- function(v, tol, errori = list(), vicini = list(), validi = c())
  list(v = v, tol = tol, errori = errori, vicini = vicini, validi = validi)
# Un intero (numerosità, decisione): si accetta solo quello.
intero <- function(v, errori = list()) list(v = v, intero = TRUE, errori = errori)

# Con questi dati ogni errore si distingue (almeno `distanza` tolleranze) e ogni conto lecito è accettato.
adatta <- function(parti, distanza) all(vapply(parti, function(p) {
  if (isTRUE(p$intero)) return(all(unlist(p$errori) != p$v))
  if (!is.finite(p$v) || p$tol <= 0 || p$tol >= 0.5 * abs(p$v)) return(FALSE)
  all(abs(unlist(p$errori) - p$v) > distanza * p$tol) && all(abs(p$validi - p$v) <= 0.95 * p$tol)
}, logical(1)))

estratto <- function(min, max, passo) signif((round(min / passo) + sample.int(round((max - min) / passo) + 1, 1) - 1) * passo, 12)
uno <- function(x) x[[sample.int(length(x), 1)]]
ciclo <- function(x, i) x[[(i - 1) %% length(x) + 1]]
cifre3 <- function(x) signif(x, 3)
cifre4 <- function(x) signif(x, 4)

# Le situazioni originali non si possono scartare: lì la media campionaria va tenuta con quattro cifre. Per i dati
# estratti dev'essere accettato anche chi la arrotonda a tre.
originale <- FALSE

genera <- function(seme, originali, estrai, risolvi) {
  set.seed(seme)
  fatte <- list()
  aggiungi <- function(d, distanza) {
    r <- risolvi(d$dati)
    if (!adatta(r$parti, distanza)) return(FALSE)
    if (any(vapply(fatte, function(f) identical(f$dati, d$dati), logical(1)))) return(FALSE)
    attesi <- lapply(r$parti, function(p) if (isTRUE(p$intero)) list(v = p$v, intero = TRUE) else p[c("v", "tol")])
    errori <- lapply(r$parti, function(p) c(p$errori, p$vicini))
    fatte[[length(fatte) + 1]] <<- c(d, list(attesi = attesi, errori = errori[lengths(errori) > 0]), if (length(r$altri)) list(altri = r$altri))
    TRUE
  }
  originale <<- TRUE
  for (o in originali) if (!aggiungi(o, 2)) stop("situazione originale non adatta: ", seme, " ", o$origine)
  originale <<- FALSE
  while (length(fatte) < VARIANTI) {
    i <- length(fatte) + 1
    ok <- FALSE
    for (prova in seq_len(MAX_PROVE)) {
      d <- estrai(i)
      if (!is.null(d) && aggiungi(d, 2.5)) { ok <- TRUE; break }
    }
    if (!ok) stop("nessun dato adatto: seme ", seme, ", variante ", i)
  }
  fatte
}

json <- function(x) {
  if (is.list(x) && !is.null(names(x))) paste0("{", paste0('"', names(x), '":', vapply(x, json, ""), collapse = ","), "}")
  else if (is.list(x)) paste0("[", paste(vapply(x, json, ""), collapse = ","), "]")
  else if (inherits(x, "AsIs")) paste0("[", paste(vapply(unclass(x), json, ""), collapse = ","), "]")
  else if (is.logical(x)) if (x) "true" else "false"
  else if (is.character(x)) paste0('"', gsub('"', '\\"', x, fixed = TRUE), '"')
  else sprintf("%.12g", x)
}

# Tolleranza di una probabilità: mezzo millesimo (chi scrive tre decimali) più una parte del valore.
tol_prob <- function(p, quota = 0.01) 0.0005 + quota * p
# Lo stesso risultato scritto per intero, a tre cifre, con tre o quattro decimali.
scritture <- function(v) c(v, cifre3(v), round(v, 3), round(v, 4))

# ---- probabilità ---------------------------------------------------------------------------------------------------

congiunta <- function() {
  contesti <- list(
    bar = list(a = c(.4, .8), ba = c(.5, .9)), palestra = list(a = c(.3, .7), ba = c(.2, .6)), libreria = list(a = c(.35, .75), ba = c(.2, .6)),
    turisti = list(a = c(.5, .85), ba = c(.4, .8)), servizi = list(a = c(.4, .8), ba = c(.2, .6)), corso = list(a = c(.4, .8), ba = c(.5, .85)))
  risolvi <- function(d) with(d, {
    ab <- ba * a; b <- 1 - (a - ab) - nessuno
    v <- ab / b; w <- nessuno / (1 - a)
    list(parti = list(
      ab = parte(ab, tol_prob(ab), list(condizionata = ba, divisa = ba / a), validi = scritture(ab)),
      b = parte(b, tol_prob(b), list(senza_nessuno = 1 - (a - ab), unione = 1 - nessuno, solo_insieme = ab), validi = c(scritture(b), 1 - (a - cifre3(ab)) - nessuno)),
      a_dato_b = parte(v, tol_prob(v), list(inversa = ba, congiunta = ab), list(indipendenti = a), scritture(cifre3(ab) / cifre3(b))),
      nb_dato_na = parte(w, tol_prob(w), list(congiunta = nessuno, altra_condizione = 1 - ba, inversa = nessuno / (1 - b)), validi = scritture(w))))
  })
  genera(101, list(list(contesto = "bar", dati = list(a = .65, ba = .75, nessuno = .10))), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    d <- list(a = estratto(r$a[1], r$a[2], .05), ba = estratto(r$ba[1], r$ba[2], .05), nessuno = estratto(.04, .4, .01))
    if (1 - d$a - d$nessuno < .04) return(NULL)
    list(contesto = nome, dati = d)
  }, risolvi)
}

# `chiede`: AB = P(A|B), AnB = P(A|B'), nAnB = P(A'|B').
bayes2 <- function() {
  contesti <- list(
    lezioni = list(a = c(.4, .8), b = c(.6, .9), bn = c(.25, .55)), prenotazioni = list(a = c(.5, .85), b = c(.05, .2), bn = c(.02, .1)),
    consegne = list(a = c(.45, .8), b = c(.02, .1), bn = c(.06, .2)), film = list(a = c(.25, .6), b = c(.65, .95), bn = c(.3, .6)),
    posta = list(a = c(.2, .5), b = c(.7, .97), bn = c(.03, .15)), fornitori = list(a = c(.4, .8), b = c(.02, .09), bn = c(.05, .2)),
    treni = list(a = c(.2, .5), b = c(.4, .75), bn = c(.08, .3)), diagnosi = list(a = c(.05, .3), b = c(.8, .98), bn = c(.03, .15)))
  risolvi <- function(d) with(d, {
    pb <- b * a + bn * (1 - a)
    causa <- if (chiede == "nAnB") 1 - a else a
    vero <- if (chiede == "nAnB") bn else b            # P(B | causa chiesta)
    lik <- if (chiede == "AB") vero else 1 - vero      # P(evento osservato | causa chiesta)
    tot <- if (chiede == "AB") pb else 1 - pb
    v <- lik * causa / tot
    e <- list(inversa = lik, congiunta = lik * causa, altra_causa = 1 - v)
    if (chiede != "AB") e <- c(e, list(altro_evento = vero * causa / pb, denominatore = lik * causa / pb))
    list(parti = list(
      pb = parte(pb, tol_prob(pb), list(pesi_scambiati = b * (1 - a) + bn * a, complementare = 1 - pb), list(media = (b + bn) / 2),
                 c(scritture(pb), cifre3(b * a) + cifre3(bn * (1 - a)))),
      bayes = parte(v, tol_prob(v), e, list(a_priori = causa), c(scritture(v), scritture(cifre3(lik * causa) / cifre3(tot)), scritture(cifre4(lik * causa) / cifre4(tot))))))
  })
  o <- function(contesto, a, b, bn, chiede, origine = NULL) c(list(contesto = contesto), if (!is.null(origine)) list(origine = origine), list(dati = list(a = a, b = b, bn = bn, chiede = chiede)))
  genera(102, list(
    o("lezioni", .60, .75, .35, "nAnB"), o("film", .40, .85, .50, "nAnB", "19 febbraio 2026"),
    o("prenotazioni", .70, .08, .03, "nAnB", "25 giugno 2026"), o("consegne", .65, .04, .10, "AnB", "6 luglio 2026")), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    passo <- if (max(r$b, r$bn) > .3) .05 else .01
    list(contesto = nome, dati = list(a = estratto(r$a[1], r$a[2], .05), b = estratto(r$b[1], r$b[2], if (r$b[2] > .3) .01 else passo),
      bn = estratto(r$bn[1], r$bn[2], .01), chiede = uno(c("AB", "AnB", "nAnB"))))
  }, risolvi)
}

# `quale`: la causa chiesta (1, 2, 3); `evento`: sapendo che B è successo, o che non è successo.
bayes3 <- function() {
  contesti <- list(preparazione = c(.4, .95), linee = c(.01, .1), corrieri = c(.02, .2), canali = c(.05, .5), sedi = c(.3, .9))
  risolvi <- function(d) with(d, {
    p <- unclass(p); b <- unclass(b)
    pb <- sum(p * b); lik <- if (evento) b else 1 - b; tot <- if (evento) pb else 1 - pb
    v <- p[quale] * lik[quale] / tot
    e <- list(inversa = lik[quale], congiunta = p[quale] * lik[quale])
    if (!evento) e <- c(e, list(altro_evento = p[quale] * b[quale] / pb, denominatore = p[quale] * lik[quale] / pb))
    list(parti = list(
      pb = parte(pb, tol_prob(pb, .002), list(somma = sum(b), complementare = 1 - pb), list(media = mean(b)), c(scritture(pb), sum(cifre3(p * b)))),
      bayes = parte(v, tol_prob(v), e, list(a_priori = p[quale]), c(scritture(v), scritture(cifre3(p[quale] * lik[quale]) / cifre3(tot))))))
  })
  genera(103, list(list(contesto = "preparazione", dati = list(p = I(c(.5, .3, .2)), b = I(c(.8, .5, .9)), quale = 3, evento = TRUE))), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    p <- c(estratto(.15, .6, .05), estratto(.15, .5, .05)); p <- signif(c(p, 1 - sum(p)), 12)
    b <- replicate(3, estratto(r[1], r[2], if (r[2] > .5) .05 else .01))
    if (p[3] < .1 || length(unique(p)) < 3 || length(unique(b)) < 3) return(NULL)
    list(contesto = nome, dati = list(p = I(p), b = I(b), quale = sample.int(3, 1), evento = runif(1) < .6))
  }, risolvi)
}

# ---- variabili aleatorie -------------------------------------------------------------------------------------------

# `pesi`: P(X = x) = k * peso; senza pesi manca solo la probabilità di posto `manca`.
discreta <- function() {
  contesti <- c("notifiche", "chiamate", "gol", "guasti", "prestiti", "ritardi")
  risolvi <- function(d) {
    p <- unclass(d$p); x <- seq_along(p) - 1
    ge <- sum(p[x >= d$da]); fra <- sum(p[x >= d$min & x <= d$max])
    m <- sum(x * p); q <- sum(x^2 * p); v <- q - m^2; k <- d$k
    ek <- if (is.null(d$pesi)) list(somma_altre = 1 - k) else list(un_valore = 1 / length(p), somma_pesi = sum(d$pesi))
    list(parti = list(
      k = parte(k, tol_prob(k), ek, validi = k),
      ge = parte(ge, tol_prob(ge), list(stretta = sum(p[x > d$da]), complementare = 1 - ge), validi = scritture(ge)),
      fra = parte(fra, tol_prob(fra), list(stretta = sum(p[x > d$min & x < d$max]), solo_massimo = sum(p[x <= d$max])), validi = scritture(fra)),
      media = parte(m, .01 * m, list(), list(media_semplice = mean(x)), scritture(m)),
      var = parte(v, .015 * v, list(momento = q, senza_quadrato = q - m, dev = sqrt(v)), validi = c(scritture(v), scritture(cifre3(q) - cifre3(m^2)), cifre3(q) - cifre3(cifre3(m)^2))),
      dev = parte(sqrt(v), .012 * sqrt(v), list(varianza = v, momento = sqrt(q)), validi = scritture(sqrt(cifre3(v)))),
      due = parte(p[1]^2, tol_prob(p[1]^2), list(somma = 2 * p[1], una = p[1]), validi = c(p[1]^2, cifre3(p[1]^2)))),
      altri = list(momento2 = q))
  }
  genera(104, list(list(contesto = "notifiche", dati = list(p = I(c(.10, .25, .30, .20, .15)), manca = 3, k = .30, da = 2, min = 1, max = 3))), function(i) {
    n <- uno(c(4, 5, 5, 6))
    if (i %% 3 == 0) {
      pesi <- sample.int(6, n, replace = TRUE); s <- sum(pesi)
      if (!s %in% c(10, 20, 25)) return(NULL)
      p <- pesi / s; testa <- list(p = I(signif(p, 12)), pesi = I(pesi), k = 1 / s)
    } else {
      u <- sample.int(9, n, replace = TRUE) * 5
      if (sum(u) != 100 || length(unique(u)) < 3) return(NULL)
      p <- u / 100; manca <- sample.int(n - 1, 1) + 1; testa <- list(p = I(p), manca = manca, k = p[manca])
    }
    if (p[1] < .08) return(NULL)
    da <- sample.int(n - 2, 1); min <- 1; max <- if (n > 4) uno(3:(n - 2)) else 2
    list(contesto = ciclo(contesti, i), dati = c(testa, list(da = da, min = min, max = max)))
  }, risolvi)
}

# Eventi su un conteggio, con gli errori tipici della coda. `F`, `f`: ripartizione e massa.
evento <- function(tipo, k, F, f, cifre = c(cifre3, cifre4)) {
  v <- switch(tipo, esatti = f(k), almeno = 1 - F(k - 1), piu = 1 - F(k), massimo = F(k), meno = F(k - 1))
  e <- switch(tipo,
    esatti = list(cumulata = F(k)), almeno = list(estremo = 1 - F(k), complementare = F(k - 1)), piu = list(estremo = 1 - F(k - 1), complementare = F(k)),
    massimo = list(estremo = F(k - 1), complementare = 1 - F(k)), meno = list(estremo = F(k), complementare = 1 - F(k - 1)))
  if (tipo == "esatti" && k == 0) e <- list()
  vicini <- if (tipo %in% c("almeno", "massimo")) list(solo_k = f(k)) else list()
  # a mano: la somma dei termini dell'evento, o uno meno quelli del complementare, arrotondati
  sotto <- switch(tipo, almeno = 0:(k - 1), piu = 0:k, massimo = 0:k, meno = 0:(k - 1), k)
  validi <- scritture(v)
  for (r in cifre) {
    s <- sum(r(f(sotto)))
    validi <- c(validi, scritture(if (tipo %in% c("almeno", "piu")) 1 - s else s))
  }
  list(v = v, errori = e, vicini = vicini, validi = validi)
}
con_tol <- function(e, altri = list(), vicini = list(), quota = .015) parte(e$v, tol_prob(e$v, quota), c(e$errori, altri), c(e$vicini, vicini), e$validi)

binomiale <- function() {
  contesti <- list(consegne = c(.03, .15), premium = c(.2, .6), quiz = c(.2, .25), semi = c(.6, .9), difetti = c(.03, .2), chiamate = c(.1, .4), tiri = c(.4, .85))
  risolvi <- function(d) with(d, {
    F <- function(k) pbinom(k, n, p); f <- function(k) dbinom(k, n, p)
    # con dbinom e pbinom il conto è esatto: tolleranza stretta, che distingue le approssimazioni (Normale: con la correzione di continuità)
    uno <- evento("esatti", k1, F, f, c(cifre4)); due <- evento(tipo, k2, F, f, c(cifre4))
    N <- function(k) pnorm((k + .5 - n * p) / sqrt(n * p * (1 - p)))
    circa <- function(tipo, k) list(poisson = evento(tipo, k, function(k) ppois(k, n * p), function(k) dpois(k, n * p))$v,
      normale = evento(tipo, k, N, function(k) N(k) - ifelse(k == 0, 0, N(k - 1)))$v)
    list(parti = list(
      media = parte(n * p, .01 * n * p, list(varianza = n * p * (1 - p)), validi = scritture(n * p)),
      esatti = con_tol(uno, list(senza_coefficiente = p^k1 * (1 - p)^(n - k1), scambio = dbinom(k1, n, 1 - p)), circa("esatti", k1), .002),
      coda = con_tol(due, vicini = circa(tipo, k2), quota = .002)))
  })
  genera(105, list(
    list(contesto = "consegne", dati = list(n = 12, p = .061, k1 = 2, tipo = "massimo", k2 = 1)),
    list(contesto = "premium", origine = "19 febbraio 2026", dati = list(n = 20, p = .4, k1 = 8, tipo = "almeno", k2 = 15))), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    n <- estratto(8, 25, 1); p <- if (nome == "quiz") uno(c(.2, .25)) else estratto(r[1], r[2], .01)
    tipo <- ciclo(c("almeno", "massimo", "piu", "meno"), i %/% 2)
    k1 <- rbinom(1, n, p); k2 <- rbinom(1, n, p)
    if (k1 < 1 || k1 >= n || k2 < 1 || k2 >= n || k1 == k2) return(NULL)
    d <- list(n = n, p = p, k1 = k1, tipo = tipo, k2 = k2)
    v <- risolvi(d)$parti
    if (v$esatti$v < .02 || v$coda$v < .01 || v$coda$v > .97) return(NULL)
    list(contesto = nome, dati = d)
  }, risolvi)
}

# `volte`: quante unità di tempo dura il primo intervallo; la seconda domanda riguarda una sola unità.
poisson <- function() {
  contesti <- list(messaggi = c(2, 9), tutorato = c(2, 7), pronto = c(3, 10), server = c(2, 8), refusi = c(1, 5), buche = c(1, 6))
  risolvi <- function(d) with(d, {
    l1 <- tasso * volte
    F1 <- function(k) ppois(k, l1); f1 <- function(k) dpois(k, l1)
    F2 <- function(k) ppois(k, tasso); f2 <- function(k) dpois(k, tasso)
    prima <- evento(tipo1, k1, F1, f1); seconda <- evento(tipo2, k2, F2, f2)
    non <- evento(tipo1, k1, F2, f2)$v
    list(parti = list(
      lambda = parte(l1, .01 * l1, list(non_riscalato = tasso, rovescio = tasso / volte), validi = scritture(l1)),
      prima = con_tol(prima, list(non_riscalato = non)),
      seconda = con_tol(seconda)))
  })
  genera(106, list(list(contesto = "messaggi", dati = list(tasso = 4, volte = .5, tipo1 = "esatti", k1 = 0, tipo2 = "almeno", k2 = 3))), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    tasso <- estratto(r[1], r[2], .5); volte <- uno(if (nome %in% c("refusi", "buche")) c(2, 3, 4) else c(.5, .25, 1.5, 2, 3))
    l1 <- tasso * volte
    if (l1 > 15 || l1 < .5) return(NULL)
    tipo1 <- ciclo(c("esatti", "almeno", "esatti", "massimo"), i); tipo2 <- ciclo(c("almeno", "massimo", "piu", "meno", "esatti"), i)
    k1 <- rpois(1, l1); k2 <- rpois(1, tasso)
    if ((tipo1 != "esatti" && k1 < 1) || k2 < 1) return(NULL)
    d <- list(tasso = tasso, volte = volte, tipo1 = tipo1, k1 = k1, tipo2 = tipo2, k2 = k2)
    v <- risolvi(d)$parti
    if (min(v$prima$v, v$seconda$v) < .01 || max(v$prima$v, v$seconda$v) > .97) return(NULL)
    list(contesto = nome, dati = d)
  }, risolvi)
}

# ---- intervalli e test sulla media ---------------------------------------------------------------------------------

# media, deviazione standard, decimali delle misure
MISURE <- list(
  smartwatch = list(m = c(35, 38.5), s = c(.4, 1.2), d = 1), caffeina = list(m = c(72, 95), s = c(1.2, 3), d = 1),
  schede = list(m = c(61, 65), s = c(.4, .8), d = 1), procedura = list(m = c(32, 55), s = c(1.3, 4), d = 1),
  energia = list(m = c(2.6, 4.8), s = c(.2, .6), d = 2), voti = list(m = c(20, 26), s = c(2.2, 4.5), d = 0),
  pane = list(m = c(485, 515), s = c(5, 14), d = 0), batterie = list(m = c(90, 140), s = c(5, 13), d = 0),
  latenza = list(m = c(38, 90), s = c(4, 11), d = 0), studio = list(m = c(70, 160), s = c(12, 28), d = 0))
tre <- function(x) signif(x, 3)

# Un campione la cui media ha gli stessi decimali delle misure: arrotondarla non sposta i risultati.
campione <- function(n, mu, sd, d) {
  u <- round(rnorm(n, mu, sd) * 10^d); r <- sum(u) %% n
  if (r > n / 2) { j <- sample.int(n, n - r); u[j] <- u[j] + 1 } else if (r > 0) { j <- sample.int(n, r); u[j] <- u[j] - 1 }
  signif(u / 10^d, 12)
}
# Gli estremi si chiedono con questi decimali: quanti bastano perché l'arrotondamento pesi al più l'1% del margine.
decimali <- function(margine) max(1, ceiling(-log10(.02 * margine)))
# La tolleranza somma il 2% del margine, l'arrotondamento finale e quello della media a quattro cifre.
tol_estremo <- function(margine, dec, m) .02 * margine + .5 * 10^-dec + abs(cifre4(m) - m)
TOL_Z <- .007   # le tavole danno 1,64 o 1,65; 2,57 o 2,58
tavola_z <- function(q) unique(c(q, round(q, 2), round(q, 3), if (abs(q - 1.6449) < 1e-3) c(1.64, 1.65), if (abs(q - 2.5758) < 1e-3) 2.57))

# Estremi: gli errori sono quelli del margine, più lo scambio.
# `minima`: tolleranza più larga, dove i dati originali la vogliono.
estremi <- function(m, margine, errori, vicini, validi, dec, minima = 0) {
  tol <- max(minima, tol_estremo(margine, dec, m)); medie <- c(m, cifre4(m), if (!originale) cifre3(m))
  lato <- function(s) parte(m + s * margine, tol,
    c(lapply(errori, function(e) m + s * e), list(scambiati = m - s * margine)), lapply(vicini, function(e) m + s * e),
    c(outer(medie, s * validi, "+"), round(outer(medie, s * validi, "+"), dec)))
  list(inf = lato(-1), sup = lato(1))
}

# Aggiunge l'errore di chi riduce la media a tre cifre, dove sposta gli estremi oltre la tolleranza.
media_corta <- function(m, margine, e) {
  for (lato in names(e)) {
    x <- cifre3(m) + (if (lato == "inf") -1 else 1) * margine
    if (abs(x - e[[lato]]$v) > e[[lato]]$tol) e[[lato]]$vicini$media_corta <- x
  }
  e
}

media_nota <- function() {
  risolvi <- function(d) {
    n <- d$n; m <- if (is.null(d$x)) d$media else mean(d$x)
    sd <- if (d$dato == "varianza") sqrt(d$var) else d$sd
    conf <- d$conf; q <- qnorm((1 + conf) / 2); q1 <- qnorm(conf); t <- qt((1 + conf) / 2, n - 1)
    scambio <- if (d$dato == "varianza") d$var else sqrt(sd)       # varianza presa per deviazione standard, o il contrario
    se <- sd / sqrt(n); g <- q * se
    validi_se <- c(se, cifre3(se), cifre4(se), cifre3(sd) / sqrt(n))
    validi_g <- c(outer(tavola_z(q), validi_se)); validi_g <- c(validi_g, cifre3(validi_g), cifre4(validi_g))
    dec <- decimali(g)
    list(parti = c(
      if (!is.null(d$x)) list(media = parte(m, tol_estremo(g, dec, m) / 2, list(), validi = c(m, cifre4(m)))),
      list(q = parte(q, TOL_Z, list(una_coda = q1), list(t = t), tavola_z(q)),
        se = parte(se, .01 * se, list(scambio = scambio / sqrt(n), senza_radice = sd / n, senza_n = sd), list(meno_uno = sd / sqrt(n - 1)), validi_se),
        margine = parte(g, .02 * g, list(una_coda = q1 * se, scambio = q * scambio / sqrt(n), senza_radice = q * sd / n, solo_se = se), list(t = t * se, meno_uno = q * sd / sqrt(n - 1)), validi_g)),
      estremi(m, g, list(una_coda = q1 * se, scambio = q * scambio / sqrt(n), solo_se = se), list(t = t * se), validi_g, dec)), altri = list(dec = dec))
  }
  o <- function(contesto, x, var, origine = NULL) c(list(contesto = contesto), if (!is.null(origine)) list(origine = origine),
    list(dati = list(x = I(x), n = length(x), dato = "varianza", var = var, conf = .95)))
  genera(107, list(
    o("smartwatch", c(36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8), 2),
    o("voti", c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20), 8, "19 febbraio 2026"),
    o("schede", c(63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4), .25, "10 aprile 2026")), function(i) {
    nome <- ciclo(names(MISURE), i); r <- MISURE[[nome]]
    dato <- ciclo(c("varianza", "sd"), i %/% 2); conf <- ciclo(c(.95, .99, .95, .90), i)
    s <- signif(runif(1, r$s[1], r$s[2]), 2)
    testa <- if (dato == "varianza") list(dato = dato, var = signif(s^2, 2)) else list(dato = dato, sd = s)
    if (i %% 3 != 0) {
      n <- uno(c(8, 9, 10, 12, 14, 15)); x <- campione(n, runif(1, r$m[1], r$m[2]), s, r$d)
      if (nome == "voti" && (min(x) < 12 || max(x) > 30)) return(NULL)
      list(contesto = nome, dati = c(list(x = I(x), n = n), testa, list(conf = conf)))
    } else {
      n <- estratto(20, 100, 1)
      list(contesto = nome, dati = c(list(media = estratto(r$m[1], r$m[2], 10^-r$d), n = n), testa, list(conf = conf)))
    }
  }, risolvi)
}

media_ignota <- function() {
  risolvi <- function(d) {
    n <- d$n; m <- if (is.null(d$x)) d$media else mean(d$x); s <- if (is.null(d$x)) d$s else sd(d$x)
    a <- (1 + d$conf) / 2; q <- qt(a, n - 1); z <- qnorm(a); q1 <- qt(d$conf, n - 1); qn <- qt(a, n)
    se <- s / sqrt(n); g <- q * se; pop <- s * sqrt((n - 1) / n)
    ss <- c(s, cifre3(s), cifre4(s)); validi_se <- c(outer(ss, 1 / sqrt(n))); validi_se <- c(validi_se, cifre3(validi_se), cifre4(validi_se))
    qq <- c(q, round(q, 3), round(q, 2)); validi_g <- c(outer(qq, validi_se)); validi_g <- c(validi_g, cifre3(validi_g), cifre4(validi_g))
    dec <- decimali(g)
    list(parti = c(
      if (!is.null(d$x)) list(media = parte(m, tol_estremo(g, dec, m) / 2, vicini = if (!is.null(d$x) && originale && d$conf == .95) list(media_corta = cifre3(m)) else list(), validi = c(m, cifre4(m))),
        s = parte(s, .01 * s, list(diviso_n = pop, varianza = s^2), validi = ss)),
      list(q = parte(q, .0055, list(z = z, una_coda = q1), list(gradi = qn), qq),
        se = parte(se, .0125 * se, list(varianza = s^2 / sqrt(n), senza_radice = s / n, senza_n = s), list(meno_uno = s / sqrt(n - 1)), validi_se),
        margine = parte(g, .02 * g, list(z = z * se, una_coda = q1 * se, solo_se = se), list(gradi = qn * se), validi_g)),
      # la procedura del 25 giugno (99%) accetta anche la media ridotta a 40,4; con i sensori del 22 gennaio non si può: z e t sono troppo vicini
      media_corta(m, g, estremi(m, g, list(z = z * se, una_coda = q1 * se, solo_se = se), list(gradi = qn * se), validi_g, dec, if (originale && d$conf == .99) .05 else 0))),
      altri = list(dec = dec))
  }
  genera(108, list(
    list(contesto = "procedura", dati = list(x = I(c(38.4, 41.2, 39.7, 42.5, 40.1, 37.9, 43.0, 39.2, 41.8, 40.6, 38.8, 42.1)), n = 12, conf = .99)),
    list(contesto = "smartwatch", origine = "22 gennaio 2026", dati = list(x = I(c(36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8)), n = 12, conf = .95))), function(i) {
    nome <- ciclo(names(MISURE), i); r <- MISURE[[nome]]; conf <- ciclo(c(.95, .99, .95, .90), i)
    n <- uno(c(8, 9, 10, 11, 12, 14, 15)); s <- runif(1, r$s[1], r$s[2]); mu <- runif(1, r$m[1], r$m[2])
    if (i %% 4 != 0) {
      x <- campione(n, mu, s, r$d)
      if (nome == "voti" && (min(x) < 12 || max(x) > 30)) return(NULL)
      list(contesto = nome, dati = list(x = I(x), n = n, conf = conf))
    } else list(contesto = nome, dati = list(media = round(mu, r$d), s = tre(s), n = n, conf = conf))
  }, risolvi)
}

# Le parti comuni a ogni test: statistica, valore critico (in modulo), p-value, decisione.
# `tol`: tolleranza assoluta della statistica; il p-value accetta ciò che si ottiene da una statistica accettata.
parti_test <- function(oss, se_validi, diff_validi, tol, coda, alfa, P, Q, errori, vicini_crit = list(), tol_crit, crit_validi, vicini_oss = list(), vicini_p = list()) {
  code <- function(s, F = P) { sx <- F(s); dx <- 1 - F(s); list(sx = sx, dx = dx, due = 2 * min(sx, dx)) }
  scegli <- function(s, F = P) code(s, F)[[c(sinistra = "sx", destra = "dx", bilaterale = "due")[[coda]]]]
  p <- scegli(oss); tutte <- code(oss)
  tol_p <- .0005 + max(abs(scegli(oss + tol) - p), abs(scegli(oss - tol) - p))
  crit <- if (coda == "bilaterale") Q(1 - alfa / 2) else Q(1 - alfa)
  altro <- if (coda == "bilaterale") Q(1 - alfa) else Q(1 - alfa / 2)
  ep <- if (coda == "bilaterale") list(una_coda = p / 2, complementare = 1 - p) else list(due_code = tutte$due, altra_coda = 1 - p)
  validi <- c(outer(diff_validi, se_validi, "/")); validi <- c(validi, cifre3(validi), cifre4(validi), round(validi, 2))
  rifiuta <- p < alfa
  # la decisione deve reggere agli arrotondamenti: niente p-value a cavallo di alfa
  if (abs(p - alfa) <= 1.2 * tol_p) tol_p <- 0
  list(oss = parte(oss, tol, errori, vicini_oss, validi),
    crit = parte(crit, tol_crit, list(altra_ipotesi = altro), vicini_crit, crit_validi),
    p = parte(p, tol_p, ep, lapply(vicini_p, function(F) scegli(oss, F)), vapply(validi, scegli, 1)),
    decisione = intero(as.numeric(rifiuta), list(opposta = as.numeric(!rifiuta))))
}

# Differenza dalla media ipotizzata che dà una statistica fra 0,5 e 3 dalla parte dell'alternativa.
media_osservata <- function(mu0, se, coda, d) {
  s <- runif(1, .5, 3) * switch(coda, sinistra = -1, destra = 1, bilaterale = sample(c(-1, 1), 1))
  round(mu0 + s * se, d + 1)
}

test_media <- function(nota) function() {
  risolvi <- function(d) {
    n <- d$n; sd <- if (is.null(d$sd)) sqrt(d$var) else d$sd
    se <- sd / sqrt(n); diff <- d$media - d$mu0; oss <- diff / se
    P <- if (nota) pnorm else function(q) pt(q, n - 1); Q <- if (nota) qnorm else function(a) qt(a, n - 1)
    scambio <- if (is.null(d$sd)) d$var else if (nota) sqrt(sd) else sd^2
    crit <- if (d$coda == "bilaterale") Q(1 - d$alfa / 2) else Q(1 - d$alfa)
    a <- if (d$coda == "bilaterale") 1 - d$alfa / 2 else 1 - d$alfa
    tol <- .005 + .012 * abs(oss) + abs(cifre4(d$media) - d$media) / se
    se_validi <- c(se, cifre3(se), cifre4(se), cifre3(sd) / sqrt(n))
    parti <- parti_test(oss, se_validi, c(diff, cifre4(d$media) - d$mu0), tol, d$coda, d$alfa, P, Q,
      list(scambio = diff / (scambio / sqrt(n)), senza_radice = diff / (sd / n), senza_n = diff / sd),
      if (nota) list(t = qt(a, n - 1)) else list(gradi = qt(a, n)), if (nota) TOL_Z else .0055,
      if (nota) tavola_z(crit) else c(crit, round(crit, 2), round(crit, 3)),
      list(meno_uno = diff / (sd / sqrt(n - 1))), if (nota) list() else list(normale = pnorm, gradi = function(q) pt(q, n)))
    if (!nota) parti$crit$errori$z <- qnorm(a)
    list(parti = c(list(se = parte(se, .01 * se, list(scambio = scambio / sqrt(n), senza_radice = sd / n), list(meno_uno = sd / sqrt(n - 1)), se_validi)), parti))
  }
  originali <- if (nota) list(
    list(contesto = "energia", dati = list(media = 3.2833, var = .09, n = 12, mu0 = 3.2, alfa = .05, coda = "destra")),
    list(contesto = "smartwatch", origine = "22 gennaio 2026", dati = list(media = 36.8167, var = 2, n = 12, mu0 = 37, alfa = .05, coda = "sinistra"))
  ) else list(
    list(contesto = "procedura", dati = list(media = 40.4417, sd = 1.6925, n = 12, mu0 = 40, alfa = .05, coda = "bilaterale")),
    list(contesto = "voti", origine = "19 febbraio 2026", dati = list(media = 20.8, sd = 4.638, n = 10, mu0 = 20, alfa = .01, coda = "destra")))
  genera(if (nota) 109 else 110, originali, function(i) {
    nome <- ciclo(names(MISURE), i); r <- MISURE[[nome]]
    coda <- ciclo(c("sinistra", "destra", "bilaterale"), i); alfa <- ciclo(c(.05, .05, .01, .05, .10), i)
    s <- if (nota) signif(runif(1, r$s[1], r$s[2]), 2) else tre(runif(1, r$s[1], r$s[2]))
    n <- if (nota) estratto(9, 60, 1) else estratto(8, 25, 1)
    mu0 <- if (nome == "energia") estratto(r$m[1], r$m[2], .1) else if (nome %in% c("pane", "batterie", "studio", "latenza")) estratto(r$m[1], r$m[2], 5) else estratto(r$m[1], r$m[2], .5)
    testa <- if (nota && i %% 2 == 0) list(var = signif(s^2, 2)) else list(sd = s)
    sd <- if (is.null(testa$sd)) sqrt(testa$var) else s
    media <- media_osservata(mu0, sd / sqrt(n), coda, r$d)
    d <- list(contesto = nome, dati = c(list(media = media), testa, list(n = n, mu0 = mu0, alfa = alfa, coda = coda)))
    p <- risolvi(d$dati)$parti$p$v
    if (p < .004 || (nome == "voti" && media > 29)) return(NULL)
    d
  }, risolvi)
}

# ---- varianza, proporzione, numerosità -----------------------------------------------------------------------------

varianza <- function() {
  risolvi <- function(d) {
    n <- d$n; s2 <- if (is.null(d$x)) d$s^2 else var(d$x); s <- sqrt(s2); g <- n - 1; a <- 1 - d$conf
    alto <- qchisq(1 - a / 2, g); basso <- qchisq(a / 2, g)
    inf <- g * s2 / alto; sup <- g * s2 / basso
    ss <- c(s2, cifre3(s2), cifre4(s2), cifre3(s)^2, cifre4(s)^2)
    lato <- function(q, altro, q1, qn) {
      v <- g * s2 / q; val <- c(outer(c(g * ss, cifre3(g * ss)), c(q, cifre3(q), cifre4(q)), "/"))
      parte(v, .02 * v, list(scambiati = g * s2 / altro, con_n = n * s2 / q, dev = g * s / q, una_coda = g * s2 / q1), list(gradi = g * s2 / qn), c(val, cifre3(val)))
    }
    chi <- function(q, altro, q1, qn) parte(q, .005 + .002 * q, list(scambiati = altro, una_coda = q1), list(gradi = qn), c(q, cifre3(q), cifre4(q), round(q, 2)))
    radice <- function(v, altro) parte(sqrt(v), .015 * sqrt(v), list(senza_radice = v, scambiati = sqrt(altro)), validi = c(sqrt(v), sqrt(cifre3(v)), cifre3(sqrt(cifre3(v)))))
    list(parti = c(
      if (!is.null(d$x)) list(s2 = parte(s2, .012 * s2, list(diviso_n = s2 * g / n, dev = s), validi = ss)),
      list(alto = chi(alto, basso, qchisq(1 - a, g), qchisq(1 - a / 2, n)), basso = chi(basso, alto, qchisq(a, g), qchisq(a / 2, n)),
        inf = lato(alto, basso, qchisq(1 - a, g), qchisq(1 - a / 2, n)), sup = lato(basso, alto, qchisq(a, g), qchisq(a / 2, n)), dev_inf = radice(inf, sup), dev_sup = radice(sup, inf))))
  }
  genera(111, list(
    list(contesto = "energia", dati = list(x = I(c(2.8, 3.4, 3.1, 3.6, 3.0, 3.7, 3.3, 3.5, 2.9, 3.6, 3.1, 3.4)), n = 12, conf = .95)),
    list(contesto = "schede", origine = "10 aprile 2026", dati = list(x = I(c(63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4)), n = 12, conf = .95))), function(i) {
    nome <- ciclo(names(MISURE), i); r <- MISURE[[nome]]; conf <- ciclo(c(.95, .90, .95, .99), i)
    n <- uno(c(8, 9, 10, 11, 12, 14, 15)); s <- runif(1, r$s[1], r$s[2])
    if (i %% 3 != 0) {
      x <- campione(n, runif(1, r$m[1], r$m[2]), s, r$d)
      if (nome == "voti" && (min(x) < 12 || max(x) > 30)) return(NULL)
      list(contesto = nome, dati = list(x = I(x), n = n, conf = conf))
    } else list(contesto = nome, dati = list(s = tre(s), n = n, conf = conf))
  }, risolvi)
}

QUOTE <- list(usano_r = c(.35, .8), lenti = c(.08, .35), clienti = c(.6, .9), famiglie = c(.3, .7), pezzi = c(.05, .2), votanti = c(.35, .65))

proporzione <- function() {
  risolvi <- function(d) with(d, {
    ph <- x / n; q <- qnorm((1 + conf) / 2); q1 <- qnorm(conf); se <- sqrt(ph * (1 - ph) / n); g <- q * se
    phs <- c(ph, cifre3(ph), cifre4(ph), round(ph, 3)); ses <- sqrt(phs * (1 - phs) / n); ses <- c(ses, cifre3(ses), cifre4(ses))
    gs <- c(outer(tavola_z(q), ses)); gs <- c(gs, cifre3(gs), cifre4(gs))
    tol <- .02 * g + .001
    lato <- function(s) parte(ph + s * g, tol, list(una_coda = ph + s * q1 * se, solo_se = ph + s * se, scambiati = ph - s * g),
      validi = c(outer(phs, s * gs, "+"), round(outer(phs, s * gs, "+"), 3)))
    list(parti = list(
      stima = parte(ph, tol_prob(ph), list(complementare = 1 - ph), validi = phs),
      q = parte(q, TOL_Z, list(una_coda = q1), validi = tavola_z(q)),
      se = parte(se, .012 * se, list(senza_radice = ph * (1 - ph) / n, senza_q = sqrt(ph / n)), validi = ses),
      inf = lato(-1), sup = lato(1),
      ampiezza = parte(2 * g, .02 * 2 * g + .0005, list(margine = g), validi = c(2 * gs, cifre3(2 * gs), round(2 * gs, 3)))))
  })
  genera(112, list(
    list(contesto = "usano_r", dati = list(x = 48, n = 80, conf = .95)),
    list(contesto = "lenti", origine = "25 giugno 2026", dati = list(x = 18, n = 100, conf = .99))), function(i) {
    nome <- ciclo(names(QUOTE), i); r <- QUOTE[[nome]]
    n <- uno(c(80, 100, 120, 150, 160, 200, 240, 250, 300, 400, 500)); x <- round(n * runif(1, r[1], r[2]))
    if (min(x, n - x) < 10) return(NULL)
    list(contesto = nome, dati = list(x = x, n = n, conf = ciclo(c(.95, .99, .95, .90), i)))
  }, risolvi)
}

test_proporzione <- function() {
  risolvi <- function(d) {
    ph <- d$x / d$n; p0 <- d$p0; n <- d$n
    se <- sqrt(p0 * (1 - p0) / n); se_ph <- sqrt(ph * (1 - ph) / n); diff <- ph - p0; oss <- diff / se
    a <- if (d$coda == "bilaterale") 1 - d$alfa / 2 else 1 - d$alfa
    parti <- parti_test(oss, c(se, cifre3(se), cifre4(se)), c(diff, cifre3(ph) - p0, cifre4(ph) - p0), .005 + .012 * abs(oss), d$coda, d$alfa, pnorm, qnorm,
      list(senza_radice = diff / (p0 * (1 - p0) / n), senza_n = diff / sqrt(p0 * (1 - p0))), tol_crit = TOL_Z, crit_validi = tavola_z(qnorm(a)))
    parti$oss$vicini <- list(se_stimato = diff / se_ph)
    list(parti = c(list(stima = parte(ph, .0005 + .002 * ph, list(), validi = c(ph, cifre3(ph), cifre4(ph))),
      se = parte(se, .01 * se, list(senza_radice = p0 * (1 - p0) / n), list(se_stimato = se_ph), c(se, cifre3(se), cifre4(se)))), parti))
  }
  genera(113, list(list(contesto = "lenti", dati = list(x = 18, n = 100, p0 = .12, alfa = .05, coda = "destra"))), function(i) {
    nome <- ciclo(names(QUOTE), i); r <- QUOTE[[nome]]
    n <- uno(c(100, 125, 200, 250, 400, 500)); p0 <- estratto(max(.05, r[1]), r[2], .05); coda <- ciclo(c("destra", "sinistra", "bilaterale"), i)
    s <- runif(1, .6, 2.8) * switch(coda, sinistra = -1, destra = 1, bilaterale = sample(c(-1, 1), 1))
    x <- round(n * (p0 + s * sqrt(p0 * (1 - p0) / n)))
    if (n * p0 < 10 || n * (1 - p0) < 10 || min(x, n - x) < 5) return(NULL)
    d <- list(x = x, n = n, p0 = p0, alfa = ciclo(c(.05, .01, .05, .10), i), coda = coda)
    if (risolvi(d)$parti$p$v < .004) return(NULL)
    list(contesto = nome, dati = d)
  }, risolvi)
}

# `dato`: il massimo è sul margine d'errore, o sull'ampiezza di tutto l'intervallo (due margini).
numerosita <- function() {
  contesti <- list(stipendi = list(s = c(3000, 9000, 500), e = c(400, 2000, 100)), sonno = list(s = c(40, 90, 5), e = c(5, 25, 1)),
    peso = list(s = c(6, 20, 1), e = c(1, 6, .5)), attesa = list(s = c(3, 12, .5), e = c(.5, 4, .5)), spesa = list(s = c(20, 70, 5), e = c(3, 15, 1)))
  risolvi <- function(d) with(d, {
    e <- if (dato == "margine") massimo else massimo / 2
    q <- qnorm((1 + conf) / 2); q1 <- qnorm(conf); r <- q * sigma / e; g <- r^2; n <- ceiling(g)
    rs <- tavola_z(q) * sigma / e; tre <- setdiff(ceiling(c(cifre3(rs), cifre3(cifre3(tavola_z(q) * sigma) / e))^2), n)
    # con quattro cifre, da qualunque passaggio si cominci
    rs <- c(rs, cifre4(rs), cifre4(cifre4(tavola_z(q) * sigma) / e), cifre4(tavola_z(q) * cifre4(sigma / e)), sqrt(cifre4(cifre4(tavola_z(q)^2) * cifre4(sigma^2) / cifre4(e^2))))
    errato <- if (dato == "margine") massimo / 2 else massimo
    list(parti = list(
      q = parte(q, TOL_Z, list(una_coda = q1), validi = tavola_z(q)),
      grezzo = parte(g, .015 * g, list(senza_quadrato = r, una_coda = (q1 * sigma / e)^2, varianza = (q * sigma^2 / e)^2, margine = (q * sigma / errato)^2), validi = c(rs^2, cifre3(rs^2))),
      n = intero(n, c(list(difetto = floor(g)), if (length(tre) > 0) list(passaggi = tre[1])))),
      altri = list(margine = e, righe = I(unique(ceiling(rs^2)))))
  })
  genera(114, list(list(contesto = "stipendi", dati = list(sigma = 8000, dato = "margine", massimo = 1000, conf = .95))), function(i) {
    nome <- ciclo(names(contesti), i); r <- contesti[[nome]]
    d <- list(sigma = estratto(r$s[1], r$s[2], r$s[3]), dato = ciclo(c("margine", "margine", "ampiezza"), i), massimo = estratto(r$e[1], r$e[2], r$e[3]), conf = ciclo(c(.95, .99, .95, .90), i))
    v <- risolvi(d); n <- v$parti$n$v
    # stesso intero con ogni tavola e con passaggi a tre cifre (nella situazione della nota no: 15,7^2 dà 247)
    if (n < 20 || n > 900 || length(v$altri$righe) > 1 || !is.null(v$parti$n$errori$passaggi)) return(NULL)
    # mai vicino a un intero: basterebbe un arrotondamento per cambiarlo
    g <- v$parti$grezzo$v; if (min(g - floor(g), ceiling(g) - g) < .1) return(NULL)
    list(contesto = nome, dati = d)
  }, risolvi)
}

# ---- scrittura e controllo -----------------------------------------------------------------------------------------

ESERCIZI <- list(
  "tabella-congiunta" = congiunta, "bayes-due-vie" = bayes2, "bayes-tre-vie" = bayes3, "variabile-discreta" = discreta,
  "conteggio-prove" = binomiale, "conteggio-tempo" = poisson, "intervallo-media-sigma-nota" = media_nota,
  "intervallo-media-sigma-ignota" = media_ignota, "test-media-sigma-nota" = test_media(TRUE), "test-media-sigma-ignota" = test_media(FALSE),
  "intervallo-varianza" = varianza, "intervallo-proporzione" = proporzione, "test-proporzione" = test_proporzione, "numerosita-campione" = numerosita)

script <- normalizePath(sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1]))
cartella <- file.path(dirname(dirname(script)), "content", "statistica", "calcolo")
controlla <- "--controlla" %in% commandArgs(TRUE)

scrivi <- function(testo, file) { f <- file(file, "wb"); on.exit(close(f)); writeBin(charToRaw(enc2utf8(testo)), f) }
dove <- if (controlla) tempfile("calcolo-") else cartella
dir.create(dove, recursive = TRUE, showWarnings = FALSE)
for (id in names(ESERCIZI)) {
  righe <- vapply(ESERCIZI[[id]](), json, "")
  scrivi(paste0('{"id":"', id, '","varianti":[\n', paste(righe, collapse = ",\n"), "\n]}\n"), file.path(dove, paste0(id, ".json")))
}
# Le impronte permettono il controllo anche dove R non c'è.
file <- paste0(names(ESERCIZI), ".json")
impronte <- c(list(script = unname(tools::md5sum(script))), as.list(setNames(unname(tools::md5sum(file.path(dove, file))), file)))
scrivi(paste0(gsub(",", ",\n", json(impronte), fixed = TRUE), "\n"), file.path(dove, "impronte.json"))

if (controlla) {
  tutti <- c(file, "impronte.json"); leggi <- function(f) if (file.exists(f)) readBin(f, "raw", file.size(f)) else raw()
  diversi <- tutti[!vapply(tutti, function(f) identical(leggi(file.path(dove, f)), leggi(file.path(cartella, f))), logical(1))]
  unlink(dove, recursive = TRUE)
  if (length(diversi) > 0) {
    cat("Non corrispondono allo script:", paste(diversi, collapse = ", "), "\nRigenera con: Rscript scripts/genera-calcolo-statistica.R\n")
    quit(status = 1)
  }
  cat("I file corrispondono allo script.\n")
} else cat("Scritti", length(file), "esercizi in", cartella, "\n")
