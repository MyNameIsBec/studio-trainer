# Confronto fra un oggetto dello studente e i valori accettati. Ogni oggetto si riduce prima a una forma comune (numeri
# con le loro etichette), così table, matrix, data.frame, tibble o vettore con gli stessi valori sono la stessa risposta.
# Le regole sono spiegate a chi scrive gli esercizi in content/statistica/r/README.md.

DEFAULT_TOL <- 1e-4
# Sotto questa distanza due numeri sono uguali: 2 * (1 - pt(...)) dà 0 dove summary(lm) dà 1e-280.
ZERO <- 1e-12
TOTALS <- c("sum", "somma", "totale", "total", "tot")
MEANS <- c("mean", "media")
TOO_ROUNDED <- "troppo arrotondato per dire se è giusto: tieni almeno 3 cifre"
UNKNOWN_LABELS <- "etichette non riconosciute: attese"

# --- Numeri ---

is_integer <- function(e) abs(e) < 1e9 && abs(e - round(e)) < 1e-9

# v è e arrotondato (per eccesso o per difetto a metà) con almeno `digits` cifre significative
is_rounded <- function(v, e, digits = 3:10) {
  if (e == 0) return(FALSE)
  unit <- 10^(floor(log10(abs(e))) - digits + 1)
  any(abs(v / unit - round(v / unit)) < 1e-6 & abs(v - e) <= unit * (0.5 + 1e-6))
}

same_number <- function(v, e, tol) {
  if (is.na(v) || is.na(e)) return(is.na(v) && is.na(e))
  if (is.infinite(v) || is.infinite(e)) return(v == e)
  # un conteggio non si approssima, a meno che l'esercizio fissi la tolleranza
  if (is.na(tol)) tol <- if (is_integer(e)) 1e-8 else DEFAULT_TOL
  abs(v - e) <= max(tol * abs(e), ZERO) || (!is_integer(e) && is_rounded(v, e))
}

# A quanti decimali è arrotondato v, se sono gli stessi per tutti: round(100 * cv, 1) dà 69.2, 8.7, 65.5. Conta il numero
# più grande compatibile con e: round(c(0.9701, 0.0299), 3) dà 0.97 e 0.03, che sembrano averne 2.
common_decimals <- function(v, e) {
  known <- is.finite(v) & is.finite(e)
  if (!any(known) || !identical(v[!known], e[!known])) return(NULL)
  v <- v[known]; e <- e[known]
  for (d in 10:0) if (all(abs(v - round(v, d)) <= 1e-10 * abs(v) & abs(v - e) * 10^d <= 0.5 + 1e-6)) {
    # tutti zeri: 0 per 0.00002 è un arrotondamento, per 0.4 no
    return(if (d >= 2 || any(v != 0)) d)
  }
}
# Bastano 3 cifre significative nel valore maggiore; un valore diverso da zero può diventare 0 solo dal terzo decimale.
enough_decimals <- function(v, e, d) {
  largest <- max(abs(e[is.finite(e)]))
  largest > 0 && floor(log10(largest)) + 1 + d >= 3 && (d >= 3 || !any(v == 0 & abs(e) > ZERO, na.rm = TRUE))
}
# "" se i valori sono gli stessi, altrimenti il motivo
diff_numbers <- function(v, e, tol) {
  v <- as.numeric(v); e <- as.numeric(e)
  if (all(unlist(Map(same_number, v, e, tol)))) return("")
  d <- common_decimals(v, e)
  if (!is.null(d)) return(if (enough_decimals(v, e, d)) "" else TOO_ROUNDED)
  near <- function(a, b) is.finite(a) && is.finite(b) && !is_integer(b) && is_rounded(a, b, 1:2)
  hit <- unlist(Map(near, v, e))
  if (any(hit) && all(hit | unlist(Map(same_number, v, e, NA)))) TOO_ROUNDED else "valori diversi da quelli attesi"
}
same_numbers <- function(v, e, tol) diff_numbers(v, e, tol) == ""

# --- Etichette ---

# "Depth Class", "depth_class" e "depth.class" sono uguali; "a:b" e "b:a" sono la stessa interazione.
norm_labels <- function(x) {
  x <- gsub("\\s+", " ", tolower(trimws(x)))
  x <- gsub("(?<=[a-z])[ _.]+(?=[a-z])", "", x, perl = TRUE)
  x <- sub("^pr\\(>.*\\)$", "pvalue", x) # come in broom::tidy()
  vapply(strsplit(x, ":", fixed = TRUE), function(p) paste(sort(p), collapse = ":"), "")
}
plain_label <- function(x) gsub("[^a-z0-9:%]", "", chartr("àèéìòù", "aeeiou", norm_labels(x)))
BOOLEANS <- c(false = 0, no = 0, "0" = 0, true = 1, yes = 1, si = 1, "1" = 1)

# Oltre, le etichette sono nomi di osservazioni: confrontarle tutte fra loro non serve e dura decine di secondi.
MAX_LABELS <- 60
QUALIFIERS <- c("poco", "molto", "non", "no", "meno", "piu", "quasi", "senza")
qualifiers <- function(label) paste(intersect(QUALIFIERS, strsplit(chartr("ù", "u", tolower(label)), "[^a-z]+")[[1]]), collapse = " ")

# Quanto due etichette si somigliano, da 0 (uguali) a Inf: "profondi" e "profondo", "Superf" e "superficiale".
label_distance <- function(a, b) {
  if (a == b) return(0)
  short <- min(nchar(a), nchar(b)); long <- max(nchar(a), nchar(b))
  digits <- function(x) gsub("[^0-9]", "", x)
  # "gruppo1" non è "gruppo2", "chilled" non è "nonchilled"
  if (short < 3 || digits(a) != digits(b) || substr(a, 1, 1) != substr(b, 1, 1)) return(Inf)
  if (startsWith(a, b) || startsWith(b, a)) return(0.3 * (1 - short / long))
  d <- drop(utils::adist(a, b)) / long
  if (short >= 4 && d <= 0.34) d else Inf
}
# Per ogni etichetta di `a` la posizione in `b` di quella che le somiglia di più, se vale anche il contrario; NA altrimenti.
# "poco profondo" non somiglia a "profondo".
similar_labels <- function(wanted, mine) {
  a <- plain_label(wanted); b <- plain_label(mine)
  qa <- vapply(wanted, qualifiers, ""); qb <- vapply(mine, qualifiers, "")
  at <- rep(NA_integer_, length(a))
  d <- outer(seq_along(a), seq_along(b), Vectorize(function(i, j) if (qa[i] == qb[j]) label_distance(a[i], b[j]) else Inf))
  only_min <- function(x) if (is.finite(min(x)) && sum(x == min(x)) == 1) which.min(x) else 0L
  repeat {
    best <- apply(d, 1, only_min); back <- apply(d, 2, only_min)
    found <- which(best > 0 & c(0L, back)[best + 1] == seq_along(a))
    if (!length(found)) break
    at[found] <- best[found]
    d[found, ] <- Inf; d[, best[found]] <- Inf
  }
  left <- which(is.na(at))
  if (length(left) == 1 && length(a) > 1) at[left] <- setdiff(seq_along(b), at)
  at
}

# --- Coppie: "B-A" e "A-B" ---

# I modi di leggere un'etichetta come coppia, uno per trattino: i livelli possono contenerne ("Medio-alto-Alto").
splits <- function(label) {
  label <- gsub("\\s+(vs\\.?|e)\\s+|\\s*[\u2013\u2014]\\s*", "-", tolower(trimws(label)), perl = TRUE)
  cuts <- gregexpr("-", label, fixed = TRUE)[[1]]
  lapply(cuts[cuts > 1 & cuts < nchar(label)], function(i) norm_labels(c(substr(label, 1, i - 1), substring(label, i + 1))))
}
# Posizione in `mine` di ogni coppia di `wanted`, e se è scritta al contrario. Fra le letture di una coppia attesa conta
# quella che si ritrova nella risposta: così i livelli si ricavano dalle etichette attese, anche quando sono solo alcune.
match_pairs <- function(wanted, mine) {
  a <- lapply(wanted, splits); b <- lapply(mine, splits)
  find <- function(turn) vapply(a, function(x) {
    hit <- which(vapply(b, function(y) any(vapply(x, function(p) list(if (turn) rev(p) else p) %in% y, NA)), NA))
    if (length(hit)) hit[1] else NA_integer_
  }, 1L)
  same <- find(FALSE); turned <- find(TRUE)
  list(at = ifelse(is.na(same), turned, same), flip = is.na(same) & !is.na(turned))
}

# Come leggere le etichette di `mine` rispetto a quelle di `wanted`. `state`:
#   ok       abbinate: la posizione in `mine` di ognuna è in `at`
#   none     non ce ne sono (o sono solo numeri): conta la posizione
#   unknown  ci sono ma non dicono nulla: conta la posizione
#   against  quelle riconosciute smentiscono la posizione
align <- function(wanted, mine, k) {
  result <- function(state, at = seq_along(wanted), flip = rep(FALSE, length(at))) list(state = state, at = at, flip = flip)
  if (is.null(wanted) || is.null(mine) || isFALSE(k$names) || length(wanted) != length(mine)) return(result("none"))
  judge <- function(at, flip = rep(FALSE, length(at))) {
    if (!anyNA(at)) { if (!anyDuplicated(at)) return(result("ok", at, flip)) }
    else if (any(at != seq_along(at), na.rm = TRUE)) return(result("against"))
    result("unknown")
  }
  if (isTRUE(k$pairs) && any(lengths(lapply(wanted, splits)) > 0)) {
    p <- match_pairs(wanted, mine)
    return(judge(p$at, p$flip))
  }
  a <- norm_labels(wanted); b <- norm_labels(mine)
  if (anyDuplicated(a) || anyDuplicated(b)) return(result("unknown"))
  if (setequal(a, b)) return(result("ok", match(a, b)))
  a <- plain_label(wanted); b <- plain_label(mine)
  if (length(a) == 2 && all(c(a, b) %in% names(BOOLEANS))) {
    at <- match(BOOLEANS[a], BOOLEANS[b])
    return(if (anyNA(at) || anyDuplicated(at)) result("unknown") else result("ok", at))
  }
  if (!any(grepl("[a-z]", b)) || length(a) > MAX_LABELS) return(result("none"))
  judge(similar_labels(wanted, mine))
}
is_total <- function(labels) norm_labels(labels) %in% TOTALS
extra_totals <- function(mine, wanted) {
  if (is.null(mine) || any(is_total(wanted))) return(integer())
  which(is_total(mine))
}

# --- Forme comuni ---

number_like <- function(x) is.numeric(x) && !is.factor(x)
plain_frame <- function(x) {
  automatic <- .row_names_info(x) <= 0
  rows <- if (!automatic) trimws(attr(x, "row.names"))
  # aggregate() con più valori per gruppo mette una matrice in una colonna
  cols <- do.call(data.frame, c(lapply(unclass(x), function(col) if (is.matrix(col)) as.data.frame(col) else col), check.names = FALSE, stringsAsFactors = FALSE))
  numeric <- vapply(cols, number_like, NA)
  list(cols = as.list(cols), numeric = numeric, rows = rows)
}
text_of <- function(x) if (is.numeric(x)) format(x, trim = TRUE, digits = 15) else as.character(x)

# Tutti i modi di leggere x come vettore di numeri: list(v, names)
as_vectors <- function(x) {
  one <- function(v, names = NULL) list(list(v = as.vector(unclass(v)), names = names))
  if (is.data.frame(x)) {
    f <- plain_frame(x)
    n <- f$cols[f$numeric]; labels <- f$cols[!f$numeric]
    out <- list()
    if (length(labels)) for (col in n) out <- c(out, one(col, do.call(paste, c(lapply(labels, text_of), sep = ":"))))
    else {
      for (col in n) out <- c(out, one(col, f$rows))
      if (length(n) > 1) for (col in n[-1]) out <- c(out, one(col, text_of(n[[1]])))
    }
    if (nrow(x) == 1 && length(n) > 1) out <- c(one(unlist(n), names(n)), out)
    return(out)
  }
  if (is.list(x)) {
    if (is.object(x) || !length(x) || !all(vapply(x, function(e) number_like(e) && length(e) == 1, NA))) return(list())
    return(one(vapply(x, as.numeric, 0), names(x)))
  }
  if (!number_like(x)) return(list())
  d <- dim(x)
  if (length(d) == 1) return(one(x, dimnames(x)[[1]]))
  if (length(d) > 1) {
    long <- which(d > 1)
    if (length(long) > 1) return(list())
    return(one(x, if (length(long)) dimnames(x)[[long]]))
  }
  one(x, names(x))
}

# Da tre colonne (riga, colonna, valore) alla tabella; `absent`: combinazioni senza osservazioni
widen <- function(r, c, v) {
  r <- text_of(r); c <- text_of(c)
  if (anyDuplicated(data.frame(r, c))) return(list())
  rows <- unique(r); cols <- unique(c)
  m <- matrix(NA_real_, length(rows), length(cols), dimnames = list(rows, cols))
  absent <- !is.na(m); absent[] <- TRUE
  at <- cbind(match(r, rows), match(c, cols))
  m[at] <- v; absent[at] <- FALSE
  list(list(m = m, absent = absent))
}
# Tutti i modi di leggere x come tabella a doppia entrata: list(m, absent)
as_tables <- function(x) {
  one <- function(m, rows, cols) list(list(m = matrix(as.numeric(m), length(m) / max(1, NCOL(m)), NCOL(m), dimnames = list(rows, cols)), absent = NULL))
  if (inherits(x, "ftable")) x <- as.table(x)
  if (is.data.frame(x)) {
    f <- plain_frame(x)
    n <- f$cols[f$numeric]; labels <- f$cols[!f$numeric]
    out <- list()
    if (length(labels) == 2) for (col in n) out <- c(out, widen(labels[[1]], labels[[2]], col))
    if (length(labels) == 1 && length(n) >= 2) for (col in n[-1]) out <- c(out, widen(labels[[1]], n[[1]], col))
    if (length(labels) == 0 && length(n) >= 3) for (col in n[-(1:2)]) out <- c(out, widen(n[[1]], n[[2]], col))
    if (length(labels) <= 1 && length(n)) {
      wide <- one(do.call(cbind, unname(n)), if (length(labels)) text_of(labels[[1]]) else f$rows, names(n))
      out <- c(wide, out)
      # cella, n, media: una colonna per volta, con le celle come "a.b"
      cells <- if (length(labels)) text_of(labels[[1]]) else f$rows
      if (length(n) > 1 && !is.null(cells)) for (col in n) out <- c(out, one(cbind(col), cells, NULL))
    }
    return(out)
  }
  if (is.list(x)) {
    if (!length(x) || inherits(x, c("lm", "htest"))) return(list())
    flat <- vapply(x, function(e) number_like(e) && length(dim(e)) < 2, NA)
    if (all(flat)) { # tapply(y, g, summary): una riga per gruppo
      if (length(unique(lengths(x))) != 1) return(list())
      m <- do.call(rbind, lapply(x, function(e) { v <- as.vector(unclass(e)); names(v) <- names(e); v }))
      return(one(m, names(x) %||% dimnames(x)[[1]], colnames(m)))
    }
    parts <- lapply(x, as_tables) # summary(aov), TukeyHSD
    if (any(lengths(parts) == 0)) return(list())
    ms <- lapply(parts, function(p) p[[1]]$m)
    if (length(unique(vapply(ms, ncol, 1L))) != 1) return(list())
    m <- do.call(rbind, unname(ms))
    return(one(m, rownames(m), colnames(m)))
  }
  if (!number_like(x) || length(dim(x)) > 2) return(list())
  if (length(dim(x)) < 2) {
    v <- as_vectors(x)[[1]]
    return(one(cbind(v$v), v$names, NULL))
  }
  one(unclass(x), rownames(x), colnames(x))
}

# --- Stampa ---

show_number <- function(v) format(signif(v, 6), trim = TRUE, digits = 6)
show_values <- function(v, names) {
  if (!length(v)) return("(nessuno)")
  first <- seq_len(min(length(v), 20)) # prima di formattare: una risposta sbagliata può averne centinaia di migliaia
  text <- vapply(v[first], function(e) if (is.numeric(e)) show_number(e) else e, "")
  if (length(names)) text <- paste(names[first], "=", text)
  if (length(v) > 20) text <- c(text, sprintf("... (%d in tutto)", length(v)))
  paste(text, collapse = "\n")
}
show_table <- function(m) {
  width <- options(width = 120); on.exit(options(width))
  lines <- utils::capture.output(print(signif(utils::head(m, 40), 6), digits = 6))
  if (length(lines) > 30) lines <- c(utils::head(lines, 30), "...")
  paste(lines, collapse = "\n")
}

# --- Confronti: "" se uguali, altrimenti il motivo ---

labels_text <- function(l) paste0(paste0("`", utils::head(l, 12), "`", collapse = ", "), if (length(l) > 12) ", ...")

# Una differenza cambia segno se la coppia è al contrario, un p-value no: fra 0 e 1 non si distinguono, valgono entrambi.
turn_pairs <- function(v, e, flip) {
  signed <- any(e < 0 | e > 1, na.rm = TRUE)
  turn <- flip & (signed | (!is.na(v) & v < 0))
  ifelse(turn, -v, v)
}

diff_vector <- function(s, e, k) {
  drop <- extra_totals(s$names, e$names)
  if (length(drop)) s <- list(v = s$v[-drop], names = s$names[-drop])
  if (length(s$v) != length(e$v)) return(sprintf("valori presenti: %d; attesi: %d", length(s$v), length(e$v)))
  by <- align(e$names, s$names, k)
  if (by$state == "ok") {
    if (isTRUE(k$ordered) && is.unsorted(by$at)) return(paste("l'ordine chiesto è", labels_text(e$names)))
    return(diff_numbers(turn_pairs(s$v[by$at], e$v, by$flip), e$v, k$tol))
  }
  if (isTRUE(k$names)) return(paste("i nomi degli elementi devono essere", labels_text(e$names)))
  if (by$state == "against") return(paste(UNKNOWN_LABELS, labels_text(e$names)))
  if (isFALSE(k$ordered)) { s$v <- sort(s$v, na.last = TRUE); e$v <- sort(e$v, na.last = TRUE) }
  why <- diff_numbers(s$v, e$v, k$tol)
  if (why == "") return("")
  if (length(e$v) > 1 && same_numbers(sort(s$v), sort(e$v), k$tol)) {
    if (by$state == "unknown") return(paste0(UNKNOWN_LABELS, " ", labels_text(e$names), ". Se non le usi, i valori vanno in quest'ordine"))
    return(if (is.null(e$names)) "i valori ci sono, ma in un altro ordine" else paste("i valori ci sono, ma in un altro ordine: senza nomi, l'ordine è", labels_text(e$names)))
  }
  if (by$state == "unknown" && why != TOO_ROUNDED) paste0(why, " (", UNKNOWN_LABELS, " ", labels_text(e$names), ")") else why
}

diff_cells <- function(s, absent, e, tol) {
  # una combinazione senza osservazioni: tapply() dà NA, table() dà 0, count() non ha la riga
  empty <- is.na(s) | (if (is.null(absent)) FALSE else absent)
  keep <- !(empty & (is.na(e) | e == 0))
  if (any(keep)) diff_numbers(s[keep], e[keep], tol) else ""
}
# Una riga per combinazione, con etichette come "a.b" o "a:b": tapply(y, interaction(a, b), mean)
unfold <- function(s, e) {
  mine <- tolower(trimws(rownames(s$m)))
  if (ncol(s$m) != 1 || !length(mine) || min(dim(e)) < 2 || is.null(rownames(e)) || is.null(colnames(e))) return(s)
  rows <- tolower(rep(rownames(e), ncol(e))); cols <- tolower(rep(colnames(e), each = nrow(e)))
  for (sep in c(".", ":", "_", "-", " ", "/", ", ")) for (label in list(paste(rows, cols, sep = sep), paste(cols, rows, sep = sep))) {
    if (anyDuplicated(label) || anyDuplicated(mine) || !all(mine %in% label)) next
    m <- e; m[] <- s$m[match(label, mine), 1]
    absent <- e; absent[] <- !(label %in% mine)
    return(list(m = m, absent = absent == 1))
  }
  s
}
diff_table <- function(s, e, k) {
  e <- e$m
  wanted <- c(rownames(e), colnames(e))
  pick <- function(s, r, c) list(m = s$m[r, c, drop = FALSE], absent = if (!is.null(s$absent)) s$absent[r, c, drop = FALSE])
  without <- function(n, out) setdiff(seq_len(n), out)
  s <- pick(s, without(nrow(s$m), extra_totals(rownames(s$m), wanted)), without(ncol(s$m), extra_totals(colnames(s$m), wanted)))
  s <- unfold(s, e)
  if (!identical(sort(dim(s$m)), sort(dim(e)))) { # addmargins(..., FUN = mean)
    last <- function(labels) if (length(labels) && norm_labels(labels[length(labels)]) %in% setdiff(MEANS, norm_labels(wanted))) length(labels)
    s <- pick(s, without(nrow(s$m), last(rownames(s$m))), without(ncol(s$m), last(colnames(s$m))))
  }
  read <- function(m) list(r = align(rownames(e), rownames(m), k), c = align(colnames(e), colnames(m), k))
  score <- function(by) sum(c(against = -1, unknown = 0, none = 1, ok = 2)[c(by$r$state, by$c$state)])
  by <- read(s$m); turned <- read(t(s$m))
  if (identical(dim(t(s$m)), dim(e)) && score(turned) > score(by)) {
    s <- list(m = t(s$m), absent = if (!is.null(s$absent)) t(s$absent))
    by <- turned
  }
  if (!identical(dim(s$m), dim(e))) return(sprintf("la tabella è %d x %d; attesa %d x %d", nrow(s$m), ncol(s$m), nrow(e), ncol(e)))
  states <- c(by$r$state, by$c$state)
  if (isTRUE(k$names) && !all(states == "ok")) return(paste("le etichette devono essere", labels_text(wanted)))
  if ("against" %in% states) return(paste(UNKNOWN_LABELS, labels_text(wanted)))
  if (isTRUE(k$ordered) && (is.unsorted(by$r$at) || is.unsorted(by$c$at))) return(paste("l'ordine chiesto è", labels_text(wanted)))
  if (by$r$state == "ok") s <- pick(s, by$r$at, seq_len(ncol(e)))
  if (by$c$state == "ok") s <- pick(s, seq_len(nrow(e)), by$c$at)
  m <- turn_rows(s$m, colnames(e), by$r$flip)
  why <- diff_cells(m, s$absent, e, k$tol)
  if (why %in% c("", TOO_ROUNDED) || all(states == "ok") || isFALSE(k$names)) return(why)
  if ("unknown" %in% states) paste0(why, " (", UNKNOWN_LABELS, " ", labels_text(wanted), ")")
  else paste0(why, " (o in un altro ordine: ", labels_text(wanted), ")")
}
# TukeyHSD con la coppia al contrario: la differenza cambia segno e gli estremi si scambiano.
turn_rows <- function(m, columns, flip) {
  at <- match(c("diff", "lwr", "upr"), norm_labels(columns %||% ""))
  if (!any(flip)) return(m)
  if (!is.na(at[1])) m[flip, at[1]] <- -m[flip, at[1]]
  if (!anyNA(at[2:3])) m[flip, at[2:3]] <- -m[flip, at[3:2]]
  m
}

norm_text <- function(x) chartr("àèéìòù", "aeeiou", gsub("[ _]+", " ", tolower(trimws(x))))
as_texts <- function(x) {
  if (is.data.frame(x) && length(x) == 1) x <- x[[1]]
  if (!is.atomic(x) && !is.factor(x)) return(list())
  # which.max(...) dà la posizione, con il nome del gruppo
  c(list(text_of(as.vector(x))), if (is.numeric(x) && length(names(x))) list(names(x)))
}
NO_PAIRS <- c("nessuna", "nessuno", "nessuna coppia", "")
diff_pairs <- function(s, e) {
  s <- unique(s[!is.na(s) & !(norm_text(s) %in% NO_PAIRS)])
  if (length(s) > 10 * (length(e) + 10)) return(sprintf("coppie presenti: %d; attese: %d", length(s), length(e)))
  missing <- sum(is.na(match_pairs(e, s)$at)); extra <- sum(is.na(match_pairs(s, e)$at))
  if (missing + extra == 0) "" else sprintf("le coppie non sono quelle attese: ne mancano %d, %d sono in più", missing, extra)
}
diff_text <- function(s, e, k) {
  if (isTRUE(k$pairs)) return(diff_pairs(s, e))
  if (length(s) != length(e)) return(sprintf("valori presenti: %d; attesi: %d", length(s), length(e)))
  s <- norm_text(s); e <- norm_text(e)
  if (isFALSE(k$ordered)) { s <- sort(s, na.last = TRUE); e <- sort(e, na.last = TRUE) }
  wrong <- which(is.na(s) != is.na(e) | (!is.na(s) & !is.na(e) & s != e))
  if (!length(wrong)) return("")
  if (length(e) == 1) return("non è la risposta attesa")
  sprintf("%d valori su %d diversi da quelli attesi; il primo è il numero %d", length(wrong), length(e), wrong[1])
}

# Un modello conta per i valori che stima, non per come è scritto: lm o aov, formula con o senza `d$`, ordine dei fattori.
as_model <- function(x) {
  if (!inherits(x, c("lm", "summary.lm"))) return(list())
  residuals <- as.numeric(x$residuals)
  fitted <- if (!is.null(x$fitted.values)) as.numeric(x$fitted.values)
  df <- if (inherits(x, "summary.lm")) x$df[2] else x$df.residual
  if (!is.null(dim(x$residuals)) || is.null(df)) return(list())
  list(list(y = if (!is.null(fitted)) fitted + residuals, residuals = residuals, df = df, call = one_line_call(x$call)))
}
one_line_call <- function(call) paste(trimws(deparse(call)), collapse = " ")
diff_model <- function(s, e, k) {
  if (length(s$residuals) != length(e$residuals)) return(sprintf("osservazioni usate: %d; attese: %d", length(s$residuals), length(e$residuals)))
  tol <- if (is.na(k$tol)) DEFAULT_TOL else k$tol
  far <- function(a, b) any(abs(a - b) > tol * max(abs(e$y - mean(e$y)), ZERO))
  if (!is.null(s$y) && far(s$y, e$y)) return("la variabile risposta (quella a sinistra di ~) non è quella chiesta")
  if (s$df != e$df || far(s$residuals, e$residuals)) return("il modello stima valori diversi: controlla le variabili a destra di ~")
  ""
}

one_number <- function(x) {
  # un riepilogo con più numeri non è una risposta, anche se uno è quello giusto
  if (is.data.frame(x) && sum(lengths(Filter(number_like, plain_frame(x)$cols))) != 1) return(list())
  Filter(function(v) length(v$v) == 1, as_vectors(x))
}

FORMS <- list(
  numero = list(read = one_number, diff = diff_vector,
    show = function(s) show_number(s$v), wants = "un solo numero"),
  vettore = list(read = as_vectors, diff = diff_vector, show = function(s) show_values(s$v, s$names), wants = "un vettore di numeri"),
  tabella = list(read = as_tables, diff = diff_table, show = function(s) show_table(s$m), wants = "una tabella di numeri"),
  testo = list(read = as_texts, diff = diff_text, show = function(s) show_values(s, NULL), wants = "testo"),
  modello = list(read = as_model, diff = diff_model, show = function(s) s$call, wants = "un modello di `lm()` o `aov()`")
)

describe <- function(x) {
  if (is.null(x)) return("è vuoto (NULL)")
  if (inherits(x, "htest")) return("è il risultato intero di un test: estrai il valore che serve, per esempio con `$statistic`, `$p.value` o `$conf.int`")
  if (inherits(x, "lm")) return("è un modello intero: estrai il valore che serve")
  if (inherits(x, "summary.lm")) return("è il `summary` intero di un modello: estrai il valore che serve")
  if (is.function(x)) return("è una funzione")
  if (is.data.frame(x) || length(dim(x)) == 2) return(sprintf("è una tabella %d x %d", nrow(x), ncol(x)))
  if (is.atomic(x) && !length(x)) return("è vuoto")
  if (is.character(x) || is.factor(x)) return("contiene testo")
  if (is.atomic(x)) return(sprintf("ha %d elementi", length(x)))
  paste("è un oggetto di tipo", class(x)[1])
}

# `expected`: il valore della soluzione e quelli di `accept`; basta che ne torni uno.
compare_object <- function(x, expected, k) {
  form <- FORMS[[k$form]]
  if (k$form == "numero") k$names <- FALSE
  wanted <- lapply(expected, function(e) {
    read <- form$read(e)
    if (!length(read)) stop("il valore atteso non è ", form$wants)
    read[[1]]
  })
  if (isTRUE(k$pairs) && is.null(x)) x <- character()
  mine <- form$read(x)
  if (k$form == "testo" && !isTRUE(k$pairs)) mine <- Filter(length, mine)
  if (!length(mine)) return(list(passed = FALSE, message = paste0("`", k$object, "` deve essere ", form$wants, ", ma ", describe(x))))
  shown <- NULL
  for (e in wanted) for (s in mine) {
    why <- form$diff(s, e, k)
    if (why == "") return(list(passed = TRUE, message = paste0("`", k$object, "` è corretto")))
    # si spiega il primo confronto, a meno che un altro sia giusto ma troppo arrotondato: così l'atteso ha la stessa unità
    if (is.null(shown) || (why == TOO_ROUNDED && shown$why != TOO_ROUNDED)) shown <- list(why = why, e = e, s = s)
  }
  list(passed = FALSE, message = paste0("`", k$object, "`: ", shown$why), expected = form$show(shown$e), actual = form$show(shown$s))
}

why_missing <- function(name, student) {
  if (name %in% student$too_big) return(paste0("`", name, "` è troppo grande per essere corretto"))
  if (name %in% student$seen) return(paste0("`", name, "` è stato creato e poi cancellato"))
  similar <- setdiff(student$defined[norm_labels(student$defined) == norm_labels(name)], name)
  if (length(similar)) return(paste0("manca l'oggetto `", name, "`: hai creato `", similar[1], "`, il nome deve essere identico"))
  paste0("manca l'oggetto `", name, "`")
}
