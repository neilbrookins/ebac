#!/usr/bin/env python3
"""tests/wayback.py -- the importer of texts from the Wayback Machine
(wayback.c), on made-up wiki pages read with --from (no network), a text
described with --known, and a small AV of two books (its chapters and
verses the text's):

  - a sample (two chapters), then more (a book), each added to the last,
    and what is downloaded already left alone;
  - a page's verses by their own numbers; a heading before the first verse
    (verse 0) and between verses (the next verse's "= "); a picture's
    caption, and other text (an audio credit), notes ("- "); the wiki's
    frame (its side box, its previous and next links, its menus) left out;
  - a page that isn't the wiki's own (a hacked site's "PHP Mailer"): not
    taken ("unsaved"); a page with no verses: "empty"; a chapter not
    downloaded: its verses, empty, the AV's;
  - removed.

  python3 tests/wayback.py BIBLE
"""

import os
import shutil
import subprocess
import sys
import tempfile

BIBLE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "./bible")

KNOWN = "\n".join([
    "testwiki\tTESTWIKI-WB\tmediawiki\tThe Test Wiki Bible\ten",
    "site\thttp://wiki.example/index.php?title=",
    "page\t - Test Wiki</title>",
    "license\tGNU Free Documentation License 1.2",
    "credit\tThe Test Wiki's writers",
    "year\t2017",
    "sample\tFirst 1",
    "sample\tSecond Book 2",
    "book\tFirst\tFirst",
    "book\tSecond Book\tSecond_Book",
    "",
])

# the AV's two books: First, 3 chapters (3, 2, 2 verses); Second, 2 (2, 3)
AV = {"First": [3, 2, 2], "Second": [2, 3]}


def page(title, content):
    """a wiki page, as the archive keeps it"""
    return f"""<html><head><title>{title} - Test Wiki</title></head><body>
<div id="content"><!-- start content -->
<table class="infobox"><tr><td><ul><li><a href="/index.php?title=First">First</a></li></ul></td></tr></table>
{content}
<table style="width:100%"><tr><th><span class="summary">{title}</span></th></tr>
<tr><th><a href="/index.php?title=Next">Next</a></th></tr></table>
<!-- NewPP limit report -->
<div class="printfooter">Retrieved</div></div>
<div id="column-one"><h5>Navigation</h5><ul><li>Main Page</li></ul></div>
<div id="footer">Content is available under <a href="http://www.gnu.org/copyleft/fdl.html">GNU Free Documentation License 1.2</a>.</div>
</body></html>
"""


def verse(n, text):
    return f'<span id="{n}"><a href="#{n}">{n}</a> {text}</span>'


PAGES = {
    "First_1": page("First 1", f"""
<div class="thumb tleft"><div class="thumbinner"><a href="/f.jpg" class="image"><img alt="" src="/f.jpg" /></a>
<div class="thumbcaption"><div class="magnify"><a href="/f.jpg" class="internal" title="Enlarge"><img src="/m.png" alt="" /></a></div>Ceiling Cat &amp; teh Urf</div></div></div>
<h5> <span class="mw-headline" id="In_teh_beginnin"> In teh beginnin </span></h5>
<p><span class="versetext">{verse(1, "Oh hai.")}{verse(2, "Teh Urf, &quot;no shapez&quot;,<br />an dark.")}</span>
</p>
<h5> <span class="mw-headline" id="Lite"> Lite </span></h5>
<p><span class="versetext">{verse(3, "I can haz lite?")}</span>
</p><p><a href="http://audio.example/1.mp3" class="external text">Audio Version (courtesy a kitteh)</a>
</p>"""),
    "First_2": page("First 2", ""),     # (on the wiki, untranslated)
    "First_3": "<html><head><title>PHP Mailer</title></head><body>a hacked site</body></html>",
    "Second_Book_1": page("Second Book 1", f"""
<p><span class="versetext">{verse(1, "Teh second book.")}{verse(2, "Its end.")}</span></p>"""),
    "Second_Book_2": page("Second Book 2", f"""
<p><span class="versetext">{verse(1, "Chapter two.")}{verse(3, "Verse two left out.")}</span></p>"""),
}

EXPECT_FIRST = [
    "[1:0] \t- Ceiling Cat & teh Urf \t In teh beginnin",
    "[1:1] Oh hai.",
    '[1:2] Teh Urf, "no shapez", an dark.',
    "[1:3] \t= Lite \t I can haz lite? \t - Audio Version (courtesy a kitteh)",
    "[2:1]",                # (untranslated: the AV's verses, empty)
    "[2:2]",
    "[3:1]",                # (not saved: the same)
    "[3:2]",
]
EXPECT_SECOND = [
    "[1:1] Teh second book.",
    "[1:2] Its end.",
    "[2:1] Chapter two.",
    "[2:2]",
    "[2:3] Verse two left out.",
]


def run(root, *args):
    p = subprocess.run([BIBLE, "--import", "wayback", *args],
                       env=dict(os.environ, BIBLEROOT=root), stdin=subprocess.DEVNULL,
                       capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read().split("\n")[:-1]


def main():
    root = tempfile.mkdtemp(prefix="ebac-wayback.")
    problems = []

    def want(what, ok, said=""):
        if not ok:
            problems.append(what + (":\n" + said if said else ""))

    try:
        av = os.path.join(root, "AV")
        os.mkdir(av)
        with open(os.path.join(av, "booklist"), "w") as f:
            f.write("".join(b + "\n" for b in AV))
        for b, chapters in AV.items():
            with open(os.path.join(av, b), "w") as f:
                for c, n in enumerate(chapters, 1):
                    for v in range(1, n + 1):
                        f.write(f"{c}:{v} words\n")
        with open(os.path.join(root, "trans"), "w") as f:
            f.write("AV          Authorized Version\n")
        pages = os.path.join(root, "pages")
        os.mkdir(pages)
        for name, html in PAGES.items():
            with open(os.path.join(pages, name + ".html"), "w", encoding="utf-8") as f:
                f.write(html)
        known = os.path.join(root, "known")
        with open(known, "w") as f:
            f.write(KNOWN)
        common = ["--known", known, "--from", pages, "--pace", "0"]
        folder = os.path.join(root, "TESTWIKI-WB")

        code, said = run(root, *common, "testwiki", "sample")
        want("without --agree, no one to agree", code != 0 and "--agree" in said, said)
        code, said = run(root, *common, "--agree", "testwiki", "sample")
        want("the sample added", code == 0 and "2 chapters downloaded now" in said and "2 of 5 in all" in said, said)
        want("into trans", "TESTWIKI-WB The Test Wiki Bible" in read(os.path.join(root, "trans"))[0])
        want("every book, from the start", read(os.path.join(folder, "booklist")) == ["First", "SecondBook"])
        first = read(os.path.join(folder, "First"))
        want("First 1, and First 2 and 3 empty (not yet downloaded)",
             first[:4] == EXPECT_FIRST[:4] and first[4:] == ["[2:1]", "[2:2]", "[3:1]", "[3:2]"], repr(first))

        code, said = run(root, *common, "--agree", "testwiki", "first, second book")
        want("more added: three chapters not yet downloaded", code == 0 and "3 chapters downloaded now (1 untranslated, 1 not saved)" in said
             and "5 of 5 in all" in said, said)
        first = read(os.path.join(folder, "First"))
        want("First as expected", first == EXPECT_FIRST, repr(first))
        second = read(os.path.join(folder, "SecondBook"))
        want("Second Book as expected", second == EXPECT_SECOND, repr(second))
        states = [line.split("\t")[:2] for line in read(os.path.join(folder, "pages.list"))]
        want("each page's state", states == [["First_1", "text"], ["Second_Book_2", "text"], ["First_2", "empty"],
                                             ["First_3", "unsaved"], ["Second_Book_1", "text"]], repr(states))
        code, said = run(root, *common, "--agree", "testwiki", "all")
        want("all of it there already", code == 0 and "downloaded already" in said, said)
        code, said = run(root, *common, "--agree", "testwiki", "third")
        want("a book that isn't", code != 0 and 'there is no book "third"' in said, said)
        code, said = run(root, *common, "--agree", "testwiki", "first 4")
        want("a chapter that isn't", code != 0 and "First has chapters 1 to 3" in said, said)
        code, said = run(root, "--remove", "TESTWIKI-WB")
        want("removed", code == 0 and not os.path.exists(folder)
             and read(os.path.join(root, "trans")) == ["AV          Authorized Version"], said)
    finally:
        shutil.rmtree(root)
    for p in problems:
        print("FAIL " + p)
    print("wayback: %s" % ("all as expected" if not problems else "%d problems" % len(problems)))
    sys.exit(1 if problems else 0)


main()
