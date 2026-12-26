// test.mjs SITE -- EBaC in a web browser, in headless Chrome: serves the
// built site (web/build/site), opens it at a desktop's size and a phone's,
// and checks that the main menu comes, a verse can be read (V, John 3:16),
// a search finds (S, jesus wept), and a resize changes EBaC's width; and
// that A adds a translation (from GitHub) that is kept, and removes it,
// lists scrollmapper/bible_databases's languages, and adds a text from
// Project Gutenberg through EBaC's relay.
// Prints each screen it checks. Exits 1 if any check fails.
//
//   node web/test.mjs web/build/site     (puppeteer-core; CHROME: the browser;
//                                        EBAC_DEBUG=1: the page's console too)
import puppeteer from "puppeteer-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const site = path.resolve(process.argv[2] || "web/build/site");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
                ".css": "text/css", ".wasm": "application/wasm", ".data": "application/octet-stream",
                ".png": "image/png", ".webmanifest": "application/manifest+json" };
// (offline: as with no Internet, every request goes unanswered; newer: a
// newer EBaC published, as far as the service worker can tell)
let offline = false, newer = "";
const server = http.createServer((req, res) => {
    if (offline) return req.socket.destroy();
    const p = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname));
    const file = p.endsWith("/") ? path.join(p, "index.html") : p;
    if (!file.startsWith(site) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    if (path.basename(file) === "sw.js" && newer)
        return res.end(fs.readFileSync(file, "utf8").replace(/const VERSION = "([^"]*)"/, `const VERSION = "$1${newer}"`));
    fs.createReadStream(file).pipe(res);
}).listen(8097);

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;

const screen = page => page.evaluate(() => {
    const t = window.term, b = t.buffer.active, out = [];
    for (let i = 0; i < t.rows; i++) out.push(b.getLine(b.viewportY + i).translateToString(true));
    return out.join("\n");
});
async function waitFor(page, text, ms = 20000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if ((await screen(page)).includes(text)) return true;
        await sleep(200);
    }
    return false;
}
async function check(page, name, text, ms) {
    const ok = await waitFor(page, text, ms);
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) {
        failed++;
        console.log((await screen(page)).split("\n").map(l => "     |" + l).join("\n"));
    }
    return ok;
}
async function keys(page, s) {
    for (const ch of s) {
        if (ch === "\r")
            await page.keyboard.press("Enter");
        else if (ch === "\x0c") {             // Ctrl-L
            await page.keyboard.down("Control");
            await page.keyboard.press("l");
            await page.keyboard.up("Control");
        } else
            await page.keyboard.sendCharacter(ch);
        await sleep(60);
    }
}

for (const [name, view] of [
    ["desktop 1200x900", { width: 1200, height: 900 }],
    ["phone 412x923", { width: 412, height: 923, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }],
]) {
    console.log(`\n== ${name}`);
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); if (process.env.EBAC_DEBUG) console.log("     console." + m.type() + ": " + m.text()); });
    page.on("requestfailed", r => errors.push("failed: " + r.url()));
    page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
    await page.setViewport(view);
    await page.goto("http://localhost:8097/", { waitUntil: "load" });
    if (await check(page, "the main menu", "Main Menu")) {
        const size = await page.evaluate(() => [window.term.rows, window.term.cols]);
        console.log(`     the terminal has ${size[0]} rows, ${size[1]} columns`);
        // on a phone, swipes on the main menu: the arrows up and down, x
        // sideways, none a choice there, so a beep, the menu as it is (the
        // designer, November 28, 2026: they did nothing)
        if (view.hasTouch) {
            const swipe = async (dx, dy) => {
                const x = view.width / 2, y = view.height / 2;
                await page.touchscreen.touchStart(x, y);
                for (let i = 1; i <= 5; i++) await page.touchscreen.touchMove(x + dx * i / 5, y + dy * i / 5);
                await page.touchscreen.touchEnd();
                await sleep(700);
            };
            for (const [what, dx, dy] of [["a swipe up", 0, -100], ["a swipe down", 0, 100], ["a swipe left", -150, 0]]) {
                const b0 = await page.evaluate(() => window.ebacBells);
                await swipe(dx, dy);
                const b1 = await page.evaluate(() => window.ebacBells);
                const ok = b1 === b0 + 1 && (await screen(page)).includes("Main Menu");
                console.log(`${ok ? "ok  " : "FAIL"} ${what} on the main menu: a beep (${b1 - b0}), the menu still shown`);
                if (!ok) failed++;
            }
        }
        // EBaC's own idea of the size: on the Information screen's
        // diagnostic page (pressing on, page by page, until it comes)
        await keys(page, "i");
        await check(page, "I: the Information screen", "Electronic Bible and Concordance");
        let m = null;
        for (let i = 0; i < 6 && !m; i++) {
            m = (await screen(page)).match(/Window: +(\d+) rows, (\d+) columns/);
            if (!m) { await keys(page, " "); await sleep(500); }
        }
        const same = m && +m[1] === size[0] && +m[2] === size[1];
        console.log(`${same ? "ok  " : "FAIL"} EBaC is told the same size` +
                    (m ? ` (${m[1]} rows, ${m[2]} columns)` : ": no Window line found"));
        if (!same) failed++;
        for (let i = 0; i < 6 && !(await screen(page)).includes("Main Menu"); i++) {
            await keys(page, " "); await sleep(500);
        }
        await check(page, "back to the main menu", "Main Menu");
        await keys(page, "v");
        await keys(page, "john\r");
        await keys(page, "3\r");
        await keys(page, "16\r");
        await check(page, "V: John 3:16", "For God so loved");
        // the window made shorter and taller again, as a phone's keyboard
        // coming and going does: EBaC draws the passage again each time,
        // with no key pressed (its heading on the top line; the screen full)
        for (const [what, height] of [["shorter", Math.round(view.height * 0.55)], ["taller again", view.height]]) {
            await page.setViewport({ ...view, height });
            await sleep(1500);
            const lines = (await screen(page)).split("\n");
            const rows = await page.evaluate(() => window.term.rows);
            const used = lines.filter(l => l.trim()).length;
            const ok = lines[0].includes("John") && used >= rows - 8;
            console.log(`${ok ? "ok  " : "FAIL"} the window ${what} (${rows} rows): drawn again at once` +
                        ` (top line "${lines[0].trim().slice(0, 20)}", ${used} lines used)`);
            if (!ok) failed++;
        }
        // the wheel, on the passage: a verse a notch (on at the bottom,
        // back at the top); a burst of a notch's events, one; notches a
        // moment apart, a verse each (with a mouse; the designer, November
        // 18, 2026: a notch went on four verses)
        if (!view.hasTouch) {
            const refs = async () => [...(await screen(page)).matchAll(/^\s*(\d+:\d+)/gm)].map(m => m[1]);
            // how many verses on the screen are after the last before
            const on = (before, now) => now.length - 1 - now.indexOf(before[before.length - 1]);
            await page.mouse.move(view.width / 2, view.height / 2);
            const r0 = await refs();
            await page.mouse.wheel({ deltaY: 100 });
            await sleep(800);
            const r1 = await refs();
            // (a burst as a wheel sends it for one notch, its events 4 ms
            // apart, over 12 ms: dispatched in the page, as the test's own
            // events, sent one by one, come further apart)
            await page.evaluate(() => new Promise((done) => {
                const at = window.term.element.querySelector(".xterm-screen").getBoundingClientRect();
                const one = () => window.term.element.dispatchEvent(new WheelEvent("wheel", {
                    deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true,
                    clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 }));
                const start = performance.now();
                let sent = 0;
                const next = () => {
                    while (sent < 4 && performance.now() - start >= sent * 4) {
                        one();
                        sent++;
                    }
                    if (sent < 4)
                        setTimeout(next, 1);
                    else
                        done();
                };
                next();
            }));
            await sleep(800);
            const r2 = await refs();
            for (let i = 0; i < 3; i++) {
                await page.mouse.wheel({ deltaY: 100 });
                await sleep(300);
            }
            await sleep(500);
            const r3 = await refs();
            await page.mouse.wheel({ deltaY: -100 });
            await sleep(800);
            const r4 = await refs();
            const a = on(r0, r1), b = on(r1, r2), c = on(r2, r3);
            const back = r4[1] === r3[0];
            const ok = a === 1 && b === 1 && c === 3 && back;
            console.log(`${ok ? "ok  " : "FAIL"} the wheel on the passage: a notch, ${a} verse on; a burst, ${b}; ` +
                        `three notches, ${c}; a notch back, ${back ? "a verse back" : r3[0] + " to " + r4[0]}`);
            if (!ok) failed++;
        }
        await keys(page, "x");
        await sleep(500);
        await keys(page, "x");
        await check(page, "back to the main menu", "Main Menu");
        // the search results: . and , a screen on and back, as n and p;
        // and the wheel, a screen a notch, but two or three notches turned
        // a little, one screen (the designer, November 18, 2026: the wheel
        // brought up the help, and . and , did)
        {
            await keys(page, "s");
            await keys(page, "lord\r");
            await check(page, "S: lord", "--Beginning of list--");
            const at = async () => (await screen(page)).split("\n").slice(0, 3).join("|");
            // (a screen back ends with the entry just before the one shown
            // first, as full as it can be: not always the screen that was
            // shown before it, which may have ended with room left)
            const lastRef = async () => {
                const refs = [...(await screen(page)).matchAll(/^\S+\)\s+(?:\S.*?\s)?(\d+:\d+)\s/gm)].map(m => m[1]);
                return refs[refs.length - 1];
            };
            const p0 = await at();
            await keys(page, "."); await sleep(800);
            const p1 = await at(), p1last = await lastRef();
            await keys(page, "."); await sleep(800);
            const p2 = await at();
            await keys(page, ","); await sleep(800);
            const back = await at(), backLast = await lastRef();
            const ok1 = p1 !== p0 && p2 !== p1 && back !== p2 && backLast === p1last;
            await keys(page, ","); await sleep(800);
            const ok2 = ok1 && (await at()) === p0 && !(await screen(page)).includes("Help Menu");
            console.log(`${ok2 ? "ok  " : "FAIL"} . and , on the results: a screen on, and back ` +
                        `(the screen before ending at ${p1last}: ${backLast})`);
            if (!ok2) failed++;
            if (!view.hasTouch) {
                await keys(page, "."); await sleep(800);
                const q1 = await at();
                await page.mouse.move(view.width / 2, view.height / 2);
                for (let i = 0; i < 3; i++)
                    await page.mouse.wheel({ deltaY: 100 });
                await sleep(1000);
                const w1 = await at(), w1last = await lastRef();
                await page.mouse.wheel({ deltaY: 100 });
                await sleep(1000);
                const w2 = await at();
                await page.mouse.wheel({ deltaY: -100 });
                await sleep(1000);
                const w3last = await lastRef();
                const ok = q1 === p1 && w1 === p2 && w2 !== w1 && w3last === w1last &&
                           !(await screen(page)).includes("Help Menu");
                console.log(`${ok ? "ok  " : "FAIL"} the wheel on the results: three notches turned a little, ` +
                            `a screen; a notch more, the next; one back, the one before (ending at ${w1last}: ${w3last})`);
                if (!ok) failed++;
            }
            await keys(page, "x");
            await check(page, "back to the main menu after the results", "Main Menu");
        }
        await keys(page, "s");
        await keys(page, "jesus wept\r");
        await check(page, "S: jesus wept", "11:35");
        await keys(page, "x");
        await check(page, "back to the main menu again", "Main Menu");
        // a resize: EBaC lays out the next screen at the new width
        await page.setViewport({ ...view, width: Math.round(view.width * 0.7) });
        await sleep(1000);
        const narrower = await page.evaluate(() => window.term.cols);
        await keys(page, "\x0c");       // Ctrl-L: redraw
        await check(page, `resized to ${narrower} columns, redrawn`, "Main Menu");
        const wide = Math.max(...(await screen(page)).split("\n").map(l => l.length));
        if (wide > narrower) {
            console.log(`FAIL a line of ${wide} characters in ${narrower} columns`);
            failed++;
        }
        await page.setViewport(view);
        await sleep(1000);
        await keys(page, "\x0c");
        await check(page, "back to the first size", "Main Menu");

        // F and f: the font a pixel larger, then smaller again; the
        // terminal refitted (fewer columns), and the size kept
        {
            const font = () => page.evaluate(() => [window.term.options.fontSize, window.term.cols,
                                                    localStorage.getItem("ebac-font-size")]);
            await check(page, "the main menu offers F and f", "F/f) Font: LARGER / smaller");
            const [size0, cols0] = await font();
            await keys(page, "F");
            await sleep(1000);
            const [size1, cols1, kept1] = await font();
            const ok1 = size1 === size0 + 1 && cols1 < cols0 && kept1 === String(size1);
            console.log(`${ok1 ? "ok  " : "FAIL"} F: font ${size0} to ${size1}, ${cols0} to ${cols1} columns, kept ${kept1}`);
            if (!ok1) failed++;
            await check(page, "redrawn at the new size", "Main Menu");
            await keys(page, "f");
            await sleep(1000);
            const [size2, cols2, kept2] = await font();
            const ok2 = size2 === size0 && cols2 === cols0 && kept2 === String(size0);
            console.log(`${ok2 ? "ok  " : "FAIL"} f: font back to ${size2}, ${cols2} columns, kept ${kept2}`);
            if (!ok2) failed++;

            // the wheel, on the main menu: a step a notch, up larger (with
            // a mouse: not the phone's, which has none)
            if (!view.hasTouch) {
                await page.mouse.move(view.width / 2, view.height / 2);
                await page.mouse.wheel({ deltaY: -40 });       // part of a notch: none
                await sleep(500);
                const [w0] = await font();
                await page.mouse.wheel({ deltaY: -60 });       // the rest: a step
                await sleep(1000);
                const [w1] = await font();
                await page.mouse.wheel({ deltaY: 500 });       // a fast turn: a step only
                await sleep(1000);
                const [w2] = await font();
                const ok4 = w0 === size0 && w1 === size0 + 1 && w2 === size0;
                console.log(`${ok4 ? "ok  " : "FAIL"} the wheel: font ${w0}, ${w1}, ${w2}`);
                if (!ok4) failed++;
                await check(page, "the main menu, after the wheel", "Main Menu");
            }

            // a pinch (two fingers apart): larger, a step or a few, not more
            if (view.hasTouch) {
                const cdp = await page.createCDPSession();
                const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent",
                    { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
                const pinch = async (a, b) => {
                    const cx = view.width / 2, cy = view.height / 2;
                    await touch("touchStart", [[cx - a, cy], [cx + a, cy]]);
                    for (let i = 1; i <= 5; i++) {
                        const d = a + (b - a) * i / 5;
                        await touch("touchMove", [[cx - d, cy], [cx + d, cy]]);
                        await sleep(30);
                    }
                    await touch("touchEnd", []);
                    await sleep(1000);
                };
                await pinch(50, 75);            // 1.5 times apart: a step
                const [p1] = await font();
                await pinch(30, 180);           // 6 times: still only a few
                const [p2] = await font();
                await pinch(180, 30);           // and together: back
                const [p3] = await font();
                await pinch(75, 50);
                const [p4] = await font();
                const ok3 = p1 === size0 + 1 && p2 > p1 && p2 <= p1 + 4 && p3 === p1 && p4 === size0;
                console.log(`${ok3 ? "ok  " : "FAIL"} pinches: font ${size0}, ${p1}, ${p2}, ${p3}, ${p4}`);
                if (!ok3) failed++;
                await keys(page, "\x0c");
                await check(page, "the main menu, after the pinches", "Main Menu");
            }
        }

        // the touch gestures (gestures.js), on the phone
        if (view.hasTouch) {
            // S, then the keyboard (the window shorter, 28 rows or so): the
            // search screen's help fits, its first line still on the screen
            await keys(page, "s");
            await check(page, "S: the search screen", "Enter Search word(s) here:");
            await page.setViewport({ ...view, height: 450 });
            await sleep(1500);
            const sl = (await screen(page)).split("\n");
            const fits = sl.some(l => l.startsWith("Search line editing keys:")) &&
                         sl.some(l => l.startsWith("Enter Search word(s) here:")) &&
                         sl.every(l => !l.startsWith("TRL") && !l.startsWith("e or CTRL"));
            const rowsNow = await page.evaluate(() => window.term.rows);
            console.log(`${fits ? "ok  " : "FAIL"} the search screen fits ${rowsNow} rows, its first line kept`);
            if (!fits) failed++;
            await page.keyboard.press("Enter");     // (a blank search: back)
            await page.setViewport(view);
            await sleep(1000);
            await check(page, "back to the main menu", "Main Menu");
            const mode = () => page.evaluate(() => window.ebacGestureMode());
            const menu = await mode();
            console.log(`${menu === "menu" ? "ok  " : "FAIL"} gestures: EBaC says it shows the main menu (${menu})`);
            if (menu !== "menu") failed++;
            await keys(page, "v");
            await keys(page, "john\r");
            await keys(page, "3\r");
            await keys(page, "16\r");
            await check(page, "V: John 3:16 again", "For God so loved");
            const top = async () => (await screen(page)).split("\n").find(l => /^\d+:\d+ /.test(l)) || "";
            const before = await top();
            // a short swipe up: the next verse
            const x = view.width / 2, y = view.height / 2;
            await page.touchscreen.touchStart(x, y);
            for (let i = 1; i <= 5; i++) await page.touchscreen.touchMove(x, y - i * 20);
            await page.touchscreen.touchEnd();
            await sleep(1000);
            const after = await top();
            const moved = before.startsWith("3:16") && after.startsWith("3:17");
            console.log(`${moved ? "ok  " : "FAIL"} gestures: a swipe up goes on a verse` +
                        ` ("${before.slice(0, 4)}" then "${after.slice(0, 4)}")`);
            if (!moved) failed++;
            await keys(page, "x");
            await sleep(500);
            await keys(page, "x");
            await check(page, "back to the main menu", "Main Menu");
        }

        // E: EBaC ends; the page says so, and Enter starts it again
        await keys(page, "e");
        await sleep(1000);
        const shown = await page.evaluate(() => {
            const e = document.getElementById("ended");
            return getComputedStyle(e).display !== "none" ? e.textContent : "";
        });
        const said = shown.includes("EBaC has ended");
        console.log(`${said ? "ok  " : "FAIL"} E: the page says EBaC has ended`);
        if (!said) failed++;
        const tapOnly = shown.includes("Tap to start it again") && !shown.includes("\u23CE");
        const right = view.hasTouch ? tapOnly : shown.includes("\u23CE");
        console.log(`${right ? "ok  " : "FAIL"} and how to start it again, for ${view.hasTouch ? "a touch screen" : "a keyboard"}: "${shown.replace("EBaC has ended.", "")}"`);
        if (!right) failed++;
        if (said) {
            await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.keyboard.press("Enter")]);
            await check(page, "Enter: EBaC starts again", "Main Menu");
            // the search history, kept from before (S, then Up: the last search)
            await keys(page, "s");
            await sleep(500);
            await page.keyboard.press("ArrowUp");
            await check(page, "S, Up: the search before EBaC ended is still there", "jesus wept");
            await page.keyboard.press("Enter");
            await check(page, "and finds it again", "11:35");
            await keys(page, "x");
            await check(page, "back to the main menu", "Main Menu");

            // A, T: a translation added (downloaded, from thiagobodruk/bible
            // on GitHub). Each step's line shows as it starts, not all at
            // the end (the page draws while EBaC works); a key or a tap
            // while it works doesn't pass over "Press any key"; then EBaC
            // shows it at once (V, not the translation shown before).
            const view316 = async (name, text) => {
                await keys(page, "v");
                await keys(page, "johannes\r");
                await keys(page, "3\r");
                await keys(page, "16\r");
                await check(page, name, text);
                await keys(page, "x");
                await sleep(500);
                await keys(page, "x");
                await check(page, "back to the main menu", "Main Menu");
            };
            const addAfrikaans = async () => {
                await keys(page, "a");
                await check(page, "A: where from?", "Where from?");
                await keys(page, "t");
                await check(page, "T: the languages (from GitHub)", "Choose a language", 60000);
                await keys(page, "2\r");
                await check(page, "2: Afrikaans", "AFR53-TB");
                await keys(page, "1\r");
                await check(page, "1: its license", "Do you agree to these terms (y/n)?");
                await keys(page, "y\r");
                // (what the screen shows meanwhile, every tenth of a second)
                let seen = "", end = Date.now() + 180000, tapped = false;
                while (Date.now() < end) {
                    const now = await screen(page);
                    if (now.includes("Press any key to go back to EBaC.")) break;
                    if (/writing \d+ books/.test(now) && !now.includes("is ready") && !seen)
                        seen = "writing";
                    if (/building the concordance index/.test(now) && !now.includes("is ready"))
                        seen = "building";
                    // a key, and on the phone a tap, while it works
                    if (seen && !tapped) {
                        tapped = true;
                        await page.keyboard.press("Enter");
                        if (view.hasTouch) await page.touchscreen.tap(view.width / 2, view.height / 2);
                    }
                    await sleep(100);
                }
                const shown = seen === "building";
                console.log(`${shown ? "ok  " : "FAIL"} each step shown as it starts (last seen before the end: ${seen || "none"})`);
                if (!shown) failed++;
                await check(page, "y: downloaded, written, indexed", "Press any key to go back to EBaC.", 1000);
                await check(page, "the index was built", "is ready");
                await sleep(2000);
                const held = (await screen(page)).includes("Press any key to go back to EBaC.");
                console.log(`${held ? "ok  " : "FAIL"} "Press any key" waits, though ${view.hasTouch ? "Enter and a tap came" : "Enter came"} while it worked`);
                if (!held) failed++;
                await keys(page, " ");
                await check(page, "back to EBaC, with it", "Selected translation: AFR53-TB");
                await view316("V at once: John 3:16 in it (Johannes)", "Want so lief het God");
            };
            const removeAfrikaans = async (back) => {
                await keys(page, "a");
                await keys(page, "t");
                await check(page, "A, T: the languages", "Choose a language", 60000);
                await keys(page, "2\r");
                await check(page, "2: Afrikaans, added already", "* 1) AFR53-TB");
                await keys(page, "r1\r");
                await check(page, "r1: removed", "AFR53-TB: removed.");
                await keys(page, " ");
                await check(page, "back to EBaC, with the AV", back);
            };
            // (on the phone: added and removed, its page shares the storage)
            if (view.hasTouch) {
                await addAfrikaans();
                await removeAfrikaans("Selected translation: AV");
            }
            // kept in the browser's storage, so it is there when EBaC starts
            // again; then removed, and gone the next time
            if (!view.hasTouch) {
                const restart = async () => {
                    await keys(page, "e");
                    await sleep(1000);
                    await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.keyboard.press("Enter")]);
                };
                await addAfrikaans();
                await restart();
                await check(page, "EBaC started again: it is still there", "Selected translation: AFR53-TB");
                await view316("V: John 3:16 in it (Johannes)", "Want so lief het God");
                await removeAfrikaans("Selected translation: AV");
                await restart();
                await check(page, "EBaC started again: still the AV", "Selected translation: AV");
                const left = await page.evaluate(() => new Promise((resolve) => {
                    const r = indexedDB.open("/ebac");
                    r.onsuccess = () => {
                        const db = r.result, out = [];
                        const c = db.transaction(db.objectStoreNames[0]).objectStore(db.objectStoreNames[0]).openCursor();
                        c.onsuccess = (e) => {
                            const cur = e.target.result;
                            if (cur) { if (String(cur.key).startsWith("/ebac/AFR53-TB")) out.push(cur.key); cur.continue(); }
                            else resolve(out.length);
                        };
                    };
                    r.onerror = () => resolve(-1);
                }));
                console.log(`${left === 0 ? "ok  " : "FAIL"} and its files are gone from the browser's storage (${left} left)`);
                if (left !== 0) failed++;
                // A, S: scrollmapper/bible_databases's languages, from GitHub;
                // Enter alone, back to EBaC
                await keys(page, "a");
                await check(page, "A: where from? (S too)", "S)crollMapper/bible_databases");
                // the names of its languages, a small download each, each
                // held back a moment (too short for a spinner of its own):
                // the spinner turns across them, as one step (the designer,
                // November 18, 2026: none, the first time, on a slow computer)
                await page.setRequestInterception(true);
                let held = 0;
                const slow = (r) => {
                    if (r.method() === "GET" && /languages\.json/.test(r.url())) {
                        held++;
                        setTimeout(() => r.continue(), 250);
                    } else
                        r.continue();
                };
                page.on("request", slow);
                await keys(page, "s");
                const names = new Set();
                for (let i = 0; i < 300 && names.size < 3; i++) {
                    const [line, x] = await page.evaluate(() => {
                        const b = window.term.buffer.active;
                        return [b.getLine(b.baseY + b.cursorY).translateToString(true), b.cursorX];
                    });
                    if (x === 1 && /^[\\|\/-]$/.test(line))
                        names.add(line);
                    await sleep(100);
                }
                console.log(`${names.size >= 3 ? "ok  " : "FAIL"} the names of the languages (${held} downloads, ` +
                            `each held 250 ms): the spinner turns (${[...names].join(" ")})`);
                if (names.size < 3) failed++;
                page.off("request", slow);
                await page.setRequestInterception(false);
                await check(page, "S: its languages (from GitHub)", "Ancient Hebrew", 60000);
                await keys(page, "\r");
                await check(page, "Enter: back to EBaC", "Main Menu");

                // A, P: a text from Project Gutenberg, by its ebook number,
                // through EBaC's relay (web/relay: Gutenberg's sites don't
                // let a page read them); from its mirror while
                // www.gutenberg.org is down. Added, read, and removed.
                await keys(page, "a");
                await check(page, "A: where from? (P too)", "P)roject Gutenberg");
                await keys(page, "p");
                await check(page, "P: its ebook number", "Ebook number (Enter alone: back):");
                // what it downloads first held back 4 seconds: meanwhile the
                // spinner turns where the cursor is (\ | / -), then is gone.
                // (Its page, while www.gutenberg.org is up; its text, read
                // for its license, while it is down: either.)
                await page.setRequestInterception(true);
                const hold = (r) => {
                    if (r.method() === "GET" && /ebooks\/17(\b|$)|pg17\.txt|17\.txt\.utf-8/.test(r.url()))
                        setTimeout(() => r.continue(), 4000);
                    else
                        r.continue();
                };
                page.on("request", hold);
                await keys(page, "17\r");
                const turns = new Set();
                // (until it has turned a few times, or 12 seconds)
                for (let i = 0; i < 120 && turns.size < 3; i++) {
                    const [line, x] = await page.evaluate(() => {
                        const b = window.term.buffer.active;
                        return [b.getLine(b.baseY + b.cursorY).translateToString(true), b.cursorX];
                    });
                    if (x === 1 && /^[\\|\/-]$/.test(line))
                        turns.add(line);
                    await sleep(100);
                }
                console.log(`${turns.size >= 3 ? "ok  " : "FAIL"} a held download: the spinner turns (${[...turns].join(" ")})`);
                if (turns.size < 3) failed++;
                page.off("request", hold);
                await page.setRequestInterception(false);
                await check(page, "17: its license", "Do you agree to these terms (y/n)?", 180000);
                await keys(page, "y\r");
                await check(page, "y: downloaded (through the relay), written, indexed",
                            "Press any key to go back to EBaC.", 180000);
                await check(page, "the Book of Mormon is ready", "BOM-PG: done.");
                await keys(page, " ");
                await check(page, "back to EBaC, with it", "Selected translation: BOM-PG");
                await keys(page, "v");
                await keys(page, "1 nephi\r");
                await keys(page, "1\r");
                await keys(page, "1\r");
                await check(page, "V: 1 Nephi 1:1", "having been born of goodly parents");
                await keys(page, "x");
                await sleep(500);
                await keys(page, "x");
                await check(page, "back to the main menu", "Main Menu");
                await keys(page, "a");
                await keys(page, "p");
                await check(page, "A, P: it is listed", "Added from Project Gutenberg:");
                await keys(page, "r1\r");
                await check(page, "r1: removed", "BOM-PG: removed.");
                await keys(page, " ");
                await check(page, "back to EBaC, with the AV", "Selected translation: AV");
            }
        }
    }
    if (errors.length) {
        console.log("     page errors: " + errors.join(" | "));
    }
    // (EBaC's files saved before the page goes: the next view's page, at
    // the same site, starts from them; a page closed while saving left
    // the next one a translation removed already, now and then)
    await page.evaluate(() => window.ebacSaved && window.ebacSaved());
    await page.close();
}
// A click with the mouse on a main menu choice, on a computer, where the
// choice's words are drawn (the row's own element on the page): as a tap,
// it chooses it. (The designer, November 18, 2026: on a computer, clicks
// on the words did nothing, and above or below them, now and then.)
{
    console.log("\n== a click on the main menu, on a computer");
    const report = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 900 });
    for (const [letter, moved] of [["C", false], ["C", true], ["A", true], ["V", false], ["V", true],
                                   ["S", false], ["S", true], ["I", true]]) {
        await page.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(page, "the main menu", "Main Menu");
        const at = await page.evaluate((letter) => {
            const t = window.term, buf = t.buffer.active;
            let row = -1;
            for (let r = 0; r < t.rows; r++)
                if (new RegExp("^\\s*" + letter + "\\)").test(buf.getLine(buf.viewportY + r).translateToString(true)))
                    row = r;
            const screen = t.element.querySelector(".xterm-screen").getBoundingClientRect();
            const rows = t.element.querySelector(".xterm-rows");
            const el = rows ? rows.children[row] : null;
            const box = el ? el.getBoundingClientRect() : null;
            return { row, rows: t.rows, screenTop: screen.top, screenHeight: screen.height,
                     rowTop: box && box.top, rowHeight: box && box.height,
                     x: box ? box.left + 20 : screen.left + 20,
                     y: box ? box.top + box.height / 2 : screen.top + (row + 0.5) * screen.height / t.rows };
        }, letter);
        console.log(`     ${letter}: row ${at.row} of ${at.rows}; screen top ${at.screenTop}, height ${at.screenHeight} ` +
                    `(${(at.screenHeight / at.rows).toFixed(2)} a row); the row's element: top ${at.rowTop}, height ${at.rowHeight}`);
        // (and as a hand on a mouse does, half the time: it moves a little,
        // between the button going down and coming up)
        const before = await screen(page);
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        if (moved)
            await page.mouse.move(at.x + 4, at.y + 1, { steps: 2 });
        await page.mouse.up();
        await sleep(1500);
        const left = (await screen(page)) !== before;
        report(left, `a click on ${letter})'s words${moved ? ", the mouse moving a little," : ""} chose it`);
    }
    // the bell (Ctrl-G), at Genesis 1:1 with , (nowhere to go): a beep,
    // and the screen in reverse a moment (the designer, November 20, 2026:
    // nothing heard)
    {
        await page.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(page, "the main menu, for the bell", "Main Menu");
        await keys(page, "v");
        await keys(page, "genesis\r");
        await keys(page, "1\r");
        await keys(page, "1\r");
        await check(page, "V: Genesis 1:1", "1:1");
        const before = await page.evaluate(() => [window.ebacBells, window.ebacBellSounds]);
        await keys(page, ",");
        await sleep(60);
        const during = await page.evaluate(() => window.term.element.style.filter);
        await sleep(600);
        const after = await page.evaluate(() => [window.ebacBells, window.ebacBellSounds,
                                                  window.term.element.style.filter]);
        report(after[0] === before[0] + 1 && after[1] === before[1] + 1 &&
               during === "invert(1)" && after[2] === "",
               `the bell, at Genesis 1:1 with ,: a beep (${before[1]} to ${after[1]}), ` +
               `the screen in reverse a moment (${during || "none"}, then ${after[2] || "none"})`);
        await keys(page, "x");
        // turned off, by the page's settings (window.EBAC_BELL, from the
        // settings button's switches here, as the Home Assistant app's
        // options give it there): neither
        const off = await browser.newPage();
        await off.setViewport({ width: 1200, height: 900 });
        await off.evaluateOnNewDocument(() => {
            localStorage.setItem("ebac-bell", JSON.stringify({ sound: false, flash: false, vibrate: false }));
        });
        await off.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(off, "the main menu, the bell off", "Main Menu");
        await keys(off, "v");
        await keys(off, "genesis\r");
        await keys(off, "1\r");
        await keys(off, "1\r");
        await check(off, "V: Genesis 1:1, the bell off", "1:1");
        await keys(off, ",");
        await sleep(60);
        const offDuring = await off.evaluate(() => window.term.element.style.filter);
        await sleep(600);
        const offAfter = await off.evaluate(() => [window.ebacBells, window.ebacBellSounds]);
        report(offAfter[0] === 1 && offAfter[1] === 0 && offDuring === "",
               `the bell turned off: rung (${offAfter[0]}), no beep (${offAfter[1]}), no flash (${offDuring || "none"})`);
        await off.evaluate(() => localStorage.removeItem("ebac-bell"));
        await off.close();
    }

    // a command EBaC knows but can't do, a beep and the screen as it is
    // (the designer, November 28, 2026): . at the Bible's end (it said
    // "Error! Can't advance one verse."); on and back past the search
    // results' ends (a screen with only "--End of list--", and the first
    // again); a number not on the short list of translations (back to the
    // main menu); and on a phone, swipes on the main menu (nothing)
    {
        const bp = await browser.newPage();
        await bp.setViewport({ width: 1200, height: 900 });
        await bp.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(bp, "the main menu, for beeps", "Main Menu");
        const bells = () => bp.evaluate(() => window.ebacBells);
        const rang = async (what, key, stays) => {
            const b0 = await bells();
            await keys(bp, key);
            await sleep(700);
            const b1 = await bells(), now = await screen(bp);
            report(b1 === b0 + 1 && now.includes(stays) && !now.includes("Error!"),
                   `${what}: a beep (${b1 - b0}), ${JSON.stringify(stays)} still shown`);
        };
        await keys(bp, "v");
        await keys(bp, "revelation\r");
        await keys(bp, "22\r");
        await keys(bp, "21\r");
        await check(bp, "V: Revelation 22:21", "22:21");
        await rang(". at the Bible's end", ".", "22:21");
        await keys(bp, "x");
        await check(bp, "the main menu, after Revelation", "Main Menu");
        await keys(bp, "s");
        await keys(bp, "jesus wept\r");
        await check(bp, "S: jesus wept", "11:35");
        await rang("n past the results' end", "n", "11:35");
        await rang("p before the results' beginning", "p", "11:35");
        await keys(bp, "x");
        await check(bp, "the main menu, after the results", "Main Menu");
        await keys(bp, "c");
        await check(bp, "C: the translations", "1)");
        await rang("0, not on the list of translations", "0", "1)");
        await keys(bp, "x");
        await check(bp, "x: back from the translations", "Main Menu");
        await bp.close();

    }

    // the settings button in the corner (this page's own; the app and the
    // Docker image have theirs in their settings): Beep and Flash turned
    // off there, kept after the page is opened again; the bell then rings
    // with neither. A click beside the open panel closes it, and goes no
    // further (the designer, November 22, 2026)
    {
        const sp = await browser.newPage();
        await sp.setViewport({ width: 1200, height: 900 });
        await sp.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(sp, "the main menu, for the settings", "Main Menu");
        await sp.evaluate(() => localStorage.removeItem("ebac-bell"));
        const gear = await sp.evaluate(() => {
            const r = document.getElementById("gear").getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
        });
        await sp.mouse.click(gear.x, gear.y);
        await sleep(300);
        const opened = await sp.evaluate(() => [window.ebacSettings(),
            [...document.querySelectorAll("#settings input")].map(b => b.checked)]);
        report(gear.w > 0 && opened[0] && opened[1].every(c => c),
               `the settings button opens its panel, every switch on (${opened[1].join(", ")})`);
        for (const part of ["sound", "flash"]) {
            const box = await sp.evaluate((part) => {
                const r = document.querySelector(`#settings input[data-part="${part}"]`).getBoundingClientRect();
                return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            }, part);
            await sp.mouse.click(box.x, box.y);
        }
        // (a click beside it, over the main menu's S)earch: closes, no more)
        const beside = await sp.evaluate(() => {
            const t = window.term, buf = t.buffer.active;
            const sc = t.element.querySelector(".xterm-screen").getBoundingClientRect();
            for (let r = 0; r < t.rows; r++)
                if (/^\s*S\)/.test(buf.getLine(buf.viewportY + r).translateToString(true)))
                    return { x: sc.left + 30, y: sc.top + (r + 0.5) * sc.height / t.rows };
            return { x: 10, y: 400 };
        });
        await sp.mouse.click(beside.x, beside.y);
        await sleep(800);
        const closed = await sp.evaluate(() => !window.ebacSettings());
        report(closed && (await screen(sp)).includes("Main Menu"),
               "a click beside the panel closes it, and doesn't choose S) under it");
        await sp.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(sp, "the main menu again, the settings kept", "Main Menu");
        const kept = await sp.evaluate(() => [window.EBAC_BELL,
            [...document.querySelectorAll("#settings input")].map(b => b.dataset.part + "=" + b.checked)]);
        report(kept[0].sound === false && kept[0].flash === false && kept[0].vibrate !== false,
               `kept, the page opened again: ${kept[1].join(", ")}`);
        await keys(sp, "v");
        await keys(sp, "genesis\r");
        await keys(sp, "1\r");
        await keys(sp, "1\r");
        await check(sp, "V: Genesis 1:1, Beep and Flash off", "1:1");
        await keys(sp, ",");
        await sleep(60);
        const spDuring = await sp.evaluate(() => window.term.element.style.filter);
        await sleep(600);
        const spAfter = await sp.evaluate(() => [window.ebacBells, window.ebacBellSounds]);
        report(spAfter[0] === 1 && spAfter[1] === 0 && spDuring === "",
               `the bell, Beep and Flash off in the settings: rung (${spAfter[0]}), ` +
               `no beep (${spAfter[1]}), no flash (${spDuring || "none"})`);
        await sp.evaluate(() => localStorage.removeItem("ebac-bell"));
        await sp.close();
    }
    // the mouse over a choice: a hand, as over a link; over "Main Menu",
    // just above C), none, and a click there does nothing (the designer,
    // November 24, 2026: it was taken for C)
    {
        await page.goto("http://localhost:8097/", { waitUntil: "load" });
        await check(page, "the main menu, for the hand", "Main Menu");
        const rowsAt = await page.evaluate(() => {
            const t = window.term, buf = t.buffer.active;
            const sc = t.element.querySelector(".xterm-screen").getBoundingClientRect();
            const at = {};
            for (let r = 0; r < t.rows; r++) {
                const s = buf.getLine(buf.viewportY + r).translateToString(true);
                if (/^Main Menu/.test(s)) at.title = r;
                if (/^C\)/.test(s)) at.c = r;
            }
            const y = (r) => sc.top + (r + 0.5) * sc.height / t.rows;
            return { x: sc.left + 30, title: y(at.title), c: y(at.c), gap: at.c - at.title };
        });
        const hand = async (y) => {
            await page.mouse.move(rowsAt.x, y);
            await sleep(200);
            return page.evaluate(() => window.term.element.classList.contains("ebac-clickable"));
        };
        const overC = await hand(rowsAt.c), overTitle = await hand(rowsAt.title);
        const titleKey = await page.evaluate((y, x) => window.ebacTapKey(y, x), rowsAt.title, rowsAt.x);
        report(overC && !overTitle && titleKey === null && rowsAt.gap === 2,
               `the hand over C) (${overC}), not over "Main Menu" (${overTitle}), ` +
               `a blank row between them (${rowsAt.gap - 1}), a click on "Main Menu": nothing (${titleKey})`);
    }
    // "F/f) Font: LARGER / smaller": left of the "/" between the words, F
    // (as if typed), right of it, f, with the half rows above and below
    // (the designer, November 19, 2026)
    await page.goto("http://localhost:8097/", { waitUntil: "load" });
    await check(page, "the main menu, for F/f", "LARGER / smaller");
    const font = await page.evaluate(() => {
        const t = window.term, buf = t.buffer.active;
        const sc = t.element.querySelector(".xterm-screen").getBoundingClientRect();
        const h = sc.height / t.rows, w = sc.width / t.cols;
        let row = -1, text = "";
        for (let r = 0; r < t.rows; r++) {
            const s = buf.getLine(buf.viewportY + r).translateToString(true);
            if (/^\s*F\/f\)/.test(s)) { row = r; text = s; }
        }
        const col = (word) => text.indexOf(word) + word.length / 2;
        const at = (c, dr) => ({ x: sc.left + c * w, y: sc.top + (row + 0.5 + dr) * h });
        const points = {
            "LARGER": at(col("LARGER"), 0), "smaller": at(col("smaller"), 0),
            "Font:": at(col("Font:"), 0), "the space before the /": at(text.lastIndexOf("/") - 0.3, 0),
            "the space after the /": at(text.lastIndexOf("/") + 1.3, 0),
            "past smaller": at(text.length + 3, 0),
            "half a row above LARGER": at(col("LARGER"), -0.45), "half a row below smaller": at(col("smaller"), 0.45) };
        const keys = {};
        for (const k in points) keys[k] = window.ebacTapKey(points[k].y, points[k].x);
        return { keys, points, size: t.options.fontSize };
    });
    const want = { "LARGER": "F", "smaller": "f", "Font:": "F", "the space before the /": "F",
                   "the space after the /": "f", "past smaller": "f",
                   "half a row above LARGER": "F", "half a row below smaller": "f" };
    for (const k in want)
        report(font.keys[k] === want[k], `F/f: ${k}, ${want[k]} (${font.keys[k]})`);
    await page.mouse.click(font.points["LARGER"].x, font.points["LARGER"].y);
    await sleep(1000);
    const bigger = await page.evaluate(() => window.term.options.fontSize);
    // (smaller is elsewhere now, the letters larger)
    const smaller = await page.evaluate(() => {
        const t = window.term, buf = t.buffer.active;
        const sc = t.element.querySelector(".xterm-screen").getBoundingClientRect();
        for (let r = 0; r < t.rows; r++) {
            const s = buf.getLine(buf.viewportY + r).translateToString(true);
            if (/^\s*F\/f\)/.test(s))
                return { x: sc.left + (s.indexOf("smaller") + 3.5) * sc.width / t.cols,
                         y: sc.top + (r + 0.5) * sc.height / t.rows };
        }
        return { x: 0, y: 0 };
    });
    await page.mouse.click(smaller.x, smaller.y);
    await sleep(1000);
    const back = await page.evaluate(() => window.term.options.fontSize);
    report(bigger === font.size + 1 && back === font.size && (await screen(page)).includes("Main Menu"),
           `F/f: a click on LARGER, then on smaller: ${font.size}, ${bigger}, ${back}, on the main menu`);
    await page.close();
}

// The shortcut on the home screen: the page can be installed (Chrome's
// own judgement, with its icons), and offers it on a phone in a bar above
// the terminal, which fits to what is left; closed, it stays closed.
{
    console.log("\n== the home-screen shortcut");
    const report = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 900 });
    await page.goto("http://localhost:8097/", { waitUntil: "load" });
    await check(page, "a computer: the main menu", "Main Menu");
    const cdp = await page.createCDPSession();
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    report(installabilityErrors.length === 0,
           "Chrome can install it: " + (installabilityErrors.map(e => e.errorId).join(", ") || "no errors"));
    const manifest = await (await fetch("http://localhost:8097/manifest.webmanifest")).json();
    for (const icon of [...manifest.icons.map(i => i.src), "icons/icon-180.png"]) {
        const r = await fetch("http://localhost:8097/" + icon);
        report(r.ok && r.headers.get("content-type") === "image/png", `its icon ${icon}`);
    }
    report(!(await page.evaluate(() => window.ebacInstallBar())), "no bar on a computer");
    await page.close();

    // an Android phone: the bar once Chrome offers to install (an offer
    // made up here: headless Chrome makes none)
    const phone = { width: 412, height: 923, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true };
    const android = await browser.newPage();
    await android.setViewport(phone);
    await android.goto("http://localhost:8097/", { waitUntil: "load" });
    await check(android, "Android: the main menu", "Main Menu");
    // (Chrome may offer it itself, as the page loads: the bar is then
    // there already; the offer made up here is then the one taken)
    const own = await android.evaluate(() => window.ebacInstallBar());
    console.log(`     (Chrome itself offered to install it: ${own ? "yes" : "no"})`);
    await android.evaluate(() => {
        const e = new Event("beforeinstallprompt", { cancelable: true });
        e.prompt = () => { window.prompted = true; };
        e.userChoice = Promise.resolve({ outcome: "accepted" });
        window.dispatchEvent(e);
    });
    await sleep(1000);
    const rows1 = await android.evaluate(() => window.term.rows);
    report(await android.evaluate(() => window.ebacInstallBar()), "Android: the bar shown");
    await keys(android, "\x0c");
    await check(android, "the main menu, below the bar", "Main Menu");
    await android.click("#install .add");
    await sleep(1000);
    const rows2 = await android.evaluate(() => window.term.rows);
    report(await android.evaluate(() => window.prompted === true && !window.ebacInstallBar()) &&
           rows2 > rows1,
           `Install: Chrome's own offer made; the bar gone, the terminal ${rows1} rows to ${rows2}`);
    await android.close();

    // an iPhone: the bar says how (Share, then Add to Home Screen); its
    // close button closes it, and it stays closed
    const iphone = await browser.newPage();
    await iphone.setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) " +
                              "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
    await iphone.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await iphone.goto("http://localhost:8097/", { waitUntil: "load" });
    // (a device of its own: not installed on it, as the Android one was)
    await iphone.evaluate(() => localStorage.removeItem("ebac-install-bar"));
    await iphone.reload({ waitUntil: "load" });
    await check(iphone, "iPhone: the main menu", "Main Menu");
    const said = await iphone.evaluate(() => window.ebacInstallBar() &&
                                       document.querySelector("#install .text").textContent);
    report(/Share, then Add to Home Screen/.test(said || ""), `iPhone: the bar says how: ${said}`);
    await iphone.click("#install .close");
    await sleep(500);
    report(!(await iphone.evaluate(() => window.ebacInstallBar())) &&
           (await iphone.evaluate(() => localStorage.getItem("ebac-install-bar"))) === "closed",
           "✕: closed, and kept closed");
    await iphone.reload({ waitUntil: "load" });
    await check(iphone, "iPhone, again: the main menu", "Main Menu");
    report(!(await iphone.evaluate(() => window.ebacInstallBar())), "iPhone, again: no bar");
    await iphone.close();

    // opened from the icon, where the browser opens it as a page (the
    // Fire's Silk): the manifest's start_url says so; no bar, then or later
    const icon = await browser.newPage();
    await icon.setViewport(phone);
    await icon.goto("http://localhost:8097/", { waitUntil: "load" });
    await icon.evaluate(() => localStorage.removeItem("ebac-install-bar"));
    await icon.goto("http://localhost:8097/?from=home-screen", { waitUntil: "load" });
    await check(icon, "from the icon: the main menu", "Main Menu");
    await icon.evaluate(() => {
        const e = new Event("beforeinstallprompt", { cancelable: true });
        e.prompt = () => {};
        e.userChoice = Promise.resolve({ outcome: "dismissed" });
        window.dispatchEvent(e);
    });
    await sleep(500);
    const after = await icon.evaluate(() => [window.ebacInstallBar(), localStorage.getItem("ebac-install-bar"), location.search]);
    report(!after[0] && after[1] === "installed" && after[2] === "",
           `from the icon: no bar, kept as installed, the address plain (${JSON.stringify(after)})`);
    await icon.close();
}

// Kept for next time, and kept up to date (sw.js): EBaC opens with no
// Internet at all, from the files kept; a newer one is offered, in a bar,
// and Update makes it the one; with no Internet, looking for one neither
// waits nor shows anything.
{
    console.log("\n== kept for next time, and kept up to date");
    const report = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 900 });
    await page.goto("http://localhost:8097/", { waitUntil: "load" });
    await check(page, "the main menu", "Main Menu");
    const kept = await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++)
            await new Promise((r) => setTimeout(r, 100));
        const names = await caches.keys();
        const files = names.length ? (await (await caches.open(names[0])).keys()).length : 0;
        return { active: !!reg.active, controlled: !!navigator.serviceWorker.controller, names, files };
    });
    report(kept.active && kept.controlled && kept.files > 5,
           `the files kept: ${kept.files} (${kept.names.join(", ")})`);

    offline = true;
    const t0 = Date.now();
    await page.reload({ waitUntil: "load" });
    const opened = await check(page, "no Internet: EBaC opens anyway, from the files kept", "Main Menu");
    report(opened && Date.now() - t0 < 15000, `  in ${((Date.now() - t0) / 1000).toFixed(1)} seconds`);
    await page.evaluate(() => window.ebacLookForUpdate && window.ebacLookForUpdate());
    await sleep(2000);
    report(!(await page.evaluate(() => window.ebacUpdateBar())), "no Internet: looking for a newer one shows nothing");
    await keys(page, "c");
    await check(page, "no Internet: C, the translations kept (AV among them)", "AV");
    offline = false;

    newer = "-newer";
    await page.evaluate(() => window.ebacLookForUpdate());
    let offered = false;
    for (let i = 0; i < 60 && !offered; i++) {
        await sleep(500);
        offered = await page.evaluate(() => window.ebacUpdateBar());
    }
    report(offered, "a newer EBaC: offered (\"A newer EBaC is ready.\")");
    if (offered) {
        await Promise.all([page.waitForNavigation({ waitUntil: "load", timeout: 60000 }).catch(() => null),
                           page.click("#update .add")]);
        await check(page, "Update: the newer one, at the main menu", "Main Menu");
        const now = await page.evaluate(async () => {
            const names = await caches.keys();
            return { names, bar: window.ebacUpdateBar() };
        });
        report(now.names.length === 1 && now.names[0].endsWith("-newer") && !now.bar,
               `Update: the newer one's files kept, the older let go (${now.names.join(", ")})`);
    }
    newer = "";
    await page.close();
}

await browser.close();
server.close();
console.log(failed ? `\n${failed} checks failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
