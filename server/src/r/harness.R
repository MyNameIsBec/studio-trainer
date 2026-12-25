# Esegue il codice R dello studente come una console, o lo corregge. Uso:
#   Rscript --vanilla harness.R esegui  <root>   legge code.R e wanted.txt; scrive objects.rds, run.json e plots/*.png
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
    # parentesi o virgolette mai chiuse: conta la riga da cui parte l'istruzione, non la fine del codice
    if (grepl("unexpected (end of input|INCOMPLETE_STRING)", text)) {
      line <- start
      text <- paste0("istruzione non finita: manca una parentesi o una virgoletta di chiusura\n", text)
    } else if (start < line) {
      text <- paste0("l'istruzione che parte dalla riga ", start, " non è finita o è scritta male\n", text)
    }
    list(exprs = if (n > 0) before else expression(), error = list(message = paste("errore di sintassi:", text), line = line))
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
    state$line <- NULL; state$error <- NULL; state$plots <- 0; state$devices <- 0; state$done <- FALSE
    state$seen <- character(); state$warnings <- list()

    # Abitudini d'esame che senza schermo o senza rete fermerebbero il codice.
    open_device <- function(...) {
      state$devices <- state$devices + 1
      grDevices::png(at("plots", sprintf("%04d-%%04d.png", state$devices)), width = 840, height = 560, res = 96, type = "cairo")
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
      write_json(list(line = state$line, plots = state$plots), "progress.json")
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
      if (quit) cat("[quit() alla riga ", state$line, ": R si chiude, il resto del codice non viene eseguito]\n", sep = "")
      grDevices::graphics.off()
      save_objects()
      write_json(c(if (!is.null(state$error)) list(error = state$error), if (quit) list(quit = state$line), list(plots = state$plots)), "run.json")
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

    sink(stdout(), type = "message")
    code <- read_code(readLines(at("code.R"), encoding = "UTF-8", warn = FALSE))
    lines <- vapply(attr(code$exprs, "srcref"), function(s) as.integer(s)[1], 1L)
    setTimeLimit(elapsed = CODE_SECONDS)
    for (i in seq_along(code$exprs)) {
      state$line <- lines[i]
      checkpoint()
      ok <- withRestarts(tryCatch(withCallingHandlers({
        value <- withVisible(eval(code$exprs[[i]], globalenv()))
        if (value$visible) show_value(value$value)
        TRUE
      }, warning = function(w) {
        state$warnings <- c(state$warnings, list(w))
        invokeRestart("muffleWarning")
      }), error = function(e) {
        if (grepl("reached (elapsed|CPU) time limit", conditionMessage(e)))
          fail(sprintf("tempo scaduto: dopo %d secondi il codice non era finito (un ciclo che non termina?)", CODE_SECONDS), state$line)
        else fail(located(e, "Error"), state$line)
        FALSE
      }), too_many_plots = function() {
        fail(sprintf("troppi grafici: al massimo %d", MAX_PAGES), state$line)
        FALSE
      })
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
