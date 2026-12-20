#!/usr/bin/env python3
"""tests/prose.py -- the Gutenberg importer's "prose" format (see
gutenberg.c), on a made-up book that has each of its rules, added with
--known (its layout) and --file (its text), written as expected, line for
line:

  the title page and contents (a line each, and a paragraph of them) as
  chapter 0; headings "CHAPTER I." with the title on the next line, and
  "CHAPTER 2. Its title" over two lines, wrapped; a title in capitals
  after its heading (but not a line all in _italics_); a heading within an
  illustration's caption; paragraphs, their lines joined; one set in (a
  poem, its lines kept; a letter, its wrapped lines joined); an
  illustration over several lines, brackets within it, a note on the
  verse before it, and one right after a heading (its verse 0's); the
  page's layout ("*  *  *") left out; markup ("/ * RIGHT ... * /") taken
  off; a heading out of order (text); "Epilogue", a chapter not numbered.

  And ebac-api, if given, finds its book by its name, "the" first ("The
  Test Novel 4:1": a reference's "the" is otherwise left out).

  python3 tests/prose.py BIBLE [EBAC-API]
"""

import os
import shutil
import subprocess
import sys
import tempfile

BIBLE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "./bible")
API = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else None

TEXT = "\n".join([
    "THE TEST NOVEL",
    "",
    "by Nobody",
    "",
    "Contents",
    "",
    "CHAPTER I. The Beginning",
    "CHAPTER II. The Middle",
    "",
    " CHAPTER III.   The End",
    "",
    " Epilogue",
    "",
    "",
    "",
    "CHAPTER I.",
    "The Beginning",
    "",
    "",
    "It was a dark and stormy night, and the rain fell in torrents,",
    "except at occasional intervals, when it was checked by a violent",
    "gust of wind.",
    "",
    "_The next morning._",
    "",
    "A second paragraph, with CHAPTER V in it, and a line that starts",
    "it:",
    "",
    "CHAPTER V. is not a heading here, being out of order.",
    "",
    "[Illustration: A caption over",
    "",
    "two lines [_Copyright 1894._]]",
    "",
    "       *       *       *       *       *",
    "",
    "A poem, set in:",
    "",
    "    Twinkle, twinkle, little bat!",
    "    How I wonder what you're at!",
    "",
    "     \u201cMy dear friend, I write this letter to you because I have a",
    "     great deal to say.",
    "     Yours ever,",
    "     /* RIGHT Nobody. */",
    "",
    "",
    "",
    "CHAPTER 2. A Heading So Long That It Runs On, Well Past the End of",
    "Its Line.",
    "",
    "THE SECOND PART",
    "",
    "[Illustration]",
    "",
    "The second chapter's first paragraph.",
    "",
    "",
    "[Illustration: THE TEST NOVEL",
    "",
    "Chapter III.]",
    "",
    "",
    "The third chapter, headed in a picture's caption.",
    "",
    "",
    "Epilogue",
    "",
    "And that was all.",
    "",
    "THE END",
])

KNOWN = "\n".join([
    "90003\tTESTN-PG\tprose\tThe Test Novel\ten",
    "layout\tchapter\tCHAPTER #",
    "layout\tchapter\tEpilogue",
    "book\tThe Test Novel",
    "",
])

EXPECT = {
    "TheTestNovel": [
        "[0:1] THE TEST NOVEL",
        "[0:2]",
        "[0:3] by Nobody",
        "[0:4]",
        "[0:5] Contents",
        "[0:6]",
        "[0:7] CHAPTER I. The Beginning",
        "[0:8] CHAPTER II. The Middle",
        "[0:9]",
        "[0:10] CHAPTER III. The End",
        "[0:11]",
        "[0:12] Epilogue",
        "[1:0] CHAPTER I. \t The Beginning",
        "[1:1] It was a dark and stormy night, and the rain fell in torrents, "
        "except at occasional intervals, when it was checked by a violent gust of wind.",
        "[1:2] _The next morning._",
        "[1:3] A second paragraph, with CHAPTER V in it, and a line that starts it:",
        "[1:4] CHAPTER V. is not a heading here, being out of order. \t "
        "- [Illustration: A caption over two lines [_Copyright 1894._]]",
        "[1:5] A poem, set in:",
        "[1:6] Twinkle, twinkle, little bat! \t How I wonder what you're at!",
        "[1:7] \u201cMy dear friend, I write this letter to you because I have a "
        "great deal to say. \t Yours ever, \t Nobody.",
        "[2:0] CHAPTER 2. A Heading So Long That It Runs On, Well Past the End of Its Line. \t "
        "THE SECOND PART \t - [Illustration]",
        "[2:1] The second chapter's first paragraph.",
        "[3:0] [Illustration: THE TEST NOVEL Chapter III.]",
        "[3:1] The third chapter, headed in a picture's caption.",
        "[4:0] Epilogue",
        "[4:1] And that was all.",
        "[4:2] THE END",
    ],
}

SAID = "chapters 4, paragraphs 11, illustrations 2, set in 2, layout lines 1, markup 1"


def gutenberg(text):
    return ("The Project Gutenberg eBook of a test\n\n"
            "*** START OF THE PROJECT GUTENBERG EBOOK TEST ***\n"
            + text + "\n*** END OF THE PROJECT GUTENBERG EBOOK TEST ***\n")


def main():
    root = tempfile.mkdtemp(prefix="ebac-prose-root.")
    work = tempfile.mkdtemp(prefix="ebac-prose.")
    problems = []
    try:
        with open(os.path.join(root, "trans"), "w") as f:
            f.write("")
        with open(os.path.join(work, "text.txt"), "w", encoding="utf-8") as f:
            f.write(gutenberg(TEXT))
        with open(os.path.join(work, "known"), "w", encoding="utf-8") as f:
            f.write(KNOWN)
        p = subprocess.run([BIBLE, "--import", "gutenberg", "--agree", "--at-end",
                            "--known", os.path.join(work, "known"),
                            "--file", os.path.join(work, "text.txt"), "90003"],
                           env=dict(os.environ, BIBLEROOT=root, COLUMNS="80"),
                           stdin=subprocess.DEVNULL, capture_output=True, text=True)
        out = p.stdout + p.stderr
        if p.returncode != 0:
            problems.append("exit %d:\n%s" % (p.returncode, out))
        if SAID not in out:
            problems.append("it said:\n%s\nnot: %s" % (out, SAID))
        for book, lines in EXPECT.items():
            path = os.path.join(root, "TESTN-PG", book)
            if not os.path.exists(path):
                problems.append("no book %s" % book)
                continue
            with open(path, encoding="utf-8") as f:
                got = f.read().split("\n")[:-1]
            for k in range(max(len(got), len(lines))):
                g = got[k] if k < len(got) else "(none)"
                e = lines[k] if k < len(lines) else "(none)"
                if g != e:
                    problems.append("%s line %d:\n  got    %r\n  wanted %r" % (book, k + 1, g, e))
                    break
        if API is not None:
            p = subprocess.run([API, "verse?ref=the+test+novel+4:1&t=TESTN-PG"],
                               env=dict(os.environ, BIBLEROOT=root), capture_output=True, text=True)
            if '"text": "And that was all."' not in p.stdout:
                problems.append("The Test Novel 4:1:\n%s" % p.stdout)
    finally:
        shutil.rmtree(root)
        shutil.rmtree(work)
    for p in problems:
        print("FAIL " + p)
    print("prose: %s" % ("all as expected" if not problems else "%d problems" % len(problems)))
    sys.exit(1 if problems else 0)


main()
