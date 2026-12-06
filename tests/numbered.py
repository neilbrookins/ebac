#!/usr/bin/env python3
"""tests/numbered.py -- the Gutenberg importer's "numbered" format (see
gutenberg.c), on two made-up texts that have each of its rules, added with
--known (their layouts) and --file (their texts), each book written as
expected, line for line:

  A: verses "C:V" ("001:001"), their lines going on indented; a verse left
     out (its number alone), one printed with the next chapter's number,
     one with a misprinted chapter (the next chapter's verse 1), one with
     a misprinted verse number, one with punctuation after its number; a
     paragraph within a verse; a centred heading (a chapter's verse 0, and
     a verse's); a line of the page's layout ("----"); a footnote at a
     book's end.
  B: verses "N." with a blank line before each, their lines going on
     unindented (a line starting "1. Cor." is not a verse); chapters by
     their lines ("Chapter 2.") and by marks within a line ("(Ch. 2.)",
     the verse's number after it, or on the next line); a chapter's verse
     1 unnumbered; a chapter's heading left out, and one a verse early; the
     same number again; a paragraph between verses; a subscription at a
     book's end (a note); the next book's title page, centred (its chapter
     0); a book of one chapter, without a chapter's line.

  python3 tests/numbered.py BIBLE
"""

import os
import shutil
import subprocess
import sys
import tempfile

BIBLE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "./bible")
HERE = os.path.dirname(os.path.abspath(__file__))


def centred(text, width):
    """text, centred within width columns"""
    return " " * ((width - len(text)) // 2) + text


W = 64  # (the texts' width: their longest lines)

TEXT_A = "\n".join([
    "The Test Bible A, made up for EBaC's tests",
    "Produced by nobody.",
    "",
    "Contents",
    "Book One",
    "Book Two",
    "",
    "",
    "Book One",
    "",
    "001:001 In the beginning was the test, and the test was good; and",
    "        it went on.",
    "001:002 The second verse.",
    "",
    "        A new paragraph within verse two.",
    "001:003",
    "001:004 The fourth verse, after one left out.",
    "002:005 Verse five, printed with chapter two's number.",
    "",
    centred("----", W),
    "",
    centred("Part Two", W),
    "",
    "002:001--Chapter two begins, punctuation after its number.",
    "002:002 Its second verse.",
    "001:001 Chapter three's first, its chapter misprinted.",
    "003:002 Chapter three's second.",
    "003:003 A verse, the next one's number misprinted:",
    "003:009 nine, for four.",
    "003:005 The fifth.",
    "",
    "[1] A footnote at the book's end.",
    "",
    "",
    "Book Two",
    "",
    "001:001 The second book.",
    "",
    centred("A HEADING WITHIN A CHAPTER", W),
    "",
    "001:002 Its last verse, after a heading.",
    "",
])

KNOWN_A = "\n".join([
    "90001\tTESTA-PG\tnumbered\tThe Test Bible A\ten",
    "layout\tverse\tc:v",
    "book\tBook One\tBook One",
    "book\tBook Two\tBook Two",
    "",
])

EXPECT_A = {
    "BookOne": [
        "[0:1] The Test Bible A, made up for EBaC's tests",
        "[0:2] Produced by nobody.",
        "[0:3]",
        "[0:4] Contents",
        "[0:5] Book One",
        "[0:6] Book Two",
        "[0:7]",
        "[0:8]",
        "[0:9] Book One",
        "[1:1] In the beginning was the test, and the test was good; and it went on.",
        "[1:2] The second verse. A new paragraph within verse two.",
        "[1:3]",
        "[1:4] The fourth verse, after one left out.",
        "[2:5] Verse five, printed with chapter two's number.",
        "[2:0] Part Two",
        "[2:1] --Chapter two begins, punctuation after its number.",
        "[2:2] Its second verse.",
        "[1:1] Chapter three's first, its chapter misprinted.",
        "[3:2] Chapter three's second.",
        "[3:3] A verse, the next one's number misprinted:",
        "[3:9] nine, for four.",
        "[3:5] The fifth. \t - [1] A footnote at the book's end.",
    ],
    "BookTwo": [
        "[0:1] Book Two",
        "[1:1] The second book.",
        "[1:2] \t= A HEADING WITHIN A CHAPTER \t Its last verse, after a heading.",
    ],
}

TEXT_B = "\n".join([
    "The Test Testament B, made up for the tests of EBaC's importer",
    "",
    "Contents",
    "First Letter",
    "Second Letter",
    "",
    "",
    "First Letter.",
    "",
    "Chapter 1.",
    "",
    "1. The first verse, its lines",
    "going on unindented.",
    "",
    "2. The second, a reference at its end: _Ref. 3, 4._ _2.",
    "1. Cor. 3, 16._",
    "",
    "3. The third, before a chapter's mark. (Ch. 2.) 1 Chapter two's",
    "first.",
    "",
    "Chapter 2.",
    "",
    "2. Its second.",
    "",
    "Chapter 3.",
    "",
    "The first verse of chapter three, its number left out.",
    "",
    "2. Chapter three's second.",
    "",
    "1. Chapter four's first, its heading left out.",
    "",
    "2. Its second.",
    "",
    "2. More of its second, the same number again.",
    "",
    "More of its second, after a blank line.",
    "",
    "Chapter 5.",
    "",
    "3. Chapter four's third, under chapter five's heading. (Ch. 5.)",
    "1 Chapter five's first.",
    "",
    "2. Chapter five's second.",
    "",
    "Written from Rome.",
    "",
    "",
    centred("THE SECOND LETTER", W),
    centred("of the test", W),
    "",
    "",
    "Second Letter.",
    "",
    "1. A letter of one chapter.",
    "",
    "2. Its last verse.",
    "",
])

KNOWN_B = "\n".join([
    "90002\tTESTB-PG\tnumbered\tThe Test Testament B\ten",
    "layout\tverse\tv.",
    "layout\tchapter\tChapter #.",
    "layout\tmark\t(Ch. #.)",
    "book\tFirst Letter\tFirst Letter.",
    "book\tSecond Letter\tSecond Letter.",
    "",
])

EXPECT_B = {
    "FirstLetter": [
        "[0:1] The Test Testament B, made up for the tests of EBaC's importer",
        "[0:2]",
        "[0:3] Contents",
        "[0:4] First Letter",
        "[0:5] Second Letter",
        "[0:6]",
        "[0:7]",
        "[0:8] First Letter.",
        "[1:1] The first verse, its lines going on unindented.",
        "[1:2] The second, a reference at its end: _Ref. 3, 4._ _2. 1. Cor. 3, 16._",
        "[1:3] The third, before a chapter's mark.",
        "[2:1] Chapter two's first.",
        "[2:2] Its second.",
        "[3:1] The first verse of chapter three, its number left out.",
        "[3:2] Chapter three's second.",
        "[4:1] Chapter four's first, its heading left out.",
        "[4:2] Its second. More of its second, the same number again. "
        "More of its second, after a blank line.",
        "[4:3] Chapter four's third, under chapter five's heading.",
        "[5:1] Chapter five's first.",
        "[5:2] Chapter five's second. \t - Written from Rome.",
    ],
    "SecondLetter": [
        "[0:1] THE SECOND LETTER of the test",
        "[0:2]",
        "[0:3] Second Letter.",
        "[1:1] A letter of one chapter.",
        "[1:2] Its last verse.",
    ],
}

# what it says it found (the counts after "notes")
SAID_A = ("notes 1, paragraphs joined 0, headings 1, verses left out 0, verse 1 unnumbered 0, "
          "misnumbered 3, repeated 0, chapters unheaded 0, layout lines 1")
SAID_B = ("notes 1, paragraphs joined 1, headings 0, verses left out 0, verse 1 unnumbered 1, "
          "misnumbered 0, repeated 1, chapters unheaded 1, layout lines 0")


def gutenberg(text):
    return ("The Project Gutenberg eBook of a test\n\n"
            "*** START OF THE PROJECT GUTENBERG EBOOK TEST ***\n"
            + text + "\n*** END OF THE PROJECT GUTENBERG EBOOK TEST ***\n")


def run(root, number, name, text, known, expect, said):
    work = tempfile.mkdtemp(prefix="ebac-numbered.")
    try:
        with open(os.path.join(work, "text.txt"), "w", encoding="utf-8") as f:
            f.write(gutenberg(text))
        with open(os.path.join(work, "known"), "w", encoding="utf-8") as f:
            f.write(known)
        p = subprocess.run([BIBLE, "--import", "gutenberg", "--agree", "--at-end",
                            "--known", os.path.join(work, "known"),
                            "--file", os.path.join(work, "text.txt"), number],
                           env=dict(os.environ, BIBLEROOT=root, COLUMNS="80"),
                           stdin=subprocess.DEVNULL, capture_output=True, text=True)
    finally:
        shutil.rmtree(work)
    out = p.stdout + p.stderr
    problems = []
    if p.returncode != 0:
        problems.append("exit %d:\n%s" % (p.returncode, out))
    if said not in out:
        problems.append("it said:\n%s\nnot: %s" % (out, said))
    for book, lines in expect.items():
        path = os.path.join(root, name, book)
        if not os.path.exists(path):
            problems.append("%s: no book %s" % (name, book))
            continue
        with open(path, encoding="utf-8") as f:
            got = f.read().split("\n")[:-1]
        if got != lines:
            for k in range(max(len(got), len(lines))):
                g = got[k] if k < len(got) else "(none)"
                e = lines[k] if k < len(lines) else "(none)"
                if g != e:
                    problems.append("%s/%s line %d:\n  got    %r\n  wanted %r" % (name, book, k + 1, g, e))
                    break
    with open(os.path.join(root, name, "booklist"), encoding="utf-8") as f:
        if f.read().split() != list(expect):
            problems.append("%s: booklist isn't %s" % (name, list(expect)))
    return problems


def main():
    root = tempfile.mkdtemp(prefix="ebac-numbered-root.")
    problems = []
    try:
        with open(os.path.join(root, "trans"), "w") as f:
            f.write("")
        problems += run(root, "90001", "TESTA-PG", TEXT_A, KNOWN_A, EXPECT_A, SAID_A)
        problems += run(root, "90002", "TESTB-PG", TEXT_B, KNOWN_B, EXPECT_B, SAID_B)
    finally:
        shutil.rmtree(root)
    for p in problems:
        print("FAIL " + p)
    print("numbered: %s" % ("all as expected" if not problems else "%d problems" % len(problems)))
    sys.exit(1 if problems else 0)


main()
