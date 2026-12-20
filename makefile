# makefile for Electronic Bible and Concordance
# Copyright (c) 1993 by Neil Brookins

#change this to the name of your C compiler (gcc and clang both work):
CC=gcc

#If you are using Linux, BSD, macOS, Cygwin, Solaris 11, or another modern
#UNIX (on Windows 10 and 11, WSL is Linux; EBaC 1.3.0 was also used and
#tested at length with Cygwin on Windows): this needs GNU make (on Solaris and BSD it is called gmake) and the
#ncurses development files, which provide <term.h>:
#  Debian, Ubuntu, Raspberry Pi OS:  sudo apt install libncurses-dev
#  Fedora, RHEL:                     sudo dnf install ncurses-devel
#  Arch:                             sudo pacman -S ncurses
#  macOS:                            included with the Xcode tools
#  Solaris 11:                       sudo pkg install library/ncurses
CFLAGS= -O2 -Wall -Wextra -DNORAMDISK -DUNIXV
RFILES= bible.o file.o userint.o process.o curses.o utf8.o import.o net.o indexlib.o
LIBS= $(NCURSES_LIBS)

# Where ncurses is. pkg-config knows, where it is installed. Without it,
# look for the folder Solaris keeps ncurses' headers in, apart from its own
# older curses (whose <term.h> doesn't suit EBaC); otherwise the compiler's
# usual places are right. Only curses.c includes ncurses' headers.
NCURSES_CFLAGS := $(shell pkg-config --cflags ncurses 2>/dev/null)
NCURSES_LIBS := $(shell pkg-config --libs ncurses 2>/dev/null)
ifeq ($(strip $(NCURSES_LIBS)),)
NCURSES_LIBS := -lncurses
ifneq ($(wildcard /usr/include/ncurses/term.h),)
NCURSES_CFLAGS := -I/usr/include/ncurses
endif
endif

#If you are using an older UNIX that still has termcap instead of ncurses,
#(Solaris before 11, HP-UX, and other System V from the 1990s):
#CFLAGS= -O -DNORAMDISK -DUNIXV -DUSE_TERMCAP
#RFILES= bible.o file.o userint.o process.o curses.o utf8.o
#LIBS= -ltermcap

#if you are using Microsoft MS-DOS, DOS, with about 512KB RAM:
#Intel 8086 CPU, using Watcom C compiler
#CFLAGS= -DRAMDISK -DMSDOS
#RFILES= bible.o file.o userint.o process.o cure.o utf8.o
#LIBS=

#If you are using Microware OS-9 68000 on MM/1
#on Philips 68070 CPU, using gcc
#CFLAGS= -DNORAMDISK -DOSK
#RFILES= bible.o file.o userint.o process.o curses.o utf8.o
#LIBS= -ltermcap

#If you are using Microware OS-9 6809 on Tandy CoCo 3
#on Motorola 6809 CPU, using Microware C
#CFLAGS= -DRAMDISK -DCOCO
#RFILES= bible.o file.o userint.o process.o cure.o utf8.o
#LIBS=

#For a web browser (WebAssembly, compiled by Emscripten): see web/README.md
#and web/build.sh; the same source, with -DUNIXV -DNORAMDISK -DXTERM_BUILTIN.

#If you are using OpenVMS, VAX/VMS:
#on a VAXstation, using Digital C
#then use descrip.mms and options_file.opt instead of this file.
#The cflags -DVMS will be defined by default.

# The version shown on the Information screen: the commit this is built
# from and its date ("715d8dd, 2026-10-24", and "(modified)" if the files
# have been changed since that commit), from git, or, in a copy
# downloaded as an archive (GitHub's "Download ZIP", or the Home Assistant
# app's build), from version.txt, which git fills in when it makes the
# archive (see .gitattributes). A package can name itself in EBAC_PACKAGE:
#   make EBAC_PACKAGE="Home Assistant app 2.1.12"
EBAC_COMMIT := $(shell git log -1 --format='%h, %cs' 2>/dev/null)
ifeq ($(strip $(EBAC_COMMIT)),)
EBAC_COMMIT := $(shell sed -n '/Format/!s/^commit //p' version.txt 2>/dev/null)
else
EBAC_COMMIT += $(shell git diff --quiet HEAD -- 2>/dev/null || echo '(modified)')
endif
EBAC_PACKAGE =
VERSION_FLAGS = -DEBAC_COMMIT='"$(EBAC_COMMIT)"' -DEBAC_PACKAGE='"$(EBAC_PACKAGE)"'

OD= -o ./
.c.o:
	$(CC) $(CPPFLAGS) $(CFLAGS) -c $<

# The translations: the folder names listed in the 'trans' file (see
# translations.sh). Nothing about them is written in this makefile.
TRANS := $(shell sh translations.sh list)

all: bible index indexes ebac-api

# Bring every translation's concordance index (its .dat files) up to date.
# translation.mk, run inside each translation's folder, reads its booklist
# and runs index there if any .dat file is missing or older than a book.
indexes: index
	@sh translations.sh check
	@for t in $(TRANS); do \
	    $(MAKE) --no-print-directory -C "$$t" -f "$(CURDIR)/translation.mk" \
	        INDEX="$(CURDIR)/index" || exit 1; \
	done

bible: $(RFILES)
	$(CC) $(CFLAGS) $(LDFLAGS) $(OD)bible $(RFILES) $(LIBS)

# The importer of translations, in C (import.c; "bible --import"), with
# its downloading (net.c) and the index built in the same program
# (indexlib.c: index.c without its main()); import.c includes gutenberg.c
# (Project Gutenberg's texts): see readme.architecture.
IMPORTSRC= import.c net.c indexlib.c
indexlib.o: indexlib.c index.c index.h both.h utf8.h
import.o: import.c gutenberg.c wayback.c acrostic.c speakers.c import.h net.h index.h both.h
net.o: net.c net.h both.h

# this program needs over 7.5 meg RAM to run.
# ebac-api: EBaC for other programs (a CGI program; see api.c): the same
# source as bible, with its own main() and the reference parser.
APISRC= api.c refparse.c bible.c file.c userint.c process.c curses.c utf8.c
# (It never draws on a terminal, so it is built without ncurses: curses.c's
# XTERM_BUILTIN stands in, as in bible-xterm, below.)
ebac-api: $(APISRC) bible.h both.h screen.h utf8.h refparse.h version.stamp
	$(CC) $(CPPFLAGS) $(CFLAGS) -Wno-unused-function -DXTERM_BUILTIN $(VERSION_FLAGS) -DEBAC_API $(LDFLAGS) -o ebac-api $(APISRC)

# bible-xterm: the program for a terminal known to be xterm, without
# ncurses: curses.c's XTERM_BUILTIN gives it xterm's few capabilities. For
# ttyd's web page (xterm.js), in the Docker image and the Home Assistant
# app, as in a web browser (web/README.md); a terminal of any other kind,
# or of a kind not known in advance, needs bible, with ncurses.
XTERMSRC= bible.c file.c userint.c process.c curses.c utf8.c $(IMPORTSRC)
bible-xterm: $(XTERMSRC) gutenberg.c wayback.c acrostic.c speakers.c bible.h both.h screen.h utf8.h version.stamp
	$(CC) $(CPPFLAGS) $(CFLAGS) -DXTERM_BUILTIN $(VERSION_FLAGS) $(LDFLAGS) -o bible-xterm $(XTERMSRC)

index: index.c utf8.c utf8.h both.h
	$(CC) $(CPPFLAGS) $(CFLAGS) $(LDFLAGS) $(OD)index index.c utf8.c

# splits an archive across multiple floppy disks
split: split.c
	$(CC) $(CFLAGS) $(OD)split split.c
splitmsdos: splitmsdos.c
	$(CC) $(CFLAGS) $(OD)splitmsdos splitmsdos.c
splitmm1: splitmm1.c
	$(CC) $(CFLAGS) $(OD)splitmm1 splitmm1.c
lab: lab.c
	$(CC) $(CFLAGS) $(OD)lab lab.c

# counts line lengths.
llength: llength.c
	$(CC) $(CFLAGS) $(OD)llength llength.c

# count number of verses in entire Bible.
verses: verses.c
	$(CC) $(CFLAGS) $(OD)verses verses.c

# Test: build the program twice, once with NORAMDISK (results kept in
# memory) and once with RAMDISK (results kept in temporary files), and
# check that both produce byte-for-byte identical screens for a set of
# scripted sessions. Any change to the code must keep them identical. Then
# the same for the build without ncurses (XTERM_BUILTIN, as bible-xterm),
# against the first, but the Information screen's terminal library.
# Then that a book's whole name chooses it, though other names begin so
# (tests/booknames.py), in both builds and ebac-api; and that a translation
# added or removed by another EBaC, or by voice, while one runs, neither
# leaves C's list out of date nor stops it (tests/otherebac.py); and that
# the Gutenberg importer's "numbered" format lays out two made-up texts as
# expected (tests/numbered.py), and its "prose" format a made-up novel
# (tests/prose.py); and that the importer of texts from the
# Wayback Machine adds made-up wiki pages a part at a time, as expected
# (tests/wayback.py). Needs Python 3. For memory checking as well, run:
#   make test TESTSAN="-fsanitize=address,undefined"
TESTCFLAGS= -O1 -g -Wall -Wextra -DUNIXV $(TESTSAN)
TESTSRC= bible.c file.c userint.c process.c curses.c utf8.c $(IMPORTSRC)
# The test also checks that every folder is mentioned in 'trans'.
test: $(TESTSRC) gutenberg.c wayback.c acrostic.c speakers.c bible.h both.h screen.h utf8.h tests/acrostic.py tests/sidebyside.py tests/booknames.py tests/otherebac.py tests/numbered.py tests/prose.py tests/wayback.py indexes ebac-api
	sh translations.sh check --strict
	rm -rf tests/build
	mkdir -p tests/build/noramdisk tests/build/ramdisk
	$(CC) $(TESTCFLAGS) $(NCURSES_CFLAGS) $(VERSION_FLAGS) -DNORAMDISK -o tests/build/noramdisk/bible $(TESTSRC) $(LIBS)
	$(CC) $(TESTCFLAGS) $(NCURSES_CFLAGS) $(VERSION_FLAGS) -DRAMDISK -o tests/build/ramdisk/bible $(TESTSRC) $(LIBS)
	python3 tests/sidebyside.py tests/build/noramdisk/bible tests/build/ramdisk/bible
	mkdir -p tests/build/xterm
	$(CC) $(TESTCFLAGS) -DXTERM_BUILTIN $(VERSION_FLAGS) -DNORAMDISK -o tests/build/xterm/bible $(TESTSRC)
	python3 tests/sidebyside.py tests/build/noramdisk/bible tests/build/xterm/bible
	python3 tests/booknames.py tests/build/noramdisk/bible tests/build/ramdisk/bible ebac-api index
	python3 tests/otherebac.py tests/build/noramdisk/bible tests/build/ramdisk/bible
	python3 tests/acrostic.py tests/build/xterm/bible
	python3 tests/numbered.py tests/build/noramdisk/bible
	python3 tests/numbered.py tests/build/ramdisk/bible
	python3 tests/prose.py tests/build/noramdisk/bible ebac-api
	python3 tests/prose.py tests/build/ramdisk/bible ebac-api
	python3 tests/wayback.py tests/build/noramdisk/bible
	python3 tests/wayback.py tests/build/ramdisk/bible

# The passage screen's keys (n p . , f b) from every screen of a made-up
# translation with verses taller than the screen, at a phone's size and at
# 80 columns: each must move, as it should, but at the first or last verse
# (tests/navigation/check.py). Slow: about ten minutes.
navtest: bible index tests/navigation/gen.py tests/navigation/nav.py tests/navigation/check.py tests/navigation/screen.py
	rm -rf tests/build/nav
	mkdir -p tests/build/nav
	cd tests/build/nav && python3 ../../navigation/gen.py . && (cd TT && ../../../../index -y > /dev/null)
	cd tests/build/nav && python3 ../../navigation/check.py 25 52 ../../../bible
	cd tests/build/nav && python3 ../../navigation/check.py 24 80 ../../../bible

# The Tandy CoCo 3 (OS-9 6809): the source converted to K&R C, with the
# text and the concordance index (which the CoCo can't build itself), in
# coco/build/ebac-coco.tar, and coco/build/ebac-coco.dsk, an OS-9 disk
# image, if ToolShed's "os9" program is installed. See coco/mkcoco.sh.
coco: indexes coco/mkcoco.sh coco/splitdefs.awk coco/ansi2knr.c coco/makefile
	mkdir -p coco/build
	CC="$(CC)" EBAC_COMMIT="$(EBAC_COMMIT)" sh coco/mkcoco.sh coco/build

#remove binaries and object files. (The .dat index files are kept.)
clean:
	rm -f index bible split splitmsdos splitmm1 lab llength verses *.o
	rm -f version.stamp
	rm -rf tests/build coco/build

# version.stamp holds the version flags last compiled into userint.o, and
# changes only when they do, so that a new commit rebuilds userint.o (and
# nothing else, and a "make" with nothing new to do still does nothing).
version.stamp: FORCE
	@echo '$(VERSION_FLAGS)' > version.stamp.new; \
	if cmp -s version.stamp.new version.stamp; then rm -f version.stamp.new; \
	else mv version.stamp.new version.stamp; fi
FORCE:

.PHONY: all indexes test navtest clean coco FORCE

file.o: bible.h screen.h both.h utf8.h
userint.o: userint.c bible.h screen.h both.h version.stamp utf8.h
	$(CC) $(CPPFLAGS) $(CFLAGS) $(VERSION_FLAGS) -c userint.c
curses.o: curses.c screen.h both.h
	$(CC) $(CPPFLAGS) $(CFLAGS) $(NCURSES_CFLAGS) -c curses.c
cure.o: screen.h
utf8.o: utf8.c utf8.h both.h
bible.o: bible.h both.h utf8.h
process.o: bible.h screen.h both.h utf8.h

#End of Makefile
