# Esegue il codice R dello studente come una console, o lo corregge. Uso:
#   Rscript --vanilla harness.R esegui  <root>   legge code.R e wanted.txt; scrive objects.rds, run.json e plots/*.png
#                                                se c'è before.R (ciò che precede una selezione) lo esegue prima, in
#                                                silenzio, e scrive hidden.txt: le immagini da non mostrare
#                                                se c'è line (la riga del cursore), code.R è tutto il file: sceglie le
#                                                istruzioni che la toccano, scrive span.json ed esegue prima ciò che precede
#                                                e, prima di ogni istruzione, objects.rds e progress.json
#   Rscript --vanilla harness.R correggi <root>  legge solution.R, checks.R, code/<n>.R e objects/<n>.rds (una risposta
#                                                per numero; gli oggetti possono mancare); scrive check.json, con i
#                                                risultati di ogni risposta
# I due usi girano in processi diversi: il codice dello studente non raggiunge mai il confronto (compare.R).
# Tutto sta in un ambiente a parte, figlio di quello di base: né rm(list = ls()) né funzioni o variabili dello studente che
# si chiamano `get`, `c` o `T` lo toccano.
local({
  args <- commandArgs(trailingOnly = TRUE)
  root <- args[2]
  at <- function(...) file.path(root, ...)

  # Tempo per il codice, sotto i 20 s dopo i quali la sandbox uccide R: così restano da salvare gli oggetti già creati.
  CODE_SECONDS <- 16
  MAX_PAGES <- 50
  MAX_OBJECT_BYTES <- 4e6
  # Tutti insieme: oltre MAX_OBJECTS_BYTES (run.ts) non verrebbero letti.
  MAX_TOTAL_BYTES <- 12e6
  # Quanto può costare, in tutto, salvare gli oggetti prima di ogni istruzione: 0,3 s più un ventesimo del tempo passato.
  SAVE_SECONDS <- 0.3
  # Pacchetti che possono servire all'esame: install.packages() dice quali ci sono.
  USEFUL <- c("MASS", "dplyr", "tidyr", "tibble", "ggplot2", "labstatR", "moments", "e1071", "psych", "car", "lmtest", "DescTools", "broom", "tidyverse")

  # --- JSON (jsonlite può mancare) ---
  json_string <- function(x) {
    x <- iconv(paste(x, collapse = "\n"), "UTF-8", "UTF-8", sub = "?")
    x <- gsub("\\", "\\\\", x, fixed = TRUE)
    x <- gsub("\"", "\\\"", x, fixed = TRUE)
    x <- gsub("\n", "\\n", x, fixed = TRUE)
    x <- gsub("\t", "\\t", x, fixed = TRUE)
    paste0("\"", gsub("[[:cntrl:]]", "", x), "\"")
  }
  to_json <- function(x) {
    if (is.null(x)) return("null")
    if (is.list(x)) {
      parts <- vapply(x, to_json, "")
      if (is.null(names(x))) return(paste0("[", paste(parts, collapse = ","), "]"))
      return(paste0("{", paste0(vapply(names(x), json_string, ""), ":", parts, collapse = ","), "}"))
    }
    if (is.logical(x)) return(if (x) "true" else "false")
    if (is.numeric(x)) return(format(x, scientific = FALSE))
    json_string(x)
  }
  write_json <- function(x, file) writeLines(enc2utf8(to_json(x)), at(file), useBytes = TRUE)

  # --- Esecuzione ---
  # Chiamate del harness: in console non si vedrebbero.
  own_call <- function(call) is.null(call) || identical(call[[1]], quote(eval)) || identical(call[[1]], quote(withVisible))
  one_line <- function(call) {
    text <- deparse(call, width.cutoff = 100L)
    if (length(text) > 1) paste(text[1], "...") else text
  }
  located <- function(cond, prefix) {
    call <- conditionCall(cond)
    if (own_call(call)) paste0(prefix, ": ", conditionMessage(cond))
    else paste0(prefix, " in ", one_line(call), " : ", conditionMessage(cond))
  }

  # Le istruzioni e, se c'è un errore di sintassi, quelle che lo precedono: la console le avrebbe già eseguite.
  read_code <- function(lines) {
    attempt <- function(n) tryCatch(parse(text = lines[seq_len(n)], keep.source = TRUE, encoding = "UTF-8"), error = identity)
    exprs <- attempt(length(lines))
    if (!inherits(exprs, "error")) return(list(exprs = exprs))
    text <- conditionMessage(exprs)
    found <- regmatches(text, regexec("^<text>:([0-9]+):[0-9]+: (.*)$", text))[[1]]
    line <- if (length(found)) min(as.integer(found[2]), length(lines)) else length(lines)
    text <- if (length(found)) found[3] else text
    n <- line - 1
    while (n > 0 && inherits(before <- attempt(n), "error")) n <- n - 1
    code <- which(nzchar(trimws(sub("^\\s*#.*", "", lines))))
    start <- min(code[code > n], line)
    at <- line
    # parentesi o virgolette mai chiuse: conta la riga da cui parte l'istruzione, non la fine del codice
    if (grepl("unexpected (end of input|INCOMPLETE_STRING)", text)) {
      line <- start
      text <- paste0("istruzione non finita: manca una parentesi o una virgoletta di chiusura\n", text)
    } else if (start < line) {
      text <- paste0("l'istruzione che parte dalla riga ", start, " non è finita o è scritta male\n", text)
    }
    list(exprs = if (n > 0) before else expression(), error = list(message = paste("errore di sintassi:", text), line = line), at = at, start = start)
  }
  line_of <- function(exprs, i) as.integer(attr(exprs, "srcref")[[i]])[1]

  # Le istruzioni che precedono una selezione: list(steps, errors, skipped). Dopo un errore di sintassi si riprende dalla riga
  # successiva, come in console. L'istruzione che la selezione taglia a metà si scarta: `skipped` è la riga da cui parte.
  # `cut`: la selezione comincia in mezzo a una riga.
  read_before <- function(lines, cut) {
    steps <- list(); errors <- list(); skipped <- NULL
    add <- function(exprs, n = length(exprs)) for (i in seq_len(n)) steps[[length(steps) + 1]] <<- list(expr = exprs[[i]], line = line_of(exprs, i))
    repeat {
      code <- read_code(lines)
      if (is.null(code$error)) {
        n <- length(code$exprs)
        # "x <- 2 " prima di "+ 1" sarebbe valida da sola, ma è mezza istruzione; non lo è se segue un ; o un commento
        if (cut && n > 0) {
          end <- as.integer(attr(code$exprs, "srcref")[[n]])
          if (end[3] == length(lines) && !grepl("[;#]", substring(lines[end[3]], end[6] + 1))) {
            skipped <- line_of(code$exprs, n)
            n <- n - 1
          }
        }
        add(code$exprs, n)
        break
      }
      add(code$exprs)
      unfinished <- grepl("istruzione non finita", code$error$message, fixed = TRUE)
      if (unfinished || (cut && code$at == length(lines))) {
        skipped <- code$start
        # le istruzioni finite sulla stessa riga: x <- 1; y <- mean(
        rest <- lines
        rest[seq_len(skipped - 1)] <- ""
        for (i in rev(gregexpr(";", rest[skipped], fixed = TRUE)[[1]])) if (i > 0) {
          rest <- c(rest[seq_len(skipped - 1)], substr(lines[skipped], 1, i))
          whole <- read_code(rest)
          if (is.null(whole$error)) { add(whole$exprs); break }
        }
        break
      }
      errors <- c(errors, list(code$error))
      lines[seq_len(code$at)] <- ""
    }
    list(steps = steps, errors = errors, skipped = skipped)
  }

  # Le istruzioni che toccano la riga `cursor` (o, da una riga vuota o di commento, la successiva): c(from, to) e la riga
  # della successiva. Due istruzioni che condividono una riga vanno insieme; un errore di sintassi è un'istruzione a sé.
  statement_at <- function(lines, cursor) {
    from <- integer(); to <- integer()
    add <- function(a, b) { from <<- c(from, a); to <<- c(to, b) }
    rest <- lines
    repeat {
      code <- read_code(rest)
      for (ref in attr(code$exprs, "srcref")) add(ref[1], ref[3])
      if (is.null(code$error)) break
      unfinished <- grepl("istruzione non finita", code$error$message, fixed = TRUE)
      add(code$start, if (unfinished) length(lines) else code$at)
      if (unfinished || code$at >= length(lines)) break
      rest[seq_len(code$at)] <- ""
    }
    ahead <- which(to >= cursor)
    if (!length(ahead)) return(NULL)
    first <- ahead[which.min(from[ahead])]
    span <- c(from[first], to[first])
    repeat {
      touching <- from <= span[2] & to >= span[1]
      wider <- c(min(from[touching]), max(to[touching]))
      if (all(wider == span)) break
      span <- wider
    }
    later <- from[from > span[2]]
    c(list(from = span[1], to = span[2]), if (length(later)) list(`next` = min(later)))
  }

  # L'istruzione che parte dalla riga `skipped` non si chiude nemmeno con il testo che segue la selezione.
  never_closed <- function(lines, skipped) {
    lines[seq_len(skipped - 1)] <- ""
    code <- read_code(lines)
    !is.null(code$error) && code$start == skipped
  }

  # Le funzioni che il codice nomina. In `r$t.test` è un elemento di lista; in do.call("t.test", ...) il nome è una stringa.
  named_functions <- function(code) {
    # dove le funzioni di base ricevono il nome di un'altra funzione: argomento e posizione
    by_name <- list(do.call = c("what", 1), match.fun = c("FUN", 1), get = c("x", 1), get0 = c("x", 1), getFunction = c("name", 1),
      sapply = c("FUN", 2), lapply = c("FUN", 2), vapply = c("FUN", 2), apply = c("FUN", 3), tapply = c("FUN", 3), aggregate = c("FUN", 3),
      mapply = c("FUN", 1), Map = c("f", 1))
    empty <- function(x) identical(x, quote(expr = ))
    walk <- function(e) {
      if (is.symbol(e)) return(as.character(e))
      if (!is.call(e) && !is.expression(e) && !is.pairlist(e)) return(character())
      parts <- as.list(e)
      if (is.call(e) && is.symbol(e[[1]])) {
        head <- as.character(e[[1]])
        if (head %in% c("::", ":::")) return(as.character(e[[3]]))
        if (head %in% c("$", "@")) parts <- c(parts[2], if (is.call(e[[3]])) parts[3])
      }
      out <- unlist(lapply(parts, function(p) if (!empty(p)) walk(p)))
      called <- if (is.call(e)) walk(e[[1]])
      if (length(called) == 1 && called %in% names(by_name)) {
        where <- by_name[[called]]; args <- as.list(e)[-1]
        given <- if (where[1] %in% names(args)) args[where[1]] else {
          free <- if (is.null(names(args))) args else args[names(args) == ""]
          free[seq_along(free) == as.integer(where[2])]
        }
        # solo dentro una lista: in tapply(x, g, ) l'argomento è vuoto, e assegnarlo a una variabile darebbe errore a leggerla
        out <- c(out, unlist(Filter(is.character, given)))
      }
      out
    }
    # un'istruzione che walk() non regge (una somma di migliaia di termini) non deve impedire la correzione
    unique(unlist(lapply(seq_along(code), function(i) tryCatch(walk(code[[i]]), error = function(e) all.names(code[i])))))
  }

  run_student <- function() {
    wanted <- readLines(at("wanted.txt"), encoding = "UTF-8")
    state <- new.env()
    state$line <- NULL; state$error <- NULL; state$plots <- 0; state$devices <- 0; state$done <- FALSE; state$late <- FALSE
    state$seen <- character(); state$warnings <- list()
    # con una selezione: `before` è vero mentre si esegue ciò che la precede
    cursor <- if (file.exists(at("line"))) as.integer(readLines(at("line")))
    selection <- file.exists(at("before.R")) || !is.null(cursor)
    state$before <- FALSE; state$before_errors <- list(); state$skipped <- NULL; state$unclosed <- FALSE
    state$pages <- list(); state$hidden <- character(); state$drawn <- list()

    # Abitudini d'esame che senza schermo o senza rete fermerebbero il codice.
    open_device <- function(...) {
      state$devices <- state$devices + 1
      grDevices::png(at("plots", sprintf("%04d-%%04d.png", state$devices)), width = 840, height = 560, res = 96, type = "cairo")
      if (selection) {
        grDevices::dev.control("enable") # serve a drawn_items()
        state$pages[[as.character(grDevices::dev.cur())]] <- sprintf("^%04d-", state$devices)
      }
    }
    # Quanto si è disegnato sulla pagina aperta: par(), layout() e le misure del testo non lasciano segni.
    drawn_items <- function() {
      items <- as.list(grDevices::recordPlot()[[1]])
      sum(!vapply(items, function(item) {
        name <- tryCatch(item[[2]][[1]]$name, error = function(e) NULL)
        is.character(name) && name %in% c("C_par", "C_layout", "C_strWidth", "C_strHeight", "palette2")
      }, NA))
    }
    # Le pagine rimaste aperte prima della selezione: si mostrano solo se la selezione ci disegna.
    each_device <- function(f) {
      current <- grDevices::dev.cur()
      for (id in intersect(names(state$pages), as.character(grDevices::dev.list()))) {
        grDevices::dev.set(as.integer(id))
        tryCatch(f(id), error = function(e) NULL)
      }
      if (current > 1) grDevices::dev.set(current)
    }
    write_hidden <- function() writeLines(state$hidden, at("hidden.txt"))
    last_page <- function(id) utils::tail(list.files(at("plots"), state$pages[[id]]), 1)
    hide_pages <- function() {
      state$hidden <- list.files(at("plots"))
      each_device(function(id) {
        page <- last_page(id)
        if (length(page)) state$drawn[[id]] <- list(page = page, items = drawn_items())
      })
      write_hidden()
    }
    show_changed <- function(...) if (length(state$drawn)) {
      each_device(function(id) {
        old <- state$drawn[[id]]
        if (is.null(old)) return()
        # se si è già passati a un'altra pagina, di quella vecchia ha deciso la chiamata da before.plot.new
        if (last_page(id) == old$page) {
          if (drawn_items() == old$items) return()
          state$hidden <- setdiff(state$hidden, old$page)
        }
        state$drawn[[id]] <- NULL
      })
      write_hidden()
    }
    note <- function(text) function(...) { cat("[", text, "]\n", sep = ""); invisible(NULL) }
    window <- function(...) invisible(open_device())
    installed <- function(p) nzchar(suppressWarnings(system.file(package = p)))
    install <- function(pkgs = character(), ...) {
      pkgs <- as.character(pkgs)
      missing <- Filter(Negate(installed), pkgs)
      quoted <- function(p) paste0("`", p, "`", collapse = ", ")
      cat("[install.packages() qui non scarica nulla: ", if (length(pkgs) && !length(missing)) {
        paste0(quoted(pkgs), if (length(pkgs) == 1) " c'è già" else " ci sono già")
      } else {
        paste0(if (length(missing)) paste0(quoted(missing), if (length(missing) == 1) " non è disponibile. " else " non sono disponibili. "),
          "Oltre a quelli di base ci sono ", paste(Filter(installed, USEFUL), collapse = ", "))
      }, "]\n", sep = "")
      invisible(NULL)
    }
    attach(list(
      x11 = window, X11 = window, windows = window, quartz = window,
      View = function(x, ...) { cat("[View() qui non apre una finestra: ecco le prime righe]\n"); print(utils::head(x)); invisible(NULL) },
      fix = note("fix() qui non è disponibile"),
      install.packages = install
    ), name = "studio-trainer", warn.conflicts = FALSE)
    options(device = open_device, width = 90, max.print = 5000)
    count_plot <- function(...) {
      # un errore qui non basta: R esegue questa funzione dentro try()
      # si limitano le immagini, non i riquadri: pairs(Boston) ne ha 196 in una sola
      if (length(list.files(at("plots"))) > MAX_PAGES) invokeRestart("too_many_plots")
      state$plots <- state$plots + 1
    }
    setHook("plot.new", count_plot); setHook("grid.newpage", count_plot)
    # prima che una pagina nuova azzeri l'elenco di ciò che si è disegnato
    if (selection) { setHook("before.plot.new", show_changed); setHook("before.grid.newpage", show_changed) }

    present <- function(name) exists(name, envir = globalenv(), inherits = FALSE)
    # `d$classe <- ...` al posto di `classe <- ...`: vale la colonna del dataset più lungo (le tabelle riassuntive ne hanno
    # una con lo stesso nome), se non ce ne sono due diverse.
    column <- function(name) {
      frames <- Filter(function(f) is.data.frame(f) && name %in% names(f), mget(ls(globalenv()), envir = globalenv()))
      rows <- vapply(frames, nrow, 1L)
      found <- unique(lapply(frames[rows == max(rows, 0)], function(f) as.character(f[[name]])))
      if (length(found) == 1) frames[[which.max(rows)]][[name]]
    }
    saved <- character()
    save_objects <- function() {
      out <- list(); too_big <- character(); total <- 0
      for (name in wanted) tryCatch({
        value <- if (present(name)) get(name, envir = globalenv()) else column(name)
        if (present(name) || !is.null(value)) {
          bytes <- serialize(value, NULL)
          if (length(bytes) <= MAX_OBJECT_BYTES && total + length(bytes) <= MAX_TOTAL_BYTES) {
            out[[name]] <- bytes
            total <- total + length(bytes)
          } else too_big <- c(too_big, name)
        }
      }, error = function(e) too_big <<- c(too_big, name))
      saved <<- Filter(present, names(out))
      saveRDS(list(objects = out, too_big = too_big, seen = state$seen, defined = ls(globalenv())), at("objects.tmp"), compress = FALSE)
      # mai un file a metà, se R viene ucciso mentre scrive
      file.rename(at("objects.tmp"), at("objects.rds"))
    }
    # Un'istruzione come Sys.sleep(60) non si lascia interrompere dal limite di tempo: R viene ucciso e finish() non arriva.
    now <- function() proc.time()[[3]]
    started <- now(); saving <- 0
    checkpoint <- function() {
      write_json(list(line = state$line, plots = state$plots, before = state$before), "progress.json")
      # un oggetto cancellato dopo l'ultimo salvataggio non deve restare con il valore vecchio
      deleted <- !all(vapply(saved, present, NA))
      if (!length(wanted) || (!deleted && saving > SAVE_SECONDS + (now() - started) / 20)) return(invisible())
      before <- now()
      save_objects()
      saving <<- saving + now() - before
    }
    finish <- function(quit) {
      if (state$done) return(invisible())
      state$done <- TRUE
      setTimeLimit()
      while (sink.number() > 0) sink()
      if (quit && !state$before) cat("[quit() alla riga ", state$line, ": R si chiude, il resto del codice non viene eseguito]\n", sep = "")
      grDevices::graphics.off()
      save_objects()
      write_json(c(if (!is.null(state$error)) list(error = state$error), if (quit) list(quit = state$line), if (state$late) list(late = TRUE), list(plots = state$plots),
        if (selection) list(before = state$before, before_errors = state$before_errors), if (!is.null(state$skipped)) list(skipped = state$skipped),
        if (state$unclosed) list(unclosed = TRUE)), "run.json")
    }
    # quit() non passa dalla fine del ciclo qui sotto, ma chiama i finalizzatori.
    reg.finalizer(state, function(e) finish(quit = TRUE), onexit = TRUE)

    show_warnings <- function() {
      w <- state$warnings
      state$warnings <- list()
      if (length(w) == 0) return(invisible())
      shown <- vapply(utils::head(w, 10), function(cond) sub("^: ", "", located(cond, "")), "")
      shown <- sub("^ in ", "In ", shown)
      if (length(w) == 1) cat("Warning message:\n", shown, "\n", sep = "")
      else cat("Warning messages:\n", paste0(seq_along(shown), ": ", shown, "\n"), if (length(w) > 10) paste0("... e altri ", length(w) - 10, "\n"), sep = "")
    }
    fail <- function(message, line, shown = message) {
      if (state$before) {
        state$before_errors <- c(state$before_errors, list(list(message = message, line = line)))
        return(invisible())
      }
      state$error <- list(message = message, line = line)
      cat(shown, "\n", sep = "")
    }

    # print() cerca i metodi (print.classe) da dove è chiamata: deve vedere quelli definiti dallo studente
    show_value <- function(value) {
      here <- new.env(parent = globalenv())
      here$value <- value
      here$print <- if (isS4(value)) methods::show else base::print
      eval(quote(print(value)), here)
    }

    # Esegue un'istruzione: "ok", "error" (la console proseguirebbe) o "stop" (tempo o grafici oltre il limite).
    run_step <- function(expr, line) {
      state$line <- line
      checkpoint()
      withRestarts(tryCatch(withCallingHandlers({
        value <- withVisible(eval(expr, globalenv()))
        if (value$visible) show_value(value$value)
        "ok"
      }, warning = function(w) {
        state$warnings <- c(state$warnings, list(w))
        invokeRestart("muffleWarning")
      }), error = function(e) {
        late <- grepl("reached (elapsed|CPU) time limit", conditionMessage(e))
        if (late) state$late <- TRUE
        if (late) fail(sprintf("tempo scaduto: dopo %d secondi il codice non era finito (un ciclo che non termina?)", CODE_SECONDS), state$line)
        else fail(located(e, "Error"), state$line)
        if (late) "stop" else "error"
      }), too_many_plots = function() {
        fail(sprintf("troppi grafici: al massimo %d", MAX_PAGES), state$line)
        "stop"
      })
    }

    lines <- readLines(at("code.R"), encoding = "UTF-8", warn = FALSE)
    before_lines <- if (file.exists(at("before.R"))) readLines(at("before.R"), encoding = "UTF-8", warn = FALSE)
    if (!is.null(cursor)) {
      span <- statement_at(lines, cursor)
      # niente da eseguire: nemmeno ciò che precede
      if (is.null(span)) return(finish(quit = FALSE))
      # subito: deve restare anche se R viene ucciso
      write_json(span, "span.json")
      before_lines <- lines[seq_len(span$from - 1)]
      lines <- c(rep("", span$from - 1), lines[span$from:span$to])
    }

    setTimeLimit(elapsed = CODE_SECONDS)
    if (selection) {
      state$before <- TRUE
      quiet <- file(nullfile(), "w")
      sink(quiet, type = "message")
      before <- read_before(before_lines, file.exists(at("cut")))
      state$before_errors <- before$errors; state$skipped <- before$skipped
      if (!is.null(before$skipped) && file.exists(at("whole"))) {
        state$unclosed <- never_closed(readLines(at("whole"), encoding = "UTF-8", warn = FALSE), before$skipped)
      }
      for (step in before$steps) {
        if (sink.number() == 0) sink(quiet) # anche se il codice ha chiamato sink()
        if (run_step(step$expr, step$line) == "stop") return(finish(quit = FALSE))
      }
      while (sink.number() > 0) sink()
      state$warnings <- list()
      hide_pages()
      state$before <- FALSE
      # ciò che system() ha stampato fin qui non passa da sink(): run.ts scarta tutto quello che precede il segno
      cat(readLines(at("mark")), "\n", sep = "")
      flush(stdout())
    }
    sink(stdout(), type = "message")
    code <- read_code(lines)
    for (i in seq_along(code$exprs)) {
      ok <- run_step(code$exprs[[i]], line_of(code$exprs, i)) == "ok"
      show_changed()
      show_warnings()
      state$seen <- union(state$seen, Filter(present, wanted))
      if (!ok) break
    }
    if (is.null(state$error) && !is.null(code$error)) fail(code$error$message, code$error$line)
    finish(quit = FALSE)
  }

  # --- Correzione ---
  check_student <- function() {
    source(at("compare.R"), local = TRUE, encoding = "UTF-8")
    checks <- eval(parse(at("checks.R"), encoding = "UTF-8", keep.source = FALSE))
    broken <- function(where) function(e) {
      write_json(list(broken = paste0(where, ": ", conditionMessage(e))), "check.json")
      quit(status = 0, runLast = FALSE)
    }
    options(device = function(...) grDevices::pdf(NULL))
    sink(nullfile())
    tryCatch(
      for (e in parse(at("solution.R"), encoding = "UTF-8", keep.source = FALSE)) print(eval(e, globalenv())),
      error = broken("solution.R"))
    expected <- lapply(checks, function(k) {
      main <- tryCatch(get(k$object, envir = globalenv(), inherits = FALSE), error = broken("solution.R"))
      others <- lapply(k$accept, function(text) tryCatch(eval(parse(text = text), new.env(parent = globalenv())), error = broken(text)))
      c(list(main), others)
    })
    results_of <- function(student) if (!is.null(student)) unname(Map(function(k, e) {
      bytes <- student$objects[[k$object]]
      tryCatch(
        if (is.null(bytes)) list(passed = FALSE, missing = TRUE, message = why_missing(k$object, student))
        else compare_object(unserialize(bytes), e, k),
        error = function(err) list(passed = FALSE, message = paste0("`", k$object, "` non si può confrontare: ", conditionMessage(err))))
    }, checks, expected))
    # dal codice già analizzato: i commenti non contano, stats::t.test e do.call("t.test") sì
    forbidden <- readLines(at("forbidden.txt"), encoding = "UTF-8")
    answers <- lapply(seq_along(list.files(at("code"))), function(n) {
      objects <- at("objects", paste0(n, ".rds"))
      code <- read_code(readLines(at("code", paste0(n, ".R")), encoding = "UTF-8", warn = FALSE))
      list(results = results_of(if (file.exists(objects)) readRDS(objects)), forbidden = as.list(if (length(forbidden)) intersect(forbidden, named_functions(code$exprs))))
    })
    write_json(list(answers = answers), "check.json")
  }

  switch(args[1], esegui = run_student(), correggi = check_student())
}, envir = new.env(parent = baseenv()))
