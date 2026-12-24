# Confronto fra un oggetto dello studente e i valori accettati. Ogni oggetto si riduce prima a una forma comune (numeri
# con le loro etichette), così table, matrix, data.frame, tibble o vettore con gli stessi valori sono la stessa risposta.
# Le regole sono spiegate a chi scrive gli esercizi in content/statistica/r/README.md.

DEFAULT_TOL <- 1e-4
# Sotto questa distanza due numeri sono uguali: 2 * (1 - pt(...)) dà 0 dove summary(lm) dà 1e-280.
ZERO <- 1e-12
TOTALS <- c("sum", "somma", "totale", "total", "tot")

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
same_numbers <- function(v, e, tol) all(unlist(Map(same_number, v, e, tol)))
too_rounded <- function(v, e) {
  near <- function(a, b) is.finite(a) && is.finite(b) && !is_integer(b) && is_rounded(a, b, 1:2)
  exact <- function(a, b) isTRUE(same_number(a, b, NA))
  hit <- unlist(Map(near, v, e))
  any(hit) && all(hit | unlist(Map(exact, v, e)))
}

# --- Etichette ---

# "Depth Class", "depth_class" e "depth.class" sono uguali; "a:b" e "b:a" sono la stessa interazione.
norm_labels <- function(x) {
  x <- gsub("\\s+", " ", tolower(trimws(x)))
  x <- gsub("(?<=[a-z])[ _.]+(?=[a-z])", "", x, perl = TRUE)
  vapply(strsplit(x, ":", fixed = TRUE), function(p) paste(sort(p), collapse = ":"), "")
}
# Posizioni in `mine` delle etichette di `wanted`, o NULL se non sono le stesse.
match_labels <- function(wanted, mine) {
  if (is.null(wanted) || is.null(mine)) return(NULL)
  a <- norm_labels(wanted); b <- norm_labels(mine)
  if (anyDuplicated(a) || anyDuplicated(b) || !setequal(a, b)) return(NULL)
  match(a, b)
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
  text <- vapply(v, function(e) if (is.numeric(e)) show_number(e) else e, "")
  if (length(names)) text <- paste(names, "=", text)
  if (length(text) > 20) text <- c(utils::head(text, 20), sprintf("... (%d in tutto)", length(v)))
  paste(text, collapse = "\n")
}
show_table <- function(m) {
  width <- options(width = 120); on.exit(options(width))
  lines <- utils::capture.output(print(signif(m, 6), digits = 6))
  if (length(lines) > 30) lines <- c(utils::head(lines, 30), "...")
  paste(lines, collapse = "\n")
}

# --- Confronti: "" se uguali, altrimenti il motivo ---

wrong_values <- function(v, e) if (too_rounded(v, e)) "arrotondato troppo: tieni almeno 3 cifre significative" else "valori diversi da quelli attesi"
labels_text <- function(l) paste0("`", l, "`", collapse = ", ")

diff_vector <- function(s, e, k) {
  drop <- extra_totals(s$names, e$names)
  if (length(drop)) s <- list(v = s$v[-drop], names = s$names[-drop])
  if (length(s$v) != length(e$v)) return(sprintf("valori presenti: %d; attesi: %d", length(s$v), length(e$v)))
  by_name <- if (!isFALSE(k$names)) match_labels(e$names, s$names)
  if (is.null(by_name)) {
    if (isTRUE(k$names)) return(paste("i nomi degli elementi devono essere", labels_text(e$names)))
    if (isFALSE(k$ordered)) { s$v <- sort(s$v, na.last = TRUE); e$v <- sort(e$v, na.last = TRUE) }
    if (same_numbers(s$v, e$v, k$tol)) return("")
    why <- wrong_values(s$v, e$v)
    if (length(e$v) > 1 && same_numbers(sort(s$v), sort(e$v), k$tol))
      why <- if (is.null(e$names)) "i valori ci sono, ma in un altro ordine" else paste("i valori ci sono, ma in un altro ordine: senza nomi, l'ordine è", labels_text(e$names))
    return(why)
  }
  if (isTRUE(k$ordered) && is.unsorted(by_name)) return(paste("l'ordine chiesto è", labels_text(e$names)))
  if (same_numbers(s$v[by_name], e$v, k$tol)) "" else wrong_values(s$v[by_name], e$v)
}

same_cells <- function(s, absent, e, tol) {
  # una combinazione senza osservazioni: tapply() dà NA, table() dà 0, count() non ha la riga
  empty <- is.na(s) | (if (is.null(absent)) FALSE else absent)
  skip <- empty & (is.na(e) | e == 0)
  all(skip | mapply(same_number, s, e, MoreArgs = list(tol = tol)))
}
diff_table <- function(s, e, k) {
  e <- e$m
  drop_totals <- function(s) {
    r <- extra_totals(rownames(s$m), rownames(e)); c <- extra_totals(colnames(s$m), colnames(e))
    keep_r <- setdiff(seq_len(nrow(s$m)), r); keep_c <- setdiff(seq_len(ncol(s$m)), c)
    list(m = s$m[keep_r, keep_c, drop = FALSE], absent = if (!is.null(s$absent)) s$absent[keep_r, keep_c, drop = FALSE])
  }
  s <- drop_totals(s)
  match_dims <- function(m) if (!isFALSE(k$names)) list(match_labels(rownames(e), rownames(m)), match_labels(colnames(e), colnames(m)))
  both <- function(p) length(p) == 2 && !any(vapply(p, is.null, NA))
  by <- match_dims(s$m)
  if (!both(by) && both(turned <- match_dims(t(s$m)))) {
    s <- list(m = t(s$m), absent = if (!is.null(s$absent)) t(s$absent))
    by <- turned
  }
  if (!identical(dim(s$m), dim(e))) return(sprintf("la tabella è %d x %d; attesa %d x %d", nrow(s$m), ncol(s$m), nrow(e), ncol(e)))
  if (isTRUE(k$names) && !both(by)) return(paste("le etichette devono essere", labels_text(c(rownames(e), colnames(e)))))
  r <- by[1][[1]] %||% seq_len(nrow(e)); c <- by[2][[1]] %||% seq_len(ncol(e))
  if (isTRUE(k$ordered) && (is.unsorted(r) || is.unsorted(c))) return(paste("l'ordine chiesto è", labels_text(c(rownames(e), colnames(e)))))
  m <- s$m[r, c, drop = FALSE]
  if (same_cells(m, if (!is.null(s$absent)) s$absent[r, c, drop = FALSE], e, k$tol)) return("")
  if (both(by) || isFALSE(k$names)) return(wrong_values(m, e))
  paste0(wrong_values(m, e), " (o etichette diverse: attese ", labels_text(c(rownames(e), colnames(e))), ")")
}

norm_text <- function(x) chartr("àèéìòù", "aeeiou", gsub("[ _]+", " ", tolower(trimws(x))))
as_texts <- function(x) {
  if (is.data.frame(x) && length(x) == 1) x <- x[[1]]
  if (!is.atomic(x) && !is.factor(x) || !length(x)) return(list())
  # which.max(...) dà la posizione, con il nome del gruppo
  c(list(text_of(as.vector(x))), if (is.numeric(x) && length(names(x))) list(names(x)))
}
diff_text <- function(s, e, k) {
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

FORMS <- list(
  numero = list(read = function(x) Filter(function(v) length(v$v) == 1, as_vectors(x)), diff = diff_vector,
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
  shown <- form$show(wanted[[1]])
  mine <- form$read(x)
  if (!length(mine)) return(list(passed = FALSE, message = paste0("`", k$object, "` deve essere ", form$wants, ", ma ", describe(x))))
  first <- NULL
  for (e in wanted) for (s in mine) {
    why <- form$diff(s, e, k)
    if (why == "") return(list(passed = TRUE, message = paste0("`", k$object, "` è corretto")))
    first <- first %||% why
  }
  list(passed = FALSE, message = paste0("`", k$object, "`: ", first), expected = shown, actual = form$show(mine[[1]]))
}

why_missing <- function(name, student) {
  if (name %in% student$too_big) return(paste0("`", name, "` è troppo grande per essere corretto"))
  if (name %in% student$seen) return(paste0("`", name, "` è stato creato e poi cancellato"))
  similar <- setdiff(student$defined[norm_labels(student$defined) == norm_labels(name)], name)
  if (length(similar)) return(paste0("manca l'oggetto `", name, "`: hai creato `", similar[1], "`, il nome deve essere identico"))
  paste0("manca l'oggetto `", name, "`")
}
