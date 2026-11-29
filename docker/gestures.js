/*
 * Touch gestures for EBaC in the Home Assistant app.
 *
 * This script is added to the web page of ttyd, the web terminal EBaC runs
 * in. The terminal itself never passes swipes on to the program, and every
 * tap makes a phone show its keyboard; so the gestures are recognised here,
 * in the page, and turned into the keys EBaC already understands.
 *
 * EBaC says which screen is showing with a private escape sequence,
 * "ESC ] 7766 ; name BEL" (only when EBAC_GESTURES is set; see scr_mode()
 * in EBaC's curses.c), and the gestures depend on it:
 *
 *   screen    tap                              swipe
 *   menu      the nearest of C, A, V, S, I    -
 *             or E (under A: G, P or X):
 *             that key
 *   trans     the nearest numbered translation  left/right: back, unchanged
 *   transenter  (more than 9 translations, shown a page at a time)
 *             a numbered translation: its       up/down: next/previous page;
 *             number and Enter                  left/right: back, unchanged
 *   list      a result (any line of it): its    up: next page, down: previous
 *             label                             left/right: back (x)
 *   passage   -                                 up/down: next/previous verse;
 *                                               a long swipe: next/previous
 *                                               screen; left/right: back (x);
 *                                               with two fingers, up/down: the
 *                                               next/previous book (f, b)
 *   anykey    anywhere: a key ("Press any key") any: a key
 *   search    keyboard up: Enter               down: the previous search in
 *                                               the history, up: the next
 *                                               (Up and Down arrows), any length;
 *                                               left/right: cursor left/right,
 *                                               a long one: to that end of the
 *                                               line (CTRL-A, CTRL-E; on a
 *                                               Hebrew line too, as it looks)
 *   input     keyboard up: Enter               left: erase a character
 *   (book,                                      (Backspace), a long one: the
 *   chapter,                                    whole entry (CTRL-U);
 *   verse)                                      right: Enter
 *   addlist   -                                 up: next page, down: previous
 *   (A: the                                     (what was typed erased, then
 *   lists of                                    n or p and Enter); left/right:
 *   languages,                                  Enter (what was typed, such as
 *   translations)                               1 for English; or alone, back)
 *
 * A tap this script uses doesn't bring up the keyboard, except on View,
 * Search, Add a translation and Project Gutenberg in the main menu, which ask for typing next. Any other tap works
 * as before: it brings up the keyboard.
 *
 * The font: a pinch (on any screen) makes it larger (fingers apart) or
 * smaller (together), by a pixel for a moderate pinch and a few for a large
 * one, never more than 4; on the main menu, a notch of the mouse wheel does
 * a pixel (up, larger), and so do F and f, which EBaC asks for with
 * "font+" and "font-" in the same escape sequence. The size is kept in this
 * browser, and the terminal refitted: more rows and columns, or fewer.
 *
 * Letters a phone keyboard holds back as a word being composed are sent to
 * EBaC at once (see "Keyboards that hold back what is typed", below).
 *
 * The terminal's scrollback (the lines that have scrolled off the top) is
 * turned off. EBaC redraws the whole screen itself, so those lines are only
 * old screens, and the terminal would scroll back to them on a swipe down,
 * fighting the swipe's own job (previous verse or page). The terminal's own
 * touch scrolling is also kept from seeing the swipes this script uses.
 *
 * Hiding a phone's keyboard leaves the terminal's typing box focused, and
 * the phone then brings the keyboard back as soon as the screen is redrawn,
 * shrinking the window in the middle of a page: a page back would skip the
 * lines in between. So a gesture made while the keyboard is hidden lets go
 * of the typing box first, and the keyboard stays hidden. (While it's
 * showing, gestures leave it showing.) A tap anywhere else still brings it
 * up.
 */
(function () {
    "use strict";

    var MODE_OSC = 7766;    /* EBaC's "which screen" escape sequence */
    var TAP_MAX = 24;       /* px: a touch moving less than this is a tap */
    /* The font's size (F and f on EBaC's main menu, and a pinch): in CSS
       pixels, a pixel a step (the smallest worth taking), kept in this
       browser for the next time (November 17, 2026, the designer) */
    var FONT_MIN = 8, FONT_MAX = 40;
    var FONT_KEY = "ebac-font-size";
    var LONG_SWIPE = 0.3;   /* a sideways swipe longer than this share of
                               the terminal's width is a long one: to the
                               start or end of the line, say */
    var LONG_SCROLL = 0.2;  /* a swipe up or down in a passage longer than
                               this share of the terminal's height is a long
                               one: a whole screen (0.3 before 2.2.3, which
                               took more of a swipe than seemed natural) */

    var mode = "";          /* the screen EBaC last said it was showing */
    var term = null;        /* the terminal being listened to */
    var touchTerm = null;   /* the terminal the touch handlers are on */
    var start = null;       /* where the current touch began */
    var two = null;         /* a two-finger touch: where the two fingers'
                               midpoint began, and where it is now */
    var lastTouchEnd = 0;   /* to ignore the click a browser adds after a tap */
    var fullHeight = {};    /* the tallest the window has been, per width */
    var ROTATE_TIME = 1500; /* ms: a lost focus this close to a change in
                               width comes from turning the phone */
    var lettingGo = false;  /* this script is taking the focus away itself */
    var lastWidth = window.innerWidth;
    var widthChanged = 0;   /* when the window's width last changed */
    var focusLost = 0;      /* when the typing box last lost the focus */

    /*
    ** Troubleshooting: with the app's "debug_overlay" option on, the page
    ** is given window.EBAC_DEBUG, and a small box in the top right corner
    ** lists what this script sees: the focus coming and going, the window
    ** changing size, and its attempts to take the focus back. (For a phone
    ** whose behaviour can't be reproduced elsewhere: a screenshot shows it.)
    */
    var debugBox = null, debugLines = [], debugStart = Date.now();

    function debug(text) {
        if (!window.EBAC_DEBUG)
            return;
        if (!debugBox && document.body) {
            debugBox = document.createElement("div");
            debugBox.style.cssText = "position:fixed;top:0;right:0;z-index:99999;" +
                "max-width:70%;padding:2px 4px;font:9px/1.2 monospace;" +
                "white-space:pre;overflow:hidden;pointer-events:none;" +
                "background:rgba(255,255,160,0.85);color:#000";
            document.body.appendChild(debugBox);
        }
        debugLines.push(((Date.now() - debugStart) / 1000).toFixed(1) + " " + text);
        if (debugLines.length > 32)
            debugLines.shift();
        if (debugBox)
            debugBox.textContent = debugLines.join("\n");
    }

    /* the element with the focus in a document, looking inside shadow roots
       (as Home Assistant's page uses them) */
    function deepActive(doc) {
        var a = doc.activeElement;
        while (a && a.shadowRoot && a.shadowRoot.activeElement)
            a = a.shadowRoot.activeElement;
        return a;
    }

    /* the focus, in short: this page focused (P) or not (p) and what has it;
       then Home Assistant's page around it (T or t) and what has it there */
    function focusState() {
        var a = document.activeElement, text, top;

        text = (document.hasFocus() ? "P " : "p ") +
            (term && a === term.textarea ? "box" : a ? a.tagName.toLowerCase() : "none");
        try {
            if (window.parent !== window) {
                top = window.parent.document;
                a = deepActive(top);
                text += " / " + (top.hasFocus() ? "T " : "t ") +
                    (a ? a.tagName.toLowerCase() + (a.id ? "#" + a.id : "") : "none");
            }
        } catch (err) {
            text += " / ?";             /* (another origin: can't see it) */
        }
        return text;
    }

    function send(key) {
        term.input(key, true);
    }

    /* the window whose visible area the keyboard changes: Home Assistant's
       own page, around the frame this page is in (same site, so it can be
       read), or this page by itself */
    function outerWindow() {
        try {
            if (window.top !== window && window.top.document)
                return window.top;
        } catch (err) {
            /* (another site: only this page) */
        }
        return window;
    }

    /*
    ** The height of the part of this page that can be seen: above the
    ** keyboard. On some phones (the Home Assistant app on Android, say) the
    ** keyboard is drawn over the page without making it smaller, and only
    ** the outer page's visual viewport shrinks; this frame keeps its full
    ** height. So it is measured there: from this frame's top to the bottom
    ** of what can be seen.
    */
    function windowHeight() {
        var w = outerWindow(), vv = w.visualViewport, top = 0, h;

        if (!vv)
            return window.innerHeight;
        if (w !== window) {
            try {
                top = window.frameElement ?
                    window.frameElement.getBoundingClientRect().top : 0;
            } catch (err) {
                top = 0;
            }
        }
        h = vv.offsetTop + vv.height - top;
        return (h > 0 && h < window.innerHeight) ? h : window.innerHeight;
    }

    /*
    ** Fit the terminal to the part of the page above the keyboard, so that
    ** EBaC (and the translation importers) are told only the rows that can
    ** be seen, and draw their screens to fit: ttyd sizes the terminal to
    ** its container (#terminal-container) when the window is resized, so
    ** the container is made that height and ttyd told to fit again. With
    ** no keyboard over the page, it is its full height again.
    */
    var fitTimer = null;
    function fitToVisible() {
        var box = document.getElementById("terminal-container"),
            h = Math.floor(windowHeight()), top, want;

        if (!box)
            return;
        /* (below anything above it on the page, such as the web page's
           offer of a home-screen shortcut: none on ttyd's) */
        top = Math.max(0, Math.round(box.getBoundingClientRect().top));
        want = (h < window.innerHeight - 2) ? (h - top) + "px" : "";
        if (box.style.height === want)
            return;
        box.style.height = want;
        debug("fit to " + (want || "the full height"));
        window.dispatchEvent(new Event("resize"));      /* ttyd fits */
    }
    function fitSoon() {
        if (fitTimer)
            clearTimeout(fitTimer);
        fitTimer = setTimeout(function () {
            fitTimer = null;
            fitToVisible();
        }, 60);
    }

    var keyboardUp = false;     /* as of the last resize */
    var firstSeen = {};         /* when each width was first seen */

    /* remember the window's full height (no keyboard) for this width, and
       whether the keyboard is up. (Not judged for a width first seen in the
       last moment, as while the phone turns: its full height isn't known
       yet, so the keyboard is taken to be as it was.) */
    function noteHeight() {
        var w = window.innerWidth, h = windowHeight(), now = Date.now();
        if (!fullHeight[w] || h > fullHeight[w])
            fullHeight[w] = h;
        if (!firstSeen[w])
            firstSeen[w] = now;
        if (now - firstSeen[w] > ROTATE_TIME)
            keyboardUp = h < 0.85 * fullHeight[w];
    }

    /* before a gesture that needs no typing: if the typing box is focused
       but the keyboard is hidden (the window is its full height), let go of
       the typing box, so the phone doesn't bring the keyboard back */
    function keepKeyboardHidden() {
        var box = term.textarea;
        noteHeight();
        if (box && document.activeElement === box &&
                windowHeight() >= 0.85 * fullHeight[window.innerWidth]) {
            lettingGo = true;
            box.blur();
            lettingGo = false;
        }
    }

    /*
    ** Keep the keyboard working when the phone is turned. Home Assistant
    ** lays its page out again when the window's width crosses 870 px (its
    ** sidebar changes between a pop-over and a docked one), as a phone's
    ** does when turned sideways, and that moves the panel this page is in;
    ** the browser then takes the focus from the terminal's typing box. The
    ** keyboard stays up, but what is typed goes nowhere (the cursor shows
    ** as an outline). So when the typing box loses the focus close to a
    ** change in the window's width, and this script didn't let go of it,
    ** it is given the focus back. (A change in height alone, such as the
    ** keyboard coming or going, is left alone.)
    */
    function refocus() {
        focusLost = 0;
        /* (tried a few times: the focus may be taken more than once while
           the phone turns) */
        [50, 400, 1200].forEach(function (delay) {
            setTimeout(function () {
                if (!term || !term.textarea ||
                        (document.hasFocus() && document.activeElement === term.textarea))
                    return;
                /* the focus may have gone out of this page altogether (to
                   the Home Assistant page around it), with the typing box
                   still this page's active element: take the focus back
                   first */
                debug("refocus @" + delay + ": " + focusState());
                window.focus();
                term.focus();
                if (!document.hasFocus() && window.frameElement) {
                    /* through Home Assistant's page: give the focus to the
                       frame this page is in, and then to the typing box */
                    try {
                        window.frameElement.focus();
                        term.focus();
                    } catch (err) {
                        /* (not allowed: nothing more to try) */
                    }
                    debug("  via frame: " + focusState());
                } else {
                    debug("  now " + focusState());
                }
            }, delay);
        });
    }

    function onBlur() {
        debug("box blur" + (lettingGo ? " (ours)" : "") +
              (widthChanged ? ", " + (Date.now() - widthChanged) + " ms after width change" : ""));
        if (lettingGo)
            return;
        focusLost = Date.now();
        if (focusLost - widthChanged < ROTATE_TIME)
            refocus();
    }

    /*
    ** When the phone's own focus leaves the web page altogether (in the
    ** Home Assistant Companion app, turning the phone does this), no script
    ** can bring it back: only a touch can. The keyboard stays up for a few
    ** seconds, but what is typed goes nowhere. So if the page loses the
    ** focus while the keyboard is showing, and neither it nor Home
    ** Assistant's page around it has the focus, a bar asks for a tap; it
    ** goes as soon as the focus comes back.
    */
    var tapBar = null;

    function topHasFocus() {
        try {
            return window.parent !== window && window.parent.document.hasFocus();
        } catch (err) {
            return false;
        }
    }

    function showTapBar() {
        if (!tapBar) {
            tapBar = document.createElement("div");
            tapBar.textContent = "Tap here to type";
            tapBar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:99998;" +
                "padding:10px;text-align:center;font:bold 16px sans-serif;" +
                "background:#ffd54f;color:#000;";
            /* a tap on the bar is a tap on the terminal: bring up the keyboard */
            tapBar.addEventListener("click", function () {
                hideTapBar();
                if (term)
                    term.focus();
            });
        }
        if (!tapBar.parentNode && document.body)
            document.body.appendChild(tapBar);
        debug("tap bar shown");
    }

    function hideTapBar() {
        if (tapBar && tapBar.parentNode) {
            tapBar.parentNode.removeChild(tapBar);
            debug("tap bar hidden");
        }
    }

    function onPageBlur() {
        debug("blur check: keyboard " + (keyboardUp ? "up" : "down"));
        if (lettingGo || !keyboardUp || !term ||
                document.activeElement !== term.textarea ||
                document.visibilityState !== "visible")
            return;
        /* (a moment later: the focus may be on its way to somewhere else in
           the page, such as Home Assistant's own menu) */
        setTimeout(function () {
            if (!document.hasFocus() && !topHasFocus() &&
                    document.visibilityState === "visible")
                showTapBar();
        }, 300);
    }

    function noteWidth() {
        debug("resize " + window.innerWidth + "x" + window.innerHeight +
              (window.visualViewport ? " vv " + Math.round(window.visualViewport.height) : "") +
              ", " + focusState());
        if (window.innerWidth === lastWidth)
            return;
        lastWidth = window.innerWidth;
        widthChanged = Date.now();
        if (focusLost && widthChanged - focusLost < ROTATE_TIME)
            refocus();
    }

    /* the text on a row of the screen, 0 = top */
    function rowText(row) {
        var buf = term.buffer.active;
        var line = buf.getLine(buf.viewportY + row);
        return line ? line.translateToString(true) : "";
    }

    /* where a point on the page is, in rows from the top of the screen:
       2.5 is the middle of row 2 (rows count from 0) */
    function rowPos(y) {
        var screen = term.element.querySelector(".xterm-screen");
        var r = screen.getBoundingClientRect();
        return (y - r.top) / (r.height / term.rows);
    }

    /* the row of the screen at a point on the page, or -1 */
    function rowAt(y) {
        var row = Math.floor(rowPos(y));
        return (row >= 0 && row < term.rows) ? row : -1;
    }

    /* where a point on the page is, in columns from the left of the screen */
    function colPos(x) {
        var screen = term.element.querySelector(".xterm-screen");
        var r = screen.getBoundingClientRect();
        return (x - r.left) / (r.width / term.cols);
    }

    /* the main menu choice nearest a point: the key it sends, or null. EBaC
       puts a blank line between the choices, and the half of it nearer a
       choice goes with that choice, so a tap a little off still finds it.

       A choice of two keys, "F/f) Font: LARGER / smaller", is split across
       its row at the "/" between its words: left of it, the first key (F,
       larger), right of it, the second (f, smaller), each with its half
       rows above and below (the designer, November 19, 2026: a click or a
       tap on a word is its key, as if typed). */
    function nearestChoice(y, x) {
        var pos = rowPos(y), best = null, bestDist = 1, r, m, d, text, split;

        for (r = 0; r < term.rows; r++) {
            text = rowText(r);
            m = /^\s*([A-Z])(?:\/([a-z]))?\)/.exec(text);
            if (!m)
                continue;
            d = Math.abs(pos - (r + 0.5));
            if (d < bestDist) {
                bestDist = d;
                if (m[2]) {
                    split = text.lastIndexOf("/");
                    best = (x === undefined || colPos(x) < split + 0.5) ? m[1] : m[2];
                } else
                    best = m[1].toLowerCase();
            }
        }
        return best;
    }

    /* the numbered translation ("3) ...") nearest a point, on the screen
       for changing translation: its number, or null. As on the main menu,
       EBaC puts a blank line between them when they fit so, and the half of
       it nearer a translation goes with that one; one to a line, the
       nearest is the one tapped. */
    function nearestTranslation(y) {
        var pos = rowPos(y), best = null, bestDist = 1, r, m, d;

        for (r = 0; r < term.rows; r++) {
            m = /^\s*([0-9]+)\)/.exec(rowText(r));
            if (!m)
                continue;
            d = Math.abs(pos - (r + 0.5));
            if (d < bestDist) {
                best = m[1];
                bestDist = d;
            }
        }
        return best;
    }

    /* what a tap does: { key, keyboard } or null for nothing */
    function tapAction(y, x) {
        var m, r, text, key, row = rowAt(y);

        if (row < 0)
            return null;
        switch (mode) {
        case "menu":
            key = nearestChoice(y, x);
            if (!key)
                return null;
            /* View and Search ask for typing next, and so do GitHub and
               Project Gutenberg (under Add): let the keyboard come up. Add
               itself is another menu, to tap. */
            return { key: key, keyboard: key === "v" || key === "s" || key === "g" || key === "p" };
        case "trans":
            key = nearestTranslation(y);
            return key ? { key: key, keyboard: false } : null;
        case "transenter":
            key = nearestTranslation(y);
            return key ? { key: key + "\r", keyboard: false } : null;
        case "list":
            /* a result's label is on its first line; its other lines start
               with spaces. Anything else (the header, "--More--", a blank
               line) isn't a result. */
            for (r = row; r >= 0; r--) {
                text = rowText(r);
                m = /^([1-9a-z])\)/.exec(text);
                if (m)
                    return { key: m[1], keyboard: false };
                if (!/^\s+\S/.test(text))
                    return null;
            }
            return null;
        case "anykey":
            return { key: " ", keyboard: false };
        case "input":
        case "search":
            /* typing a line: while the keyboard is up, a tap is Enter; while
               it's hidden, a tap brings it up (null: an ordinary tap), as
               it always has, so it can always be got back */
            return keyboardUp ? { key: "\r", keyboard: true } : null;
        }
        return null;
    }

    /* the key for a swipe, or null for nothing */
    function swipeKey(dx, dy) {
        var box = term.element.getBoundingClientRect();
        var height = box.height;
        var forward = dy < 0;   /* finger moved up: on to what comes next */
        var longSide = Math.abs(dx) >= LONG_SWIPE * box.width;

        if (mode === "anykey")
            return " ";
        if (mode === "addlist") {
            /* the importer's lists (A, then T or S): the same on both */
            if (Math.abs(dx) > Math.abs(dy))
                return "\r";                    /* Enter: the number typed */
            /* (CTRL-U first: the terminal erases a number half typed, so
               that "1" and a swipe up isn't "1n") */
            return forward ? "\x15n\r" : "\x15p\r";
        }
        if (Math.abs(dx) > Math.abs(dy)) {      /* left or right */
            /* back (on the main menu, which has none, x isn't a choice:
               EBaC beeps, as for any key it can't do there) */
            if (mode === "passage" || mode === "list" || mode === "trans" ||
                    mode === "transenter" || mode === "menu")
                return "x";
            if (mode === "search") {            /* move the cursor */
                if (dx < 0)
                    /* (CTRL-A, CTRL-E: the left and right ends as the line
                       is shown, which on a Hebrew line are its end and its
                       start; the keyboard's Home and End keep their own
                       meaning, its start and end) */
                    return longSide ? "\x01" : "\x02";  /* left end, Left */
                return longSide ? "\x05" : "\x06";      /* right end, Right */
            }
            if (mode === "input" && dx < 0)     /* erase */
                /* CTRL-U, or Backspace as the keyboard's own sends it
                   (DEL): EBaC takes either, but a line read by the shell
                   (the importers' questions, such as P's address) only
                   DEL, and shows ^H for CTRL-H */
                return longSide ? "\x15" : "\x7f";
            if (mode === "input")               /* right: Enter */
                return "\r";
            return null;
        }
        if (mode === "list" || mode === "transenter")
            return forward ? " " : "p";
        /* the menus and the short list of translations (one page): the
           arrows, as the mouse's wheel sends, which they don't use, so EBaC
           beeps, rather than nothing at all (the designer, November 28,
           2026; not n and p: on the Add menu, P is Project Gutenberg) */
        if (mode === "menu" || mode === "trans")
            return forward ? "\x0e" : "\x10";
        if (mode === "search")      /* the history: Down and Up arrows */
            return forward ? "\x0e" : "\x10";
        if (mode === "passage") {
            if (Math.abs(dy) >= LONG_SCROLL * height)
                return forward ? " " : "p";     /* a screen */
            return forward ? "." : ",";         /* a verse */
        }
        return null;
    }

    function gestureScreen() {
        return mode === "menu" || mode === "trans" || mode === "transenter" ||
               mode === "list" ||
               mode === "passage" || mode === "anykey" || mode === "search" ||
               mode === "input" || mode === "addlist";
    }

    /* (where this script runs, the page has the terminal, so its font is
       the page's to change; EBaC offers F and f only here, as it is told
       of this script by EBAC_GESTURES) */
    function fontControl() {
        return !!(term && term.options);
    }

    /* the font made SIZE pixels (within FONT_MIN and FONT_MAX), kept,
       and the terminal fitted to the window again: the same window holds
       more rows and columns of a smaller font, fewer of a larger one, and
       EBaC is told, as of a resize, and draws its screen again */
    function setFont(size, why) {
        if (!term || !term.options)
            return;
        size = Math.max(FONT_MIN, Math.min(FONT_MAX, Math.round(size)));
        if (size !== term.options.fontSize) {
            debug("font " + size + " (" + why + ")");
            term.options.fontSize = size;
        }
        try { localStorage.setItem(FONT_KEY, String(size)); } catch (e) { /* none kept */ }
        window.dispatchEvent(new Event("resize"));      /* the page fits */
    }

    function savedFont() {
        var n;
        try { n = parseInt(localStorage.getItem(FONT_KEY), 10); } catch (e) { n = NaN; }
        return isNaN(n) ? null : n;
    }

    /*
    ** A pinch: how many steps (pixels) the font grows (apart) or shrinks
    ** (together), or 0 for none, by how far the fingers moved apart or
    ** together, but gently: a moderate pinch is a step, a large one only a
    ** few more, at most 4; a big change takes several pinches (the
    ** designer). By the ratio of the fingers' distance, end to start: under
    ** 1.16 (or over 1/1.16), none; then a step more for each 1.42 times.
    */
    function pinchSteps(from, to) {
        var r, l, n;
        if (!(from > 0 && to > 0))
            return 0;
        r = to / from;
        l = Math.abs(Math.log(r));
        if (l < 0.15)
            return 0;
        n = Math.min(4, 1 + Math.floor((l - 0.15) / 0.35));
        return r > 1 ? n : -n;
    }

    /* the distance between the first two fingers */
    function spread(touches) {
        return Math.hypot(touches[0].clientX - touches[1].clientX,
                          touches[0].clientY - touches[1].clientY);
    }

    /* the point midway between the first two fingers */
    function midpoint(touches) {
        return { x: (touches[0].clientX + touches[1].clientX) / 2,
                 y: (touches[0].clientY + touches[1].clientY) / 2 };
    }

    /*
    ** Two fingers rarely touch, or lift, at the same instant. So a touch
    ** becomes a two-finger one as soon as a second finger joins it, stays
    ** one until every finger has lifted, and is then judged by how far the
    ** midpoint of the two fingers moved. Three or more fingers: nothing.
    */
    function onTouchStart(e) {
        if (e.touches.length === 1 && !two) {
            start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        } else if (e.touches.length === 2 && (start || !two)) {
            start = null;               /* not a one-finger gesture now */
            two = { from: midpoint(e.touches), to: midpoint(e.touches),
                    spread0: spread(e.touches), spread1: spread(e.touches) };
        } else {
            start = null;               /* three fingers, or a lost touch */
            two = { from: null, to: null };     /* ignore until all lift */
        }
        if (gestureScreen())
            e.stopPropagation();        /* not for the terminal's scrolling */
    }

    function onTouchMove(e) {
        if (two && two.from && e.touches.length === 2) {
            two.to = midpoint(e.touches);
            two.spread1 = spread(e.touches);
        }
        /* (two fingers, on any screen: a pinch is the font's, not the
           browser's zoom of the page) */
        if (two && fontControl() && e.cancelable) {
            e.stopPropagation();
            e.preventDefault();
            return;
        }
        if (!(start || two) || !gestureScreen())
            return;
        /* keep the page from scrolling or refreshing under a swipe, and the
           terminal from scrolling its view */
        e.stopPropagation();
        if (e.cancelable)
            e.preventDefault();
    }

    /* the key for a two-finger swipe, or null */
    function twoFingerKey(dx, dy) {
        if (mode !== "passage" || Math.abs(dy) <= Math.abs(dx) ||
                Math.abs(dy) < TAP_MAX)
            return null;
        return dy < 0 ? "f" : "b";      /* up: the next book; down: back */
    }

    function onTouchEnd(e) {
        var t, dx, dy, action, key;

        if (two) {
            if (e.touches.length > 0)
                return;                 /* wait for the last finger */
            var steps = two.from && fontControl() ? pinchSteps(two.spread0, two.spread1) : 0;
            key = two.from && !steps ? twoFingerKey(two.to.x - two.from.x,
                                                    two.to.y - two.from.y) : null;
            two = null;
            if (steps)
                setFont(term.options.fontSize + steps, "a pinch, " + (steps > 0 ? "+" : "") + steps);
            lastTouchEnd = Date.now();
            if (key !== null) {
                keepKeyboardHidden();
                send(key);
            }
            if (e.cancelable)
                e.preventDefault();     /* not a tap, not for the keyboard */
            return;
        }
        if (!start || e.changedTouches.length !== 1)
            return;
        t = e.changedTouches[0];
        dx = t.clientX - start.x;
        dy = t.clientY - start.y;
        start = null;
        lastTouchEnd = Date.now();

        if (Math.abs(dx) < TAP_MAX && Math.abs(dy) < TAP_MAX) {
            action = tapAction(t.clientY, t.clientX);
            if (!action)
                return;                 /* an ordinary tap: keyboard */
            if (!action.keyboard)
                keepKeyboardHidden();
            send(action.key);
            if (!action.keyboard && e.cancelable) {
                e.preventDefault();     /* no keyboard for this tap */
                e.stopPropagation();
            }
            return;
        }
        key = swipeKey(dx, dy);
        if (key !== null) {
            keepKeyboardHidden();
            send(key);
            if (e.cancelable)
                e.preventDefault();
        }
    }

    /*
    ** The mouse wheel: up and down arrows, so EBaC goes back or on a verse
    ** for each. The terminal (xterm.js) does this itself only when it keeps
    ** no scrolled-off lines; it keeps one (see noScrollback), and would
    ** scroll that, showing nothing new, so the wheel is turned into arrows
    ** here, as it did (November 5, 2026). Only on a screen EBaC names;
    ** elsewhere (the translation importers) the terminal does as it does.
    **
    ** A verse a notch, not a line (the designer, November 18, 2026: a
    ** notch, as many arrows as the lines it moved, went on four verses or
    ** more, too far to keep one's place). And a notch's events coming
    ** close together (a wheel that sends a burst of them) are one: after
    ** an arrow, none for a moment: WHEEL_GAP milliseconds. A wheel turned
    ** farther, or longer, still goes on, a verse a notch. (150 ms at first;
    ** the designer, November 24, 2026: 50, a third, as a wheel turned fast
    ** on purpose lost all but its first notches: a notch's own burst of
    ** events comes closer together than that; then 25, half again, for
    ** faster still. A burst over 12 ms is still one: web/test.mjs.)
    **
    ** On the search results, an arrow is a screen (EBaC's n and p), so the
    ** moment is longer, WHEEL_PAGE_GAP: two or three notches, turned a
    ** little, are a screen, not two or three, which would skip results
    ** never seen; a longer turn goes on, a screen at a time.
    */
    var WHEEL_GAP = 25;
    var WHEEL_PAGE_GAP = 500;
    var wheelSteps = 0;         /* part of a notch, carried to the next turn */
    var wheelLast = 0;          /* when the last arrow went */
    var wheelFont = 0;          /* part of a notch, toward a font step */

    /* whether the screen shows EBaC's main menu with its Font line (F/f):
       where the wheel is the font's */
    function fontMenu() {
        var r;
        if (mode !== "menu" || !fontControl())
            return false;
        for (r = 0; r < term.rows; r++)
            if (/^\s*F\/f\) Font/.test(rowText(r)))
                return true;
        return false;
    }

    /*
    ** On the main menu, the wheel is the font, for a mouse, as a pinch is
    ** for a touch screen (the designer, November 17, 2026): up, larger;
    ** down, smaller; but by the smallest step (a pixel) a notch, and never
    ** more than a step at a time, so a big change takes a long turn of the
    ** wheel, or several. A notch: 100 pixels of a wheel that counts pixels
    ** (Chrome's), 3 lines of one that counts lines (Firefox's); a touchpad's
    ** small movements add up to one.
    */
    function notchesOf(e) {
        if (e.deltaMode === 1)                  /* (lines) */
            return e.deltaY / 3;
        if (e.deltaMode === 2)                  /* (pages) */
            return e.deltaY;
        return e.deltaY / 100;                  /* (pixels) */
    }

    function wheelFontStep(e) {
        var notches = notchesOf(e);
        if ((notches < 0) !== (wheelFont < 0))
            wheelFont = 0;              /* turned the other way: anew */
        wheelFont += notches;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (Math.abs(wheelFont) < 1)
            return;
        setFont(term.options.fontSize + (wheelFont < 0 ? 1 : -1),
                "the wheel, " + (wheelFont < 0 ? "up" : "down"));
        wheelFont = 0;                  /* (the rest of a fast turn: dropped) */
    }

    function onWheel(e) {
        var n, now, up;

        if (!namedScreen() || e.deltaY === 0 || e.shiftKey)
            return;
        if (fontMenu()) {
            wheelFontStep(e);
            return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        n = notchesOf(e);
        if ((n < 0) !== (wheelSteps < 0))
            wheelSteps = 0;                     /* turned the other way: anew */
        wheelSteps += n;
        if (Math.abs(wheelSteps) < 1)
            return;
        now = Date.now();
        up = wheelSteps < 0;
        wheelSteps = 0;                         /* (the rest of a notch: dropped) */
        if (now - wheelLast < (mode === "list" ? WHEEL_PAGE_GAP : WHEEL_GAP))
            return;                             /* the same notch's burst */
        wheelLast = now;
        send("\x1b" + ((term.modes && term.modes.applicationCursorKeysMode) ? "O" : "[") +
             (up ? "A" : "B"));
    }

    /*
    ** A click with the mouse does what a tap does: a menu line, a
    ** translation, a result, and on "Press any key", goes on (November 5,
    ** 2026: before, a click there did nothing, and the screen could only
    ** be left by a key). But not a click that ends selecting text, to copy
    ** it (the mouse dragged across it): that leaves the screen as it is.
    */
    /*
    ** A click is taken from the button going down and coming up, not from
    ** the browser's click (the designer, November 18, 2026: on a computer,
    ** clicks on the main menu's words did nothing, and above or below them,
    ** now and then). A hand on a mouse moves it a little while it clicks;
    ** the terminal, drawing its rows as the page's own elements, draws a
    ** row again as the mouse moves over it, and the browser, its element
    ** under the button gone, sends no click. So: the button down on the
    ** terminal and up again near where it went down (MOUSE_NEAR pixels),
    ** with no text selected, is a click; the browser's click after it, if
    ** it comes, is left alone.
    */
    var MOUSE_NEAR = 8;
    var mouseDown = null;   /* where the button went down, on the terminal */
    var mouseClicked = 0;   /* when a click was last taken from the button */

    function clickAt(y, x) {
        var action;

        if (Date.now() - lastTouchEnd < 1000)
            return;                     /* the click a tap already handled */
        if (term && term.hasSelection && term.hasSelection())
            return;                     /* text selected, to copy */
        action = tapAction(y, x);
        if (action)
            send(action.key);
    }

    function onMouseDown(e) {
        mouseDown = (e.button === 0) ? { x: e.clientX, y: e.clientY } : null;
    }

    function onMouseUp(e) {
        var down = mouseDown;

        mouseDown = null;
        if (!down || e.button !== 0 ||
                Math.abs(e.clientX - down.x) > MOUSE_NEAR ||
                Math.abs(e.clientY - down.y) > MOUSE_NEAR)
            return;
        mouseClicked = Date.now();
        clickAt(down.y, down.x);
    }

    /*
    ** With a mouse, where a click does something, the pointer is a hand,
    ** as over a link (the designer, November 24, 2026: over the terminal
    ** it was always the I of text, and nothing showed what could be
    ** clicked). The same test as a click's (tapAction), looked at again
    ** as the mouse moves and as the screen changes under it; not while a
    ** line is typed, where a click is Enter only when the phone's keyboard
    ** is up, and the I is right.
    */
    var hoverAt = null, hoverFrame = 0, hoverEl = null;

    function hoverShow() {
        var action = null;

        hoverFrame = 0;
        if (!hoverEl)
            return;
        if (hoverAt && mode !== "input" && mode !== "search")
            action = tapAction(hoverAt.y, hoverAt.x);
        hoverEl.classList.toggle("ebac-clickable", !!action);
    }

    function hoverLater() {
        if (!hoverFrame)
            hoverFrame = window.requestAnimationFrame(hoverShow);
    }

    function onMouseMove(e) {
        hoverAt = { x: e.clientX, y: e.clientY };
        hoverLater();
    }

    function onMouseLeave() {
        hoverAt = null;
        hoverLater();
    }

    function onClick(e) {
        if (Date.now() - mouseClicked < 1000)
            return;                     /* taken already, from the button */
        clickAt(e.clientY, e.clientX);
    }

    /*
    ** Keyboards that hold back what is typed. Some phone keyboards (the
    ** Amazon keyboard on a Fire, for one) treat letters as a word being
    ** composed, and hand the word over only when space or Enter ends it.
    ** The terminal waits for the word, so a single key at the main menu
    ** went nowhere until space was pressed, and then turned up later, at
    ** the start of the next search; and a book's name wasn't completed as
    ** it was typed. EBaC itself acts on every key as it comes, even on its
    ** typing screens (completing a book's name, editing the search line),
    ** so on every screen EBaC names, this script takes the letters itself
    ** as the keyboard composes them, and sends each one at once. A word is
    ** followed to its end, even if the screen changes on the way, so
    ** nothing is sent twice or lost. (Before EBaC has named a screen, the
    ** terminal is left to itself.)
    **
    ** The terminal's typing box holds what the keyboard has typed, and the
    ** letters sent are the change in it: new letters, and a Backspace (DEL)
    ** for each one taken away (the keyboard correcting a word, say).
    */
    var composing = false;  /* a word being composed is this script's */
    var boxSeen = "";       /* the typing box's text, as last sent */
    var realKeyDown = false;    /* a key of its own (not 229) is down: the
                                   terminal sends what it types (a space,
                                   say, then also typed into the box) */

    /* a screen EBaC has named: its letters are sent at once */
    function namedScreen() {
        return mode !== "";
    }

    function takesTyping() {
        return composing || namedScreen();
    }

    /* send the change in the typing box since it was last looked at */
    function sendBoxChange() {
        var now = term.textarea.value, same = 0, out = "", i;

        while (same < boxSeen.length && same < now.length &&
                boxSeen.charAt(same) === now.charAt(same))
            same++;
        for (i = same; i < boxSeen.length; i++)
            out += "\x7f";
        out += now.substring(same);
        boxSeen = now;
        if (out) {
            debug("sent " + JSON.stringify(out));
            send(out);
        }
    }

    function emptyBox() {
        term.textarea.value = "";
        boxSeen = "";
    }

    function onKeyDown(e) {
        if (term && e.target === term.textarea && e.keyCode !== 229)
            realKeyDown = true;
        if (!term || e.target !== term.textarea || !takesTyping())
            return;
        if (e.keyCode === 229) {        /* a phone keyboard's "some key" */
            debug("key 229" + (composing ? " (composing)" : ""));
            if (!composing)
                boxSeen = term.textarea.value;
            e.stopImmediatePropagation();   /* (the change is sent below) */
        } else if (composing) {
            /* a key of its own (Enter, say): the terminal sends it, and may
               empty the box; carry on from what the box then holds */
            setTimeout(function () { boxSeen = term.textarea.value; }, 0);
        }
    }

    function onCompositionStart(e) {
        if (!term || e.target !== term.textarea || !namedScreen())
            return;
        composing = true;
        boxSeen = term.textarea.value;
        debug("compose start");
        e.stopImmediatePropagation();
    }

    function onCompositionUpdate(e) {
        if (!composing || e.target !== term.textarea)
            return;
        debug("compose " + JSON.stringify(e.data));
        e.stopImmediatePropagation();
    }

    function onCompositionEnd(e) {
        if (!composing || e.target !== term.textarea)
            return;
        debug("compose end " + JSON.stringify(e.data));
        e.stopImmediatePropagation();
        setTimeout(function () {        /* (the box holds the final word now) */
            sendBoxChange();
            composing = false;
            emptyBox();
        }, 0);
    }

    function onKeyUp(e) {
        if (e.keyCode !== 229)
            realKeyDown = false;
    }

    /*
    ** Erasing what the keyboard thinks is still there. After a paste (or a
    ** word sent), this script empties the typing box, but a phone keyboard
    ** (Gboard, say) may still hold the text it thinks the box has, and
    ** turn Backspace into "delete the letter before the cursor" with no key
    ** of its own. With the box empty, nothing changes, and nothing reached
    ** EBaC: after a few, Backspace seemed to stop working. So when the
    ** keyboard asks to delete backwards and there is nothing before the
    ** cursor in the box, this script sends the erase key (DEL) itself, one
    ** for each request. (With text in the box, the change is sent as
    ** before, by onInput.)
    */
    function onBeforeInput(e) {
        var box = term && term.textarea;

        if (!box || e.target !== box || !takesTyping() || realKeyDown)
            return;
        if (e.inputType !== "deleteContentBackward" &&
                e.inputType !== "deleteWordBackward")
            return;
        if (composing || box.selectionStart !== 0 || box.selectionEnd !== 0)
            return;
        debug("beforeinput " + e.inputType + ", box empty: sent DEL");
        send("\x7f");
        e.stopImmediatePropagation();
        if (e.cancelable)
            e.preventDefault();
    }

    /*
    ** A paste is the terminal's own: it sends the text from the paste event
    ** but lets the browser put it in the typing box too. Sent again from
    ** the box, a paste on a phone (with no key down, unlike Ctrl+V) reached
    ** EBaC twice: "jesusjesus". So a paste in the box is only cleared away.
    */
    function onInput(e) {
        if (!term || e.target !== term.textarea || !takesTyping() ||
                (realKeyDown && !composing))
            return;
        debug("input " + e.inputType + " " + JSON.stringify(e.data));
        e.stopImmediatePropagation();
        if (e.inputType === "insertFromPaste") {
            if (!composing)
                emptyBox();
            else
                boxSeen = term.textarea.value;
            return;
        }
        sendBoxChange();
        if (!composing)
            emptyBox();
    }

    /*
    ** Copying right-to-left text in reading order. EBaC turns Hebrew (and
    ** any right-to-left script) about to show it, as the terminal shows
    ** every row left to right (u8_display_order() in EBaC's utf8.c), so a
    ** selection, copied as it is shown, had its letters backwards: pasted
    ** into a search, it found nothing. So when a selection has right-to-
    ** left text in it, it is put on the clipboard turned back, by the same
    ** rule, which undoes itself: each run of right-to-left letters (with
    ** the spaces and marks between them) turned about, numbers in it kept
    ** as they are, and each letter's marks (vowel points) staying with it.
    ** The spaces that align a row on the right are taken off, and the rows
    ** joined by a space, so a phrase wrapped on the screen pastes as one
    ** line (as the search line needs). Other selections are left alone.
    */
    function isRtl(ch) {
        var c = ch.codePointAt(0);
        return (c >= 0x0590 && c <= 0x08FF) || (c >= 0xFB1D && c <= 0xFDFF) ||
               (c >= 0xFE70 && c <= 0xFEFF) || (c >= 0x10800 && c <= 0x10FFF) ||
               (c >= 0x1E800 && c <= 0x1EFFF);
    }

    function readingOrder(row) {
        var cl = row.match(/\P{M}\p{M}*|\p{M}+/gu) || [], a, b, m, last, i, j, t;
        var digit = function (x) { return /^[0-9]/.test(x); };
        for (a = 0; a < cl.length; a++) {
            if (!isRtl(cl[a]))
                continue;
            last = a;
            for (m = a + 1; m < cl.length; m++) {
                if (isRtl(cl[m]))
                    last = m;
                else if (/^\p{L}/u.test(cl[m]))
                    break;              /* left to right again */
            }
            for (b = a, m = last; b < m; b++, m--) {
                t = cl[b]; cl[b] = cl[m]; cl[m] = t;
            }
            for (b = a; b <= last; b++) {       /* numbers as they were */
                if (!digit(cl[b]))
                    continue;
                for (m = b; m < last && digit(cl[m + 1]); m++)
                    ;
                for (i = b, j = m; i < j; i++, j--) {
                    t = cl[i]; cl[i] = cl[j]; cl[j] = t;
                }
                b = m;
            }
            a = last;
        }
        return cl.join("");
    }

    function onCopy(e) {
        var text, rows;

        if (!term || !term.hasSelection || !term.hasSelection() || !e.clipboardData)
            return;
        text = term.getSelection();
        if (!Array.from(text).some(isRtl))
            return;
        rows = text.split(/\r?\n/).map(function (row) {
            return readingOrder(row.trim());
        }).filter(function (row) { return row !== ""; });
        e.clipboardData.setData("text/plain", rows.join(" "));
        e.preventDefault();
        e.stopImmediatePropagation();
        debug("copied in reading order: " + JSON.stringify(rows.join(" ")));
    }

    /*
    ** The bell (Ctrl-G), which EBaC sends where there is nowhere to go, or
    ** no room for another key: a terminal of the 1990s beeped, but xterm.js
    ** makes no sound, nor shows anything (the designer, November 20, 2026:
    ** nothing heard, on the web page or in Home Assistant). So, here: a
    ** short beep, as a terminal's (Web Audio, at the device's volume); the
    ** screen in reverse for a moment, white for black and back, for anyone
    ** with the sound off; and on a phone that can, a short buzz. Bells
    ** close together are one (BELL_GAP milliseconds).
    **
    ** A browser lets a page make a sound only after a key or a tap on it,
    ** so the sound is readied at the first (unlockAudio); a bell before
    ** that is the flash and the buzz alone.
    **
    ** Each can be turned off (someone asleep nearby; a flash, for someone
    ** it could harm), by the page that has these gestures: it gives
    ** window.EBAC_BELL, as { sound: false, flash: false, vibrate: false }
    ** for all three off; anything not false is on (the Home Assistant
    ** app's options and the standalone image's settings: ebac-web).
    */
    function bellOn(what) {
        var b = window.EBAC_BELL;
        return !(b && b[what] === false);
    }

    var BELL_GAP = 250, BELL_FLASH = 150;
    var bellLast = 0, bellAudio = null;
    window.ebacBells = 0;       /* (for testing: how many, and the sound's) */
    window.ebacBellSounds = 0;

    function unlockAudio() {
        var Ctx = window.AudioContext || window.webkitAudioContext;

        if (!bellAudio && Ctx) {
            try {
                bellAudio = new Ctx();
            } catch (err) {
                bellAudio = null;
            }
        }
        if (bellAudio && bellAudio.state === "suspended")
            bellAudio.resume();
    }

    function beep() {
        var osc, gain, now;

        if (!bellAudio || bellAudio.state !== "running")
            return;
        now = bellAudio.currentTime;
        osc = bellAudio.createOscillator();
        gain = bellAudio.createGain();
        osc.type = "square";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.08, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(gain);
        gain.connect(bellAudio.destination);
        osc.start(now);
        osc.stop(now + 0.13);
        window.ebacBellSounds++;
    }

    function flash() {
        var el = term && term.element;

        if (!el)
            return;
        el.style.filter = "invert(1)";
        setTimeout(function () { el.style.filter = ""; }, BELL_FLASH);
    }

    function bell() {
        var now = Date.now();

        if (now - bellLast < BELL_GAP)
            return;
        bellLast = now;
        window.ebacBells++;
        debug("bell");
        if (bellOn("sound"))
            beep();
        if (bellOn("flash"))
            flash();
        if (bellOn("vibrate") && navigator.vibrate)
            try {
                navigator.vibrate(60);
            } catch (err) {
                /* (not allowed here: the flash and the sound will do) */
            }
    }

    /* listen for EBaC's "which screen" messages: as soon as the terminal
       exists, before any output arrives */
    function listen(t) {
        term = t;
        mode = "";
        composing = false;
        noScrollback(t);
        if (t.onBell)
            t.onBell(bell);
        t.parser.registerOscHandler(MODE_OSC, function (name) {
            /* (F and f on the main menu: the font a step larger, or
               smaller; not a screen) */
            if (name === "font+" || name === "font-") {
                setFont(t.options.fontSize + (name === "font+" ? 1 : -1), "EBaC's " + name);
                return true;
            }
            if (name !== mode)
                debug("screen " + name);
            mode = name;
            return true;
        });
        /*
        ** Fit again once the first output has been drawn, and when the
        ** page's fonts are ready. ttyd fits the terminal once, as it opens,
        ** with xterm.js's plain renderer; then its settings come from the
        ** server, and with them the WebGL renderer, whose character cells
        ** measure differently; but ttyd fits again only for a font
        ** setting, or a resize. So the terminal kept the columns of the
        ** first fit, fewer than the window holds, and EBaC was told so: a
        ** fresh EBaC drew every line short of the right edge, until the
        ** window was resized (November 11, 2026, the designer, in Chromium
        ** with the Docker image). The settings come before any output, so
        ** at the first output they are in place. ttyd's fit tells ttyd,
        ** and so EBaC, of a change, and nothing if there is none.
        */
        function refit(why) {
            debug("fit again: " + why);
            window.dispatchEvent(new Event("resize"));  /* ttyd fits */
        }
        /* (after the first output is drawn: the WebGL renderer measures its
           cells as it draws, so a fit straight after the output, before
           the drawing, still used the plain renderer's measure (tested in
           headless Chrome); and once more a second later, in case) */
        if (t.onWriteParsed && t.onRender) {
            var firstOutput = t.onWriteParsed(function () {
                firstOutput.dispose();
                /* (the size chosen before, in this browser: once the
                   page's own settings are in, so it isn't undone) */
                if (savedFont() !== null && savedFont() !== t.options.fontSize)
                    setFont(savedFont(), "as chosen before");
                var firstDrawn = t.onRender(function () {
                    firstDrawn.dispose();
                    setTimeout(function () { refit("the first output drawn"); }, 0);
                });
                setTimeout(function () { refit("a second after the first output"); }, 1000);
            });
        }
        if (document.fonts && document.fonts.ready)
            document.fonts.ready.then(function () { refit("fonts ready"); });
        /* (in the troubleshooting box: the terminal's size, as EBaC and
           the importers are told it, each time it changes) */
        if (window.EBAC_DEBUG && t.onResize)
            t.onResize(function (size) {
                debug("terminal " + size.rows + " rows x " + size.cols +
                      (window.visualViewport ? ", vv " + Math.round(window.visualViewport.height) : ""));
            });
    }

    /*
    ** Keep almost no scrolled-off lines, so there is nothing to scroll back
    ** to: one, not none. With none, the terminal (xterm.js) can break while
    ** the window is resized quickly ("Cannot read properties of undefined
    ** (reading 'loadCell')", and in lineFeed, "isWrapped"): its screen and
    ** its lines no longer agree, it stops drawing what comes, and so stops
    ** telling ttyd it is ready for more; ttyd waits, EBaC waits on ttyd,
    ** and the page no longer answers keys until it is reloaded (found
    ** dragging a browser window's size about, at up to 271 columns). With
    ** one line kept, 160 bursts of resizing at random sizes up to 280
    ** columns gave no errors, where with none the first few froze it.
    ** (November 5, 2026.)
    */
    var SCROLLBACK = 1;
    function noScrollback(t) {
        try {
            if (t.options)
                t.options.scrollback = SCROLLBACK;
            else
                t.setOption("scrollback", SCROLLBACK);   /* older terminals */
        } catch (err) {
            /* leave it */
        }
    }

    /* handle touches on the terminal: once it is on the page */
    function attach(t) {
        var el = t.element;

        touchTerm = t;
        el.style.touchAction = "none";  /* the page mustn't pan or zoom here */
        el.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
        el.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
        el.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
        el.addEventListener("touchcancel", function () {
            start = null;
            two = null;
        }, true);
        el.addEventListener("mousedown", onMouseDown, true);
        window.addEventListener("mouseup", onMouseUp, true);
        /* (the hand where a click does something: see hoverShow) */
        hoverEl = el;
        el.addEventListener("mousemove", onMouseMove, true);
        el.addEventListener("mouseleave", onMouseLeave, true);
        if (t.onRender)
            t.onRender(function () {
                if (hoverAt)
                    hoverLater();
            });
        (function () {
            var css = document.createElement("style");
            css.textContent = ".ebac-clickable, .ebac-clickable * { cursor: pointer !important; }";
            document.head.appendChild(css);
        }());
        el.addEventListener("click", onClick, true);
        el.addEventListener("wheel", onWheel, { capture: true, passive: false });
        /* (on the terminal, capturing: before the typing box's own
           handlers, which these keep from seeing what they take) */
        el.addEventListener("keydown", onKeyDown, true);
        el.addEventListener("keyup", onKeyUp, true);
        el.addEventListener("compositionstart", onCompositionStart, true);
        el.addEventListener("compositionupdate", onCompositionUpdate, true);
        el.addEventListener("compositionend", onCompositionEnd, true);
        el.addEventListener("beforeinput", onBeforeInput, true);
        el.addEventListener("input", onInput, true);
        if (t.textarea) {
            t.textarea.addEventListener("blur", onBlur);
            t.textarea.addEventListener("focus", function () {
                focusLost = 0;
                debug("box focus");
            });
        }
    }

    function check() {
        var t = window.term;

        if (t && t.parser && t !== term)
            listen(t);
        /* ttyd applies its settings when it connects: keep scrollback off */
        if (t && t === term && t.options && t.options.scrollback !== SCROLLBACK)
            noScrollback(t);
        if (t && t.element && t === term && t !== touchTerm)
            attach(t);
    }

    /*
    ** ttyd makes its terminal after the page loads, and again if it has to
    ** reconnect. Catch the moment it does (it sets window.term), so the
    ** handlers are in place before EBaC's first screen arrives and says
    ** which screen it is. As a fallback, also look for it regularly.
    */
    (function () {
        var current = window.term;

        try {
            Object.defineProperty(window, "term", {
                configurable: true,
                get: function () { return current; },
                set: function (t) { current = t; setTimeout(check, 0); check(); }
            });
        } catch (err) {
            /* not possible here: the regular check below still works */
        }
    }());
    setInterval(check, 50);
    firstSeen[window.innerWidth] = 1;   /* (the starting width: not turning) */
    noteHeight();
    window.addEventListener("copy", onCopy, true);
    window.addEventListener("keydown", unlockAudio, true);
    window.addEventListener("pointerdown", unlockAudio, true);
    window.addEventListener("touchend", unlockAudio, true);
    window.addEventListener("resize", noteHeight);
    window.addEventListener("resize", noteWidth);
    window.addEventListener("blur", onPageBlur);
    window.addEventListener("focus", hideTapBar);
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible")
            hideTapBar();
    });
    if (window.EBAC_DEBUG) {
        debug("page loaded, " + window.innerWidth + "x" + window.innerHeight);
        window.addEventListener("blur", function () { debug("page blur, " + focusState()); });
        window.addEventListener("focus", function () { debug("page focus, " + focusState()); });
        document.addEventListener("visibilitychange", function () {
            debug("visibility " + document.visibilityState);
        });
        window.addEventListener("orientationchange", function () { debug("orientationchange"); });
        window.addEventListener("pagehide", function () { debug("pagehide"); });
        window.addEventListener("pageshow", function () { debug("pageshow"); });
        document.addEventListener("focusin", function (e) {
            if (!term || e.target !== term.textarea)
                debug("focusin " + e.target.tagName.toLowerCase());
        });
    }
    if (window.visualViewport)
        window.visualViewport.addEventListener("resize", noteHeight);
    (function () {
        var outer = outerWindow(), vv = outer.visualViewport;
        if (vv) {
            vv.addEventListener("resize", fitSoon);
            vv.addEventListener("resize", noteHeight);
            vv.addEventListener("scroll", fitSoon);
        }
        if (outer !== window)
            outer.addEventListener("resize", fitSoon);
    }());

    /* for testing: which screen the page thinks EBaC is showing */
    window.ebacGestureMode = function () { return mode; };
    /* for testing: the key a tap at this point on the page would send */
    window.ebacTapKey = function (y, x) {
        var action = tapAction(y, x);
        return action ? action.key : null;
    };
}());
