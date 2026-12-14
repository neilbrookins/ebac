/*
** wayback.c -- add a text from the Wayback Machine (EBaC's W, under A; and
** bible --import wayback): a translation once on a web site now gone, as
** the Internet Archive keeps it (web.archive.org). Included in import.c,
** after gutenberg.c, whose helpers it shares (gb_s(), gb_plain(), the
** lists, gb_via() for the relay).
**
** The designer, December 13, 2026: the LOLCat Bible Translation Project
** first (lolcatbible.com, a wiki, 2007-2010, its text under the GNU Free
** Documentation License 1.2), as one translation; W, "Wayback Machine",
** so that others can follow. Its chapters are pages, one a chapter, and
** the archive answers slowly, and asks to be asked slowly (it refuses
** connections, for a minute or so, from one that asks too often): the
** whole is about 1,200 pages, an hour and more. So a text is added a part
** at a time, as its reader chooses: a sample (four chapters, under a
** minute), the books or chapters typed ("genesis, psalms 23, john 1-3"),
** or all the rest, each time adding to what was added before; and a
** download stopped part way (the page closed, the Internet gone) goes on
** from where it was, the next time.
**
** From the start, the translation has every book and chapter of the AV's
** (EBaC's own: its chapters, and each chapter's verses), so that every
** reference finds its place: a chapter not yet downloaded, or one the wiki
** never translated (the designer: a placeholder, for one who may add to it
** some day), is its verses, empty. In the translation's folder:
**
**   wayback          what it is: the text's key, and the license agreed to
**   pages/NAME       each page downloaded, as the lines of its chapter
**   pages.list       each page's state: "text", "empty" (on the wiki, but
**                    untranslated), "unsaved" (the archive has no good copy)
**
** What is kept of a page (the designer: everything that is text, notes too;
** pictures aren't): each verse, by the number the wiki gives it (its own
** <span id="N">); a heading (h2-h6) before a chapter's first verse, part
** of its verse 0, and one between verses, a heading of the verse after it
** ("= ", see "Notes" in readme.architecture); a picture's caption, and any
** other text (an audio version's credit), a note ("- ") on the verse before
** it, or part of verse 0 before the first. Left out: the wiki's own frame
** (its side box of books, its previous and next chapter links, its menus).
**
** The archive keeps copies of a page from many days. Those after the site
** broke (2018 on) are its errors, and one, Genesis 1's of 2019, isn't the
** wiki's at all (a "PHP Mailer" page, put there by whoever broke in). So a
** copy is taken only if it is the wiki's own page, by its title and its
** license line; the one nearest a year when the site was well first, else
** the newest good one the archive lists.
*/

/*
** The texts: a line per text (its key, short name, format, title, language);
** then what it needs:
**   site     the address of a page, but its name
**   page     how a page's <title> ends: whether a copy is the site's own
**   license  the license the text is under, as each page says it
**   credit   whose it is
**   year     copies from this year first, and before it (the site well)
**   sample   a chapter, for the sample (four, at most)
**   book     its name, as EBaC shows it; and the start of its chapters'
**            page names ("Psalm" for "Psalm_23")
** Its books are the AV's, in order: as many, with as many chapters.
*/
static const char wb_builtin[] =
"lolcat\tLOLCAT-WB\tmediawiki\tThe LOLCat Bible Translation Project\ten\n"
"site\thttp://www.lolcatbible.com/index.php?title=\n"
"page\t - LOLCat Bible Translation Project</title>\n"
"license\tGNU Free Documentation License 1.2\n"
"credit\tThe LOLCat Bible Translation Project's writers, lolcatbible.com (2007-2010; Martin Grondin)\n"
"year\t2017\n"
"sample\tGenesis 1\n"
"sample\tPsalms 23\n"
"sample\tJohn 3\n"
"sample\t1 Corinthians 13\n"
"book\tGenesis\tGenesis\n"
"book\tExodus\tExodus\n"
"book\tLeviticus\tLeviticus\n"
"book\tNumbers\tNumbers\n"
"book\tDeuteronomy\tDeuteronomy\n"
"book\tJoshua\tJoshua\n"
"book\tJudges\tJudges\n"
"book\tRuth\tRuth\n"
"book\t1 Samuel\t1_Samuel\n"
"book\t2 Samuel\t2_Samuel\n"
"book\t1 Kings\t1_Kings\n"
"book\t2 Kings\t2_Kings\n"
"book\t1 Chronicles\t1_Chronicles\n"
"book\t2 Chronicles\t2_Chronicles\n"
"book\tEzra\tEzra\n"
"book\tNehemiah\tNehemiah\n"
"book\tEsther\tEsther\n"
"book\tJob\tJob\n"
"book\tPsalms\tPsalm\n"
"book\tProverbs\tProverbs\n"
"book\tEcclesiastes\tEcclesiastes\n"
"book\tSong of Solomon\tSong_of_Solomon\n"
"book\tIsaiah\tIsaiah\n"
"book\tJeremiah\tJeremiah\n"
"book\tLamentations\tLamentations\n"
"book\tEzekiel\tEzekiel\n"
"book\tDaniel\tDaniel\n"
"book\tHosea\tHosea\n"
"book\tJoel\tJoel\n"
"book\tAmos\tAmos\n"
"book\tObadiah\tObadiah\n"
"book\tJonah\tJonah\n"
"book\tMicah\tMicah\n"
"book\tNahum\tNahum\n"
"book\tHabakkuk\tHabakkuk\n"
"book\tZephaniah\tZephaniah\n"
"book\tHaggai\tHaggai\n"
"book\tZechariah\tZechariah\n"
"book\tMalachi\tMalachi\n"
"book\tMatthew\tMatthew\n"
"book\tMark\tMark\n"
"book\tLuke\tLuke\n"
"book\tJohn\tJohn\n"
"book\tActs\tActs\n"
"book\tRomans\tRomans\n"
"book\t1 Corinthians\t1_Corinthians\n"
"book\t2 Corinthians\t2_Corinthians\n"
"book\tGalatians\tGalatians\n"
"book\tEphesians\tEphesians\n"
"book\tPhilippians\tPhilippians\n"
"book\tColossians\tColossians\n"
"book\t1 Thessalonians\t1_Thessalonians\n"
"book\t2 Thessalonians\t2_Thessalonians\n"
"book\t1 Timothy\t1_Timothy\n"
"book\t2 Timothy\t2_Timothy\n"
"book\tTitus\tTitus\n"
"book\tPhilemon\tPhilemon\n"
"book\tHebrews\tHebrews\n"
"book\tJames\tJames\n"
"book\t1 Peter\t1_Peter\n"
"book\t2 Peter\t2_Peter\n"
"book\t1 John\t1_John\n"
"book\t2 John\t2_John\n"
"book\t3 John\t3_John\n"
"book\tJude\tJude\n"
"book\tRevelation\tRevelation\n";

#define WB_BOOKS 80
#define WB_PACE 4000            /* milliseconds between the archive's pages */
#define WB_WAIT 60000           /* after it refuses: a minute */
#define WB_TRIES 5              /* then given up, for now */
#define WB_COPIES 6             /* a page's copies tried, at most */
#define WB_SECONDS 6            /* a page, about, for what is said of time */

static struct
{
        char key[64], name[128], title[512], lang[32];
        char site[512], page_end[256], license[512], credit[512], year[16];
        char *sample[8];
        int nsample;
        char *book[WB_BOOKS], *prefix[WB_BOOKS];
        int nbooks;
        int chapters[WB_BOOKS];         /* the AV's */
        int *verses[WB_BOOKS];          /* each chapter's, the AV's */
} wb;

static char *wb_known_extra = NULL;     /* --known FILE (tests) */
static const char *wb_from = "";        /* --from DIR: pages from DIR/NAME.html */
static long wb_pace = WB_PACE;
static double wb_last = -1e18;          /* when the archive was last asked */
static double wb_clock = 0;             /* (milliseconds, as paced) */
static char wb_start_with[MAX_START];

/* ---------------------------------------------------------------- the list */

static const char *wb_known_now(void)
{
        return (wb_known_extra != NULL ? wb_known_extra : wb_builtin);
}

/* the i'th text's first line, as fields (5); FALSE after the last */
static int wb_text_line(int i, char **f)
{
        const char *p = wb_known_now(), *e;
        int k = -1, n;

        for (; *p != '\0'; p = e + 1)
        {
                e = strchr(p, '\n');
                if (e == NULL)
                        e = p + strlen(p);
                if (strncmp(p, "site\t", 5) != 0 && strncmp(p, "page\t", 5) != 0 &&
                    strncmp(p, "license\t", 8) != 0 && strncmp(p, "credit\t", 7) != 0 &&
                    strncmp(p, "year\t", 5) != 0 && strncmp(p, "sample\t", 7) != 0 &&
                    strncmp(p, "book\t", 5) != 0 && e > p && ++k == i)
                {
                        char *line = gb_n(p, (size_t) (e - p)), *q = line;

                        for (n = 0; n < 5; n++)
                        {
                                f[n] = q;
                                if ((q = strchr(q, '\t')) == NULL)
                                        break;
                                *q++ = '\0';
                        }
                        for (n++; n < 5; n++)
                                f[n] = (char *) "";
                        return (TRUE);
                }
                if (*e == '\0')
                        break;
        }
        return (FALSE);
}

/* the text KEY (or its short name), read into wb: FALSE if it isn't one */
static int wb_read(const char *key)
{
        const char *p = wb_known_now(), *e;
        int in = FALSE, found = FALSE;
        char *line, *t1, *t2;

        memset(&wb, 0, sizeof(wb));
        for (; *p != '\0'; p = e + 1)
        {
                e = strchr(p, '\n');
                if (e == NULL)
                        e = p + strlen(p);
                line = gb_n(p, (size_t) (e - p));
                t1 = strchr(line, '\t');
                t2 = t1 != NULL ? strchr(t1 + 1, '\t') : NULL;
                if (t1 != NULL)
                        *t1++ = '\0';
                if (t2 != NULL)
                        *t2++ = '\0';
                if (strcmp(line, "site") == 0 || strcmp(line, "page") == 0 ||
                    strcmp(line, "license") == 0 || strcmp(line, "credit") == 0 ||
                    strcmp(line, "year") == 0 || strcmp(line, "sample") == 0 ||
                    strcmp(line, "book") == 0)
                {
                        if (!in || t1 == NULL)
                                ;
                        else if (strcmp(line, "site") == 0)
                                sprintf(wb.site, "%.500s", t1);
                        else if (strcmp(line, "page") == 0)
                                sprintf(wb.page_end, "%.250s", t1);
                        else if (strcmp(line, "license") == 0)
                                sprintf(wb.license, "%.500s", t1);
                        else if (strcmp(line, "credit") == 0)
                                sprintf(wb.credit, "%.500s", t1);
                        else if (strcmp(line, "year") == 0)
                                sprintf(wb.year, "%.10s", t1);
                        else if (strcmp(line, "sample") == 0 && wb.nsample < 8)
                                wb.sample[wb.nsample++] = t1;
                        else if (strcmp(line, "book") == 0 && t2 != NULL && wb.nbooks < WB_BOOKS)
                        {
                                wb.book[wb.nbooks] = t1;
                                wb.prefix[wb.nbooks++] = t2;
                        }
                }
                else if (e > p)
                {
                        if (found)
                                break;
                        in = FALSE;
                        if (t1 != NULL && (strcmp(line, key) == 0 || strcmp(t1, key) == 0))
                        {
                                char *f[3];
                                int n;

                                in = found = TRUE;
                                sprintf(wb.key, "%.60s", line);
                                sprintf(wb.name, "%.120s", t1);
                                /* (the rest: format, title, language) */
                                f[0] = t2 != NULL ? t2 : (char *) "";
                                for (n = 1; n < 3; n++)
                                {
                                        char *q = strchr(f[n - 1], '\t');

                                        if (q != NULL)
                                                *q++ = '\0';
                                        f[n] = q != NULL ? q : (char *) "";
                                }
                                sprintf(wb.title, "%.500s", f[1]);
                                sprintf(wb.lang, "%.30s", f[2]);
                        }
                }
                if (*e == '\0')
                        break;
        }
        return (found);
}

/* --known FILE: its lines, before the built-in list */
static int wb_read_known(const char *path)
{
        FILE *f;
        Str all = { NULL, 0, 0 };
        char buf[4096];
        size_t n;

        if ((f = fopen(path, "r")) == NULL)
        {
                fprintf(stderr, "bible --import wayback: can't read %s\n", path);
                return (-1);
        }
        while ((n = fread(buf, 1, sizeof(buf), f)) > 0)
                str_add(&all, buf, n);
        fclose(f);
        str_add(&all, "", 0);
        if (all.len > 0 && all.s[all.len - 1] != '\n')
                str_adds(&all, "\n");
        str_adds(&all, wb_builtin);
        free(wb_known_extra);
        wb_known_extra = all.s;
        return (0);
}

/* The AV's books, their chapters and each chapter's verses (EBaC's own: it
   is always there), into wb: 0, or -1 */
static int wb_versification(void)
{
        char path[1300], file[256];
        static char line[LINE];
        FILE *list, *f;
        int b = 0, c, v, i;

        sprintf(path, "%s/AV/booklist", here);
        if ((list = fopen(path, "r")) == NULL)
        {
                strcpy(problem, "EBaC's own AV isn't there, to take its chapters and verses from");
                return (-1);
        }
        while (b < wb.nbooks && read_line(list, line, sizeof(line)))
        {
                sprintf(file, "%.250s", gb_trim(line));
                if (file[0] == '\0')
                        continue;
                sprintf(path, "%s/AV/%s", here, file);
                wb.verses[b] = (int *) calloc(200, sizeof(int));
                wb.chapters[b] = 0;
                if ((f = fopen(path, "r")) != NULL)
                {
                        while (read_line(f, line, sizeof(line)))
                                if (isdigit(UCHAR(line[0])) && sscanf(line, "%d:%d", &c, &v) == 2 &&
                                    c >= 1 && c < 200)
                                {
                                        if (c > wb.chapters[b])
                                                wb.chapters[b] = c;
                                        if (v > wb.verses[b][c])
                                                wb.verses[b][c] = v;
                                }
                        fclose(f);
                }
                b++;
        }
        fclose(list);
        for (i = 0; i < wb.nbooks; i++)
                if (i >= b || wb.chapters[i] == 0)
                {
                        sprintf(problem, "the AV has no chapters for %.100s", wb.book[i]);
                        return (-1);
                }
        return (0);
}

/* a chapter's page name: "Psalm_23" */
static char *wb_page(int b, int c)
{
        char n[32];

        sprintf(n, "_%d", c);
        return (gb_cat(wb.prefix[b], n));
}

/* ---------------------------------------------------- what has been added */

/* the translation's folder, and a file in it */
static char *wb_folder(void)
{
        return (gb_cat3(here, "/", wb.name));
}

static char *wb_path(const char *file)
{
        return (gb_cat3(wb_folder(), "/", file));
}

/* a page's state, from pages.list: "text", "empty", "unsaved"; or "" (not
   yet downloaded) */
static GbList wb_states, wb_state_names;

/* (a string not let go of with the rest: gb_free(), wb_release()) */
static char *wb_dup(const char *s)
{
        char *t = (char *) malloc(strlen(s) + 1);

        strcpy(t, s);
        return (t);
}

static void wb_read_states(void)
{
        static char line[LINE];
        FILE *f;
        char *t;

        wb_states.n = wb_state_names.n = 0;
        if ((f = fopen(wb_path("pages.list"), "r")) == NULL)
                return;
        while (read_line(f, line, sizeof(line)))
                if ((t = strchr(line, '\t')) != NULL)
                {
                        *t++ = '\0';
                        t[strcspn(t, "\t")] = '\0';
                        gb_push(&wb_state_names, wb_dup(line));
                        gb_push(&wb_states, wb_dup(t));
                }
        fclose(f);
}

static const char *wb_state(const char *page)
{
        long i;

        for (i = wb_state_names.n; i >= 1; i--)
                if (strcmp(gb_at(&wb_state_names, i), page) == 0)
                        return (gb_at(&wb_states, i));
        return ("");
}

/* (each page's state as it is known: kept at once, so a download stopped
   part way goes on from there) */
static void wb_set_state(const char *page, const char *state, const char *copy)
{
        FILE *f;

        if ((f = fopen(wb_path("pages.list"), "a")) != NULL)
        {
                fprintf(f, "%s\t%s\t%s\n", page, state, copy);
                fclose(f);
        }
        gb_push(&wb_state_names, wb_dup(page));
        gb_push(&wb_states, wb_dup(state));
}

/* how many chapters, and of them how many downloaded, untranslated and
   unsaved */
static void wb_counts(long *all, long *done, long *empty, long *unsaved)
{
        int b, c;
        const char *s;

        *all = *done = *empty = *unsaved = 0;
        for (b = 0; b < wb.nbooks; b++)
                for (c = 1; c <= wb.chapters[b]; c++)
                {
                        (*all)++;
                        s = wb_state(wb_page(b, c));
                        if (s[0] != '\0')
                                (*done)++;
                        if (strcmp(s, "empty") == 0)
                                (*empty)++;
                        if (strcmp(s, "unsaved") == 0)
                                (*unsaved)++;
                }
}

/* added from the Wayback Machine: its folder has the file "wayback" */
static int wb_has_mark(const char *name)
{
        char path[1300];

        sprintf(path, "%s/%.200s/wayback", here, name);
        return (exists(path));
}

/* ------------------------------------------------------- reading a page */

/* &amp; and the rest, as UTF-8 */
static char *wb_entities(const char *s)
{
        char *t = (char *) malloc(strlen(s) * 4 + 1), *w = t;
        const char *e;
        long u;

        while (*s != '\0')
        {
                if (*s == '&' && (e = strchr(s, ';')) != NULL && e - s <= 10)
                {
                        u = -1;
                        if (s[1] == '#')
                                u = (s[2] == 'x' || s[2] == 'X') ? strtol(s + 3, NULL, 16) : strtol(s + 2, NULL, 10);
                        else if (strncmp(s, "&amp;", 5) == 0)
                                u = '&';
                        else if (strncmp(s, "&lt;", 4) == 0)
                                u = '<';
                        else if (strncmp(s, "&gt;", 4) == 0)
                                u = '>';
                        else if (strncmp(s, "&quot;", 6) == 0)
                                u = '"';
                        else if (strncmp(s, "&apos;", 6) == 0)
                                u = '\'';
                        else if (strncmp(s, "&nbsp;", 6) == 0)
                                u = ' ';
                        if (u > 0 && u < 0x110000)
                        {
                                if (u < 0x80)
                                        *w++ = (char) u;
                                else if (u < 0x800)
                                {
                                        *w++ = (char) (0xC0 | (u >> 6));
                                        *w++ = (char) (0x80 | (u & 0x3F));
                                }
                                else if (u < 0x10000)
                                {
                                        *w++ = (char) (0xE0 | (u >> 12));
                                        *w++ = (char) (0x80 | ((u >> 6) & 0x3F));
                                        *w++ = (char) (0x80 | (u & 0x3F));
                                }
                                else
                                {
                                        *w++ = (char) (0xF0 | (u >> 18));
                                        *w++ = (char) (0x80 | ((u >> 12) & 0x3F));
                                        *w++ = (char) (0x80 | ((u >> 6) & 0x3F));
                                        *w++ = (char) (0x80 | (u & 0x3F));
                                }
                                s = e + 1;
                                continue;
                        }
                }
                *w++ = *s++;
        }
        *w = '\0';
        return (gb_keep(t));
}

/* a page's text, plain: its entities as characters, its line breaks as
   spaces (HTML's are), white space as single spaces */
static char *wb_text(const char *s)
{
        char *t = wb_entities(s), *p;

        for (p = t; *p != '\0'; p++)
                if (*p == '\n')
                        *p = ' ';
        return (gb_plain(t));
}

/* a page's tag at s ("<span id=\"3\">"): its name, lower case ("span",
   "/span"), into name; its length */
static size_t wb_tag(const char *s, char *name, int size)
{
        const char *e = strchr(s, '>');
        int n = 0;

        s++;
        while ((isalnum(UCHAR(*s)) || *s == '/' || *s == '!') && n < size - 1)
                name[n++] = (char) tolower(UCHAR(*s++));
        name[n] = '\0';
        return (e != NULL ? (size_t) (e - (s - n - 1)) + 1 : strlen(s - n - 1));
}

/* an attribute's value within a tag: class="x" */
static int wb_attr(const char *tag, size_t len, const char *attr, char *value, int size)
{
        char *t = gb_n(tag, len), *p, pat[64];
        int n = 0;

        sprintf(pat, " %.40s=\"", attr);
        if ((p = strstr(t, pat)) == NULL)
        {
                sprintf(pat, " %.40s='", attr);
                if ((p = strstr(t, pat)) == NULL)
                        return (FALSE);
        }
        p += strlen(pat);
        while (*p != '\0' && *p != '"' && *p != '\'' && n < size - 1)
                value[n++] = *p++;
        value[n] = '\0';
        return (TRUE);
}

/* s, from <tag to its matching </tag>, past it (one of a kind, nested) */
static const char *wb_skip(const char *s, const char *kind)
{
        char name[32], close[40];
        int depth = 0;
        size_t len;

        sprintf(close, "/%.30s", kind);
        while (*s != '\0')
        {
                if (*s == '<')
                {
                        len = wb_tag(s, name, sizeof(name));
                        if (strcmp(name, kind) == 0)
                                depth++;
                        else if (strcmp(name, close) == 0 && --depth <= 0)
                                return (s + len);
                        s += len;
                }
                else
                        s++;
        }
        return (s);
}

/*
** A chapter's page, as its lines ("[c:v] text"), into out: its verses, by
** the numbers the wiki gives them; its headings and notes (see the top).
** Returns how many verses had words.
*/
typedef struct
{
        int v;                  /* its number */
        char *lead, *text, *notes;
} WbVerse;

static WbVerse wb_v[400];
static int wb_nv;
static char *wb_v0;

static void wb_part(char **s, int kind, const char *t)
{
        const char *mark = kind == '=' ? "= " : kind == '-' ? "- " : "";

        if (t[0] == '\0')
                return;
        if ((*s)[0] == '\0')
                *s = kind == 0 ? gb_s(t) : gb_cat3("\t", mark, t);
        else
                *s = gb_cat3(*s, " \t ", gb_cat(mark, t));
}

/* text not in a verse, done: as the last verse's note, or verse 0's */
static void wb_loose(Str *loose)
{
        char *t;

        if (loose->len == 0)
                return;
        str_add(loose, "", 0);
        t = wb_text(loose->s);
        loose->len = 0;
        if (t[0] == '\0')
                return;
        if (wb_nv > 0)
                wb_part(&wb_v[wb_nv - 1].notes, '-', t);
        else
                wb_part(&wb_v0, '-', t);
}

static int wb_chapter_lines(const char *html, int c, int verses, FILE *out)
{
        const char *s, *e, *p;
        char name[32], value[128], *pending_lead = gb_s("");
        Str loose = { NULL, 0, 0 }, text = { NULL, 0, 0 };
        int in_verse = 0, skip_number = FALSE, in_heading = FALSE, worded = 0, i, v, last;
        size_t len;

        wb_nv = 0;
        wb_v0 = gb_s("");
        if ((s = strstr(html, "<!-- start content -->")) == NULL)
                return (-1);
        if ((e = strstr(s, "<!-- NewPP")) == NULL && (e = strstr(s, "<div class=\"printfooter\"")) == NULL)
                e = s + strlen(s);
        s = gb_n(s, (size_t) (e - s));
        for (p = s; *p != '\0'; )
        {
                if (*p != '<')
                {
                        Str *to = in_verse || in_heading ? &text : &loose;

                        len = strcspn(p, "<");
                        if (!skip_number)
                                str_add(to, p, len);
                        p += len;
                        continue;
                }
                len = wb_tag(p, name, sizeof(name));
                /* (the wiki's own frame, and what isn't text, left out) */
                if (strcmp(name, "!--") == 0)
                {
                        const char *q = strstr(p, "-->");

                        p = q != NULL ? q + 3 : p + strlen(p);
                        continue;
                }
                if (strcmp(name, "script") == 0 || strcmp(name, "style") == 0)
                {
                        p = wb_skip(p, name);
                        continue;
                }
                if (strcmp(name, "table") == 0)
                {
                        const char *end = wb_skip(p, "table");
                        char *t = gb_n(p, (size_t) (end - p));

                        /* (its side box of books; its chapters' previous and
                           next) */
                        if (strstr(t, "class=\"infobox\"") != NULL || strstr(t, "class=\"summary\"") != NULL)
                        {
                                p = end;
                                continue;
                        }
                }
                if (strcmp(name, "div") == 0 && wb_attr(p, len, "class", value, sizeof(value)) &&
                    strcmp(value, "magnify") == 0)
                {
                        p = wb_skip(p, "div");
                        continue;
                }
                /* a verse: <span id="N"> (or "N-M"), its number a link */
                if (strcmp(name, "span") == 0 && !in_verse && !in_heading &&
                    wb_attr(p, len, "id", value, sizeof(value)) && isdigit(UCHAR(value[0])))
                {
                        wb_loose(&loose);
                        in_verse = 1;
                        skip_number = FALSE;
                        text.len = 0;
                        if (wb_nv < 399)
                        {
                                wb_v[wb_nv].v = atoi(value);
                                wb_v[wb_nv].lead = pending_lead;
                                wb_v[wb_nv].text = wb_v[wb_nv].notes = gb_s("");
                                pending_lead = gb_s("");
                                wb_nv++;
                        }
                        p += len;
                        /* (its number, the link next: not its words) */
                        while (*p == ' ' || *p == '\n')
                                p++;
                        if (strncmp(p, "<a href=\"#", 10) == 0)
                                skip_number = TRUE;
                        continue;
                }
                if (in_verse)
                {
                        if (strcmp(name, "span") == 0)
                                in_verse++;
                        else if (strcmp(name, "/span") == 0 && --in_verse == 0)
                        {
                                str_add(&text, "", 0);
                                wb_v[wb_nv - 1].text = wb_text(text.s);
                                text.len = 0;
                        }
                        else if (strcmp(name, "/a") == 0 && skip_number)
                                skip_number = FALSE;
                        else if (strcmp(name, "br") == 0)
                                str_add(&text, " ", 1);
                        p += len;
                        continue;
                }
                if (name[0] == 'h' && name[1] >= '1' && name[1] <= '6' && name[2] == '\0')
                {
                        wb_loose(&loose);
                        in_heading = TRUE;
                        text.len = 0;
                        p += len;
                        continue;
                }
                if (in_heading && name[0] == '/' && name[1] == 'h' && name[2] >= '1' && name[2] <= '6')
                {
                        char *h;

                        in_heading = FALSE;
                        str_add(&text, "", 0);
                        h = wb_text(text.s);
                        text.len = 0;
                        if (wb_nv == 0)
                                wb_part(&wb_v0, 0, h);
                        else
                                wb_part(&pending_lead, '=', h);
                        p += len;
                        continue;
                }
                /* (a block's end: the text before it, a note) */
                if (strcmp(name, "/p") == 0 || strcmp(name, "/div") == 0 || strcmp(name, "/li") == 0 ||
                    strcmp(name, "/dd") == 0 || strcmp(name, "/dt") == 0 || strcmp(name, "/tr") == 0 ||
                    strcmp(name, "/td") == 0 || strcmp(name, "/th") == 0 || strcmp(name, "br") == 0 ||
                    strcmp(name, "/table") == 0 || strcmp(name, "/ul") == 0 || strcmp(name, "/ol") == 0)
                        wb_loose(&loose);
                p += len;
        }
        wb_loose(&loose);
        /* (a heading last, no verse after it: a note) */
        if (pending_lead[0] != '\0')
        {
                char *h = gb_plain(pending_lead + 3);   /* ("\t= ") */

                if (wb_nv > 0)
                        wb_part(&wb_v[wb_nv - 1].notes, '-', h);
                else
                        wb_part(&wb_v0, 0, h);
        }
        free(loose.s);
        free(text.s);
        /* Written: verse 0, if any; each verse by its number (the same again,
           or one before: more of the verse before); the numbers between,
           and on to the AV's last, empty */
        if (wb_v0[0] != '\0')
                fprintf(out, "[%d:0] %s\n", c, wb_v0);
        last = 0;
        for (i = 0; i < wb_nv; i++)
        {
                char *t = gb_s(""), *lead = wb_v[i].lead;

                v = wb_v[i].v;
                if (v <= last && i > 0)
                        v = last;       /* (written with the one before) */
                for (; last + 1 < v; last++)
                        fprintf(out, "[%d:%d]\n", c, last + 1);
                /* (its parts: headings, words, notes; and those of any after
                   it with the same number) */
                while (TRUE)
                {
                        if (lead[0] != '\0')
                                t = t[0] == '\0' ? gb_s(lead) : gb_cat3(t, " \t ", lead + 1);
                        if (wb_v[i].text[0] != '\0')
                        {
                                wb_part(&t, 0, wb_v[i].text);
                                worded++;
                        }
                        if (wb_v[i].notes[0] != '\0')
                                t = t[0] == '\0' ? gb_s(wb_v[i].notes)
                                                 : gb_cat3(t, " \t ", wb_v[i].notes + (wb_v[i].notes[0] == '\t'));
                        if (i + 1 < wb_nv && wb_v[i + 1].v <= v)
                        {
                                i++;
                                lead = wb_v[i].lead;
                                continue;
                        }
                        break;
                }
                fprintf(out, "[%d:%d]%s%s\n", c, v, t[0] == '\0' ? "" : " ", t);
                last = v;
        }
        for (; last < verses; last++)
                fprintf(out, "[%d:%d]\n", c, last + 1);
        return (worded);
}

/* ------------------------------------------------------ the archive */

/* the archive asked, at most every wb_pace milliseconds */
static void wb_paced(void)
{
        double wait = wb_last + (double) wb_pace - wb_clock;

        if (wait > 0)
        {
                net_pause((int) wait);
                wb_clock += wait;
        }
        wb_last = wb_clock;
}

/* url into path, paced; the archive refusing (it was asked too often), a
   minute's wait, and again: 0; 1 (it answered, but not with the file: a
   404); -1 (it doesn't answer, for now) */
static int wb_get(const char *url, const char *path)
{
        int tries;

        for (tries = 0; ; tries++)
        {
                wb_paced();
                if (net_get(gb_via(url), path) == 0)
                        return (0);
                /* (an answer without the file: 404, and the like) */
                if (strstr(net_problem, "(4") != NULL)
                        return (1);
                if (tries + 1 >= WB_TRIES)
                {
                        sprintf(problem, "the Internet Archive doesn't answer, for now (%.300s)", net_problem);
                        return (-1);
                }
                printf("\n(The Internet Archive asks to wait: again in a minute...)\n");
                fflush(stdout);
                net_pause(WB_WAIT);
                wb_clock += WB_WAIT;
        }
}

/* a file's contents (kept), or NULL */
static char *wb_slurp(const char *path)
{
        FILE *f;
        Str all = { NULL, 0, 0 };
        char buf[8192];
        size_t n;

        if ((f = fopen(path, "r")) == NULL)
                return (NULL);
        while ((n = fread(buf, 1, sizeof(buf), f)) > 0)
                str_add(&all, buf, n);
        fclose(f);
        str_add(&all, "", 0);
        return (gb_keep(all.s));
}

/* a copy of the page NAME, the site's own: its title, its license line,
   its content */
static int wb_good(const char *html, const char *page)
{
        char *title = gb_s(page), *p;

        if (html == NULL)
                return (FALSE);
        for (p = title; *p != '\0'; p++)
                if (*p == '_')
                        *p = ' ';
        return (strstr(html, gb_cat3("<title>", title, wb.page_end)) != NULL &&
                strstr(html, wb.license) != NULL && strstr(html, "<!-- start content -->") != NULL);
}

/* a %-encoded address, for the archive's list of copies */
static char *wb_encoded(const char *s)
{
        char *t = (char *) malloc(strlen(s) * 3 + 1), *w = t;

        for (; *s != '\0'; s++)
                if (isalnum(UCHAR(*s)) || strchr("-_.~", *s) != NULL)
                        *w++ = *s;
                else
                {
                        sprintf(w, "%%%02X", UCHAR(*s));
                        w += 3;
                }
        *w = '\0';
        return (gb_keep(t));
}

/*
** The page NAME, its good copy, into tmp/page: 0 (copy: which); 1 (the
** archive has no good copy); -1 (it doesn't answer, for now)
*/
static int wb_fetch(const char *page, char *copy, int size)
{
        char path[1200], list[1200], *url, *html;
        int k, r, n = 0;
        static char line[LINE];
        GbList stamps = { NULL, 0, 0 };
        FILE *f;

        sprintf(path, "%s/page", tmp);
        copy[0] = '\0';
        if (wb_from[0] != '\0')         /* (--from DIR, for tests) */
        {
                html = wb_slurp(gb_cat3(wb_from, "/", gb_cat(page, ".html")));
                if (!wb_good(html, page))
                        return (1);
                f = fopen(path, "w");
                if (f != NULL)
                {
                        fputs(html, f);
                        fclose(f);
                }
                sprintf(copy, "%.*s", size - 1, "--from");
                return (0);
        }
        /* the copy nearest the year the site was well */
        url = gb_cat3("https://web.archive.org/web/", wb.year, gb_cat3("id_/", wb.site, page));
        if ((r = wb_get(url, path)) < 0)
                return (-1);
        if (r == 0 && wb_good(wb_slurp(path), page))
        {
                sprintf(copy, "%.*s", size - 1, gb_cat("near ", wb.year));
                return (0);
        }
        /* else the archive's list of its copies, the newest good one before
           the year after it, else after */
        sprintf(list, "%s/copies", tmp);
        url = gb_cat3("https://web.archive.org/cdx/search/cdx?url=", wb_encoded(gb_cat(wb.site, page)),
                      "&fl=timestamp,statuscode&filter=statuscode:200&collapse=digest");
        if ((r = wb_get(url, list)) < 0)
                return (-1);
        if (r == 0 && (f = fopen(list, "r")) != NULL)
        {
                while (read_line(f, line, sizeof(line)))
                        if (isdigit(UCHAR(line[0])))
                                gb_push(&stamps, gb_n(line, strcspn(line, " ")));
                fclose(f);
        }
        for (k = stamps.n; k >= 1 && n < WB_COPIES; k--)
        {
                const char *ts = gb_at(&stamps, k);

                if (atoi(gb_n(ts, 4)) > atoi(wb.year))
                        continue;
                n++;
                url = gb_cat3("https://web.archive.org/web/", ts, gb_cat3("id_/", wb.site, page));
                if ((r = wb_get(url, path)) < 0)
                {
                        gb_list_free(&stamps);
                        return (-1);
                }
                if (r == 0 && wb_good(wb_slurp(path), page))
                {
                        sprintf(copy, "%.*s", size - 1, ts);
                        gb_list_free(&stamps);
                        return (0);
                }
        }
        for (k = stamps.n; k >= 1 && n < WB_COPIES; k--)
        {
                const char *ts = gb_at(&stamps, k);

                if (atoi(gb_n(ts, 4)) <= atoi(wb.year))
                        continue;
                n++;
                url = gb_cat3("https://web.archive.org/web/", ts, gb_cat3("id_/", wb.site, page));
                if ((r = wb_get(url, path)) < 0)
                {
                        gb_list_free(&stamps);
                        return (-1);
                }
                if (r == 0 && wb_good(wb_slurp(path), page))
                {
                        sprintf(copy, "%.*s", size - 1, ts);
                        gb_list_free(&stamps);
                        return (0);
                }
        }
        gb_list_free(&stamps);
        return (1);
}

/* ------------------------------------------------- the chapters wanted */

/* a book's name as typed, its number (0 on), or -1; ambiguous: -2 */
static int wb_book_named(const char *typed)
{
        char want[256], have[256];
        int b, found = -1, count = 0;
        const char *p;
        int n;

        for (n = 0, p = typed; *p != '\0' && n < 255; p++)
                if (isalnum(UCHAR(*p)))
                        want[n++] = (char) tolower(UCHAR(*p));
        want[n] = '\0';
        if (n == 0)
                return (-1);
        for (b = 0; b < wb.nbooks; b++)
        {
                for (n = 0, p = wb.book[b]; *p != '\0' && n < 255; p++)
                        if (isalnum(UCHAR(*p)))
                                have[n++] = (char) tolower(UCHAR(*p));
                have[n] = '\0';
                if (strcmp(have, want) == 0)
                        return (b);
                if (strncmp(have, want, strlen(want)) == 0)
                {
                        found = b;
                        count++;
                }
        }
        return (count > 1 ? -2 : found);
}

/*
** what (books or chapters, "genesis, psalms 23, john 1-3", or "sample", or
** "all") as the pages wanted, not yet downloaded, into pages: 0, or -1
** (problem says what wasn't understood)
*/
static int wb_wanted(const char *what, GbList *pages)
{
        char *all = gb_s(what), *item, *next, *p, *num;
        int b, c, from, to, k;

        pages->n = 0;
        if (strcmp(gb_trim(all), "all") == 0)
        {
                for (b = 0; b < wb.nbooks; b++)
                        for (c = 1; c <= wb.chapters[b]; c++)
                                if (wb_state(wb_page(b, c))[0] == '\0')
                                        gb_push(pages, wb_page(b, c));
                return (0);
        }
        if (strcmp(gb_trim(all), "sample") == 0)
        {
                all = gb_s("");
                for (k = 0; k < wb.nsample; k++)
                        all = gb_cat3(all, k > 0 ? "," : "", wb.sample[k]);
        }
        for (item = all; item != NULL; item = next)
        {
                next = strpbrk(item, ",;");
                if (next != NULL)
                        *next++ = '\0';
                item = gb_trim(item);
                if (item[0] == '\0')
                        continue;
                /* (its chapters: the numbers at its end, "23" or "1-3";
                   but "1 John" is a book's name) */
                num = NULL;
                for (p = item + strlen(item); p > item && (isdigit(UCHAR(p[-1])) || p[-1] == '-' || p[-1] == ' '); p--)
                        ;
                while (*p == ' ')
                        p++;
                if (*p != '\0' && p > item && isdigit(UCHAR(*p)))
                {
                        num = gb_s(p);
                        item = gb_trim(gb_n(item, (size_t) (p - item)));
                }
                b = wb_book_named(item);
                if (b < 0)
                {
                        sprintf(problem, b == -2 ? "\"%.100s\" names more than one book"
                                                 : "there is no book \"%.100s\"", item);
                        return (-1);
                }
                from = 1;
                to = wb.chapters[b];
                if (num != NULL)
                {
                        from = to = atoi(num);
                        if ((p = strchr(num, '-')) != NULL)
                                to = atoi(p + 1);
                        if (from < 1 || to < from || to > wb.chapters[b])
                        {
                                sprintf(problem, "%.100s has chapters 1 to %d", wb.book[b], wb.chapters[b]);
                                return (-1);
                        }
                }
                for (c = from; c <= to; c++)
                {
                        char *pg = wb_page(b, c);

                        if (wb_state(pg)[0] != '\0')
                                continue;
                        for (k = 1; k <= pages->n; k++)
                                if (strcmp(gb_at(pages, k), pg) == 0)
                                        break;
                        if (k > pages->n)
                                gb_push(pages, pg);
                }
        }
        return (0);
}

/* about how long n pages take: "about 3 minutes", "under a minute" */
static char *wb_how_long(long n)
{
        long s = n * ((wb_pace + 999) / 1000 + WB_SECONDS - WB_PACE / 1000);
        char t[64];

        if (s < 60)
                return (gb_s("under a minute"));
        if (s < 90 * 60)
                sprintf(t, "about %ld minute%s", (s + 59) / 60, (s + 59) / 60 == 1 ? "" : "s");
        else if (s < 150 * 60)
                strcpy(t, "about 2 hours");
        else
                sprintf(t, "about %ld hours", (s + 1799) / 3600);
        return (gb_s(t));
}

/* n with commas: "1,189" */
static char *wb_count(long n)
{
        char t[32];

        if (n >= 1000)
                sprintf(t, "%ld,%03ld", n / 1000, n % 1000);
        else
                sprintf(t, "%ld", n);
        return (gb_s(t));
}

/* --------------------------------------------- the translation, written */

/* NAME is a line of trans */
static int wb_in_trans(const char *name)
{
        static char line[LINE];
        char word[256];
        FILE *f;
        int found = FALSE;

        if ((f = fopen(gb_cat(here, "/trans"), "r")) == NULL)
                return (FALSE);
        while (!found && read_line(f, line, sizeof(line)))
        {
                first_word(line, word, sizeof(word));
                found = strcmp(word, name) == 0;
        }
        fclose(f);
        return (found);
}

/* each book written from its pages (a chapter not downloaded: its verses,
   empty), then indexed; into trans, if it isn't: 0, or -1 */
static int wb_write(void)
{
        char *folder = wb_folder(), *f, date[32], back[1100];
        int b, c, built;
        long total = 0, found;
        FILE *out, *in;
        static char line[LINE];

        if ((out = fopen(gb_cat(folder, "/booklist"), "w")) == NULL)
        {
                sprintf(problem, "couldn't write %s/booklist", wb.name);
                return (-1);
        }
        for (b = 0; b < wb.nbooks; b++)
                fprintf(out, "%s\n", gb_file_of(wb.book[b]));
        fclose(out);
        if ((out = fopen(gb_cat(folder, "/booknames"), "w")) == NULL)
        {
                sprintf(problem, "couldn't write %s/booknames", wb.name);
                return (-1);
        }
        for (b = 0; b < wb.nbooks; b++)
                fprintf(out, "%s\n", wb.book[b]);
        fclose(out);
        for (b = 0; b < wb.nbooks; b++)
        {
                f = gb_cat3(folder, "/", gb_file_of(wb.book[b]));
                if ((out = fopen(f, "w")) == NULL)
                {
                        sprintf(problem, "couldn't write %s/%s", wb.name, gb_file_of(wb.book[b]));
                        return (-1);
                }
                for (c = 1; c <= wb.chapters[b]; c++)
                {
                        int v;

                        if ((in = fopen(gb_cat3(folder, "/pages/", wb_page(b, c)), "r")) != NULL)
                        {
                                while (read_line(in, line, sizeof(line)))
                                {
                                        fprintf(out, "%s\n", line);
                                        if (strncmp(line, "[", 1) == 0 && strchr(line, ':') != NULL &&
                                            atoi(strchr(line, ':') + 1) > 0)
                                                total++;
                                }
                                fclose(in);
                        }
                        else
                                for (v = 1; v <= wb.verses[b][c]; v++)
                                {
                                        fprintf(out, "[%d:%d]\n", c, v);
                                        total++;
                                }
                }
                fclose(out);
                let_page_draw(FALSE);
        }
        printf("%s: building the concordance index...\n", wb.name);
        fflush(stdout);
        let_page_draw(TRUE);
        if (getcwd(back, sizeof(back)) == NULL || chdir(folder) != 0)
        {
                sprintf(problem, "building the index of %s failed", wb.name);
                return (-1);
        }
        index_each_step = page_draws;
        built = make_index(TRUE);
        index_each_step = NULL;
        if (chdir(back) != 0 || built != 0)
        {
                sprintf(problem, "building the index of %s failed", wb.name);
                return (-1);
        }
        found = index_verses(folder);
        if (found < total)
        {
                sprintf(problem, "the index of %s has %ld verses, but the text has %ld", wb.name, found, total);
                return (-1);
        }
        today(date);
        if (!exists(gb_cat(folder, "/license")) && (out = fopen(gb_cat(folder, "/license"), "w")) != NULL)
        {
                fprintf(out, "License: %s\n", wb.license);
                fprintf(out, "Credit: %s\n", wb.credit);
                fprintf(out, "From: %s (the Internet Archive's Wayback Machine)\n", wb.site);
                fprintf(out, "Agreed: %s\n", date);
                fclose(out);
        }
        /* (into trans, if it isn't) */
        {
                Str trans = { NULL, 0, 0 };
                char tline[1200];

                str_add(&trans, "", 0);
                without_line(wb.name, &trans);
                snprintf(tline, sizeof(tline), "%-11s %s\n", wb.name, wb.title);
                if (!wb_in_trans(wb.name))
                {
                        Str t2 = { NULL, 0, 0 };

                        str_add(&t2, "", 0);
                        if (!at_end)
                                str_adds(&t2, tline);
                        str_adds(&t2, trans.s);
                        if (at_end)
                                str_adds(&t2, tline);
                        replace_trans(t2.s);
                        free(t2.s);
                }
                free(trans.s);
        }
        return (0);
}

/* the strings made since mark, let go (a page's, each in turn: the whole
   text is 1,200 of them) */
static void wb_release(int mark)
{
        int i;

        for (i = mark; i < gb_nmade; i++)
                free(gb_made[i]);
        gb_nmade = mark;
}

/* the pages wanted, downloaded and kept, then the translation written: 0,
   or -1. A download stopped by the archive keeps what it had. */
static int wb_download(GbList *pages)
{
        char *folder = wb_folder(), copy[64], *html;
        long i, done = 0, worded = 0, empty = 0, unsaved = 0;
        int r, b, c, last_b = -1;
        FILE *out;
        int stopped = FALSE;

        mkdir(gb_cat(folder, "/pages"), 0777);
        for (i = 1; i <= pages->n; i++)
        {
                const char *pg = gb_at(pages, i);
                int mark = gb_nmade;

                /* (which book and chapter: for its verses, and what is said) */
                for (b = 0, c = 0; b < wb.nbooks && c == 0; b++)
                        for (c = wb.chapters[b]; c >= 1 && strcmp(wb_page(b, c), pg) != 0; c--)
                                ;
                b--;
                if (c == 0)
                {
                        wb_release(mark);
                        continue;
                }
                if (b != last_b)
                {
                        printf("%s%s:", last_b >= 0 ? "\n" : "", wb.book[b]);
                        last_b = b;
                }
                printf(" %d", c);
                fflush(stdout);
                let_page_draw(TRUE);
                r = wb_fetch(pg, copy, sizeof(copy));
                if (r < 0)
                {
                        stopped = TRUE;
                        break;
                }
                if (r > 0)
                {
                        wb_set_state(pg, "unsaved", "");
                        printf("(not saved)");
                        unsaved++;
                        done++;
                        wb_release(mark);
                        continue;
                }
                html = wb_slurp(gb_cat(tmp, "/page"));
                if ((out = fopen(gb_cat3(folder, "/pages/", pg), "w")) == NULL)
                {
                        sprintf(problem, "couldn't write %s/pages/%s", wb.name, pg);
                        stopped = TRUE;
                        break;
                }
                r = wb_chapter_lines(html, c, wb.verses[b][c], out);
                fclose(out);
                if (r > 0)
                {
                        wb_set_state(pg, "text", copy);
                        worded++;
                }
                else
                {
                        wb_set_state(pg, "empty", copy);
                        printf("(untranslated)");
                        empty++;
                }
                done++;
                wb_release(mark);       /* (what this page made, let go) */
        }
        printf("\n");
        if (done > 0 || !exists(gb_cat(folder, "/booklist")))
                if (wb_write() != 0)
                        return (-1);
        {
                long all, d, e, u;

                wb_counts(&all, &d, &e, &u);
                printf("%s: %ld chapters downloaded now (%ld untranslated, %ld not saved); "
                       "%s of %s in all.\n", wb.name, done, empty, unsaved, wb_count(d), wb_count(all));
        }
        if (stopped)
        {
                printf("%s: stopped: %s. What was downloaded is kept: add it again "
                       "later, to go on from there.\n", wb.name, problem);
                return (-1);
        }
        return (0);
}

/* ------------------------------------------------------------ asking */

/* y or n: TRUE if y */
static int wb_yes(const char *question)
{
        char answer[256], *a;

        for (;;)
        {
                printf("%s (y/n)? ", question);
                typing_mode("input");
                fflush(stdout);
                if (read_answer(answer, sizeof(answer), TRUE) == 1)
                        return (FALSE);
                a = gb_trim(answer);
                if (strcmp(a, "y") == 0 || strcmp(a, "Y") == 0 || strcmp(a, "yes") == 0)
                        return (TRUE);
                if (strcmp(a, "n") == 0 || strcmp(a, "N") == 0 || strcmp(a, "no") == 0)
                        return (FALSE);
                printf("Please type y or n.\n");
        }
}

/* the text's license, and agreement to it (once: then kept in "wayback") */
static int wb_agree(void)
{
        FILE *f;
        char date[32];

        if (wb_has_mark(wb.name))
                return (TRUE);
        printf("License: %s\n", wb.license);
        printf("Credit: %s\n", wb.credit);
        if (!agree_all)
        {
                if (!at_terminal())
                {
                        strcpy(problem, "no one to agree to its license (add --agree to agree to it)");
                        return (FALSE);
                }
                if (!wb_yes("Do you agree to these terms"))
                {
                        strcpy(problem, "its license wasn't agreed to");
                        return (FALSE);
                }
        }
        if (mkdir(wb_folder(), 0777) != 0 && !is_dir(wb_folder()))
        {
                sprintf(problem, "couldn't make the folder %.200s", wb.name);
                return (FALSE);
        }
        today(date);
        if ((f = fopen(wb_path("wayback"), "w")) == NULL)
        {
                sprintf(problem, "couldn't write %s/wayback", wb.name);
                return (FALSE);
        }
        fprintf(f, "Text: %s\n", wb.key);
        fprintf(f, "License: %s\n", wb.license);
        fprintf(f, "Agreed: %s (%s)\n", date, agree_all ? "with --agree" : "typed y");
        fclose(f);
        return (TRUE);
}

/* remove NAME */
static int wb_remove(const char *name)
{
        Str rest = { NULL, 0, 0 };
        char word[256];
        const char *p, *e;
        int any = FALSE;

        if (!wb_has_mark(name))
        {
                strcpy(problem, "it wasn't added from the Wayback Machine");
                return (-1);
        }
        str_add(&rest, "", 0);
        without_line(name, &rest);
        for (p = rest.s; *p != '\0'; p = e + 1)
        {
                e = strchr(p, '\n');
                first_word(p, word, sizeof(word));
                if (word[0] != '\0' && word[0] != '#')
                        any = TRUE;
                if (e == NULL)
                        break;
        }
        if (!any)
        {
                free(rest.s);
                strcpy(problem, "it is the only translation in trans");
                return (-1);
        }
        if (replace_trans(rest.s) != 0)
        {
                free(rest.s);
                strcpy(problem, "couldn't change trans");
                return (-1);
        }
        free(rest.s);
        {
                char was[1200], path[1300];
                int back = getcwd(was, sizeof(was)) != NULL && chdir(here) == 0;
                int ok;

                sprintf(path, "%s/%.200s", here, name);
                ok = remove_all(path) == 0;
                if (back && chdir(was) != 0)
                {
                        /* (the folder deleted was EBaC's: it changes next) */
                }
                if (!ok)
                {
                        sprintf(problem, "couldn't delete the folder %.200s", name);
                        return (-1);
                }
        }
        printf("%s: removed.\n", name);
        return (0);
}

/* WHAT (sample, all, or books and chapters) of the text read: 0, or -1 */
static int wb_add(const char *what, int ask_first)
{
        GbList pages = { NULL, 0, 0 };
        int r;

        if (wb_wanted(what, &pages) != 0)
                return (-1);
        if (pages.n == 0)
        {
                printf("%s: those chapters are downloaded already.\n", wb.name);
                if (!exists(gb_cat(wb_folder(), "/booklist")))
                        return (wb_write());
                return (0);
        }
        /* (more than a minute or so: said first, and asked) */
        if (ask_first && pages.n > 12 && !agree_all)
        {
                char q[200];

                sprintf(q, "%s chapters, %s.\nGo ahead", wb_count(pages.n), wb_how_long(pages.n));
                if (!wb_yes(q))
                {
                        gb_list_free(&pages);
                        return (0);
                }
        }
        printf("%s: downloading %ld chapters from the Wayback Machine, %s...\n",
               wb.name, pages.n, wb_how_long(pages.n));
        fflush(stdout);
        busy_many(TRUE);
        r = wb_download(&pages);
        busy_many(FALSE);
        gb_list_free(&pages);
        if (r == 0)
        {
                printf("%s: done. %s is ready: start EBaC and press C to choose it.\n", wb.name, wb.title);
                sprintf(wb_start_with, "%.*s", MAX_START - 1, wb.name);
        }
        return (r);
}

/* the texts, and one chosen: what of it to add (in EBaC, W under A) */
static void wb_ask(void)
{
        char answer[256], *a, *f[5];
        int i, n, ntexts;
        long all, done, empty, unsaved;

        clear_screen();
        printf("Add a text from the Wayback Machine\n\n");
        /* (lines of 49 columns at most: a phone's screen) */
        printf("Texts from web sites now gone, as the Internet\n");
        printf("Archive's Wayback Machine keeps them. It is\n");
        printf("slow, and asks to be asked slowly: about %d\n", WB_SECONDS);
        printf("seconds a chapter. So a text is added a part at\n");
        printf("a time, as you choose, each part added to the\n");
        printf("last.\n\n");
        for (ntexts = 0; wb_text_line(ntexts, f); ntexts++)
        {
                wb_read(f[0]);
                printf("%2d) %s\n    (%s)", ntexts + 1, wb.title, wb.name);
                if (wb_has_mark(wb.name) && wb_versification() == 0)
                {
                        wb_read_states();
                        wb_counts(&all, &done, &empty, &unsaved);
                        printf(", added: %s of %s chapters", wb_count(done), wb_count(all));
                }
                printf("\n");
        }
        printf("\nIts number (Enter alone: back), or r and its\nnumber to remove it: ");
        typing_mode("input");
        fflush(stdout);
        if (read_answer(answer, sizeof(answer), TRUE) == 1)
                return;
        a = gb_trim(answer);
        if (a[0] == '\0')
                return;
        if ((a[0] == 'r' || a[0] == 'R') && all_digits(a + 1) && a[1] != '\0')
        {
                n = atoi(a + 1);
                if (n < 1 || n > ntexts || !wb_text_line(n - 1, f) || !wb_read(f[0]))
                        printf("%s: not in the list.\n", a);
                else if (wb_remove(wb.name) == 0)
                {
                        if (strcmp(wb_start_with, wb.name) == 0)
                                wb_start_with[0] = '\0';
                }
                else
                        printf("%s: not removed: %s.\n", wb.name, problem);
                press_any_key();
                return;
        }
        n = all_digits(a) ? atoi(a) : 0;
        if (n < 1 || n > ntexts || !wb_text_line(n - 1, f) || !wb_read(f[0]))
        {
                printf("%s: a number from the list, please.\n", a);
                press_any_key();
                return;
        }
        if (wb_versification() != 0)
        {
                printf("%s: not added: %s.\n", wb.name, problem);
                press_any_key();
                return;
        }
        wb_read_states();
        clear_screen();
        printf("%s\n(%s)\n\n", wb.title, wb.name);
        if (!wb_agree())
        {
                printf("%s: not added: %s.\n", wb.name, problem);
                press_any_key();
                return;
        }
        wb_counts(&all, &done, &empty, &unsaved);
        printf("\nDownloaded: %s of %s chapters", wb_count(done), wb_count(all));
        if (empty > 0 || unsaved > 0)
                printf("\n(%ld untranslated, %ld not saved)", empty, unsaved);
        printf(".\n\n");
        /* (lines of 49 columns at most: a phone's screen) */
        {
                int col = 12;

                printf("S) A sample:");
                for (i = 0; i < wb.nsample; i++)
                {
                        int w = (int) gb_chars(wb.sample[i]) + (i + 1 < wb.nsample ? 1 : 0);

                        if (col + 1 + w > 49)
                        {
                                printf("\n  ");
                                col = 2;
                        }
                        printf(" %s%s", wb.sample[i], i + 1 < wb.nsample ? "," : "");
                        col += 1 + w;
                }
                printf("\n   (%s)\n", wb_how_long(wb.nsample));
        }
        printf("C) Choose books or chapters: genesis, psalms 23\n");
        printf("A) All the rest: %s chapters,\n   %s\n", wb_count(all - done), wb_how_long(all - done));
        printf("X) Back\n\n");
        printf("Please press S, C, A or X: ");
        typing_mode("input");
        fflush(stdout);
        if (read_answer(answer, sizeof(answer), TRUE) == 1)
                return;
        a = gb_trim(answer);
        if (strcmp(a, "s") == 0 || strcmp(a, "S") == 0)
                a = gb_s("sample");
        else if (strcmp(a, "a") == 0 || strcmp(a, "A") == 0)
                a = gb_s("all");
        else if (strcmp(a, "c") == 0 || strcmp(a, "C") == 0)
        {
                printf("Books or chapters (Enter alone: back): ");
                typing_mode("input");
                fflush(stdout);
                if (read_answer(answer, sizeof(answer), TRUE) == 1)
                        return;
                a = gb_trim(answer);
                if (a[0] == '\0')
                        return;
        }
        else
                return;
        if (strcmp(a, "all") == 0 && !agree_all)
        {
                char q[200];

                sprintf(q, "All the rest: %s chapters, %s.\nGo ahead", wb_count(all - done),
                        wb_how_long(all - done));
                if (!wb_yes(q))
                        return;
                agree_all = TRUE;       /* (asked already) */
                if (wb_add(a, FALSE) != 0)
                        printf("%s: %s.\n", wb.name, problem);
                agree_all = FALSE;
        }
        else if (wb_add(a, TRUE) != 0)
                printf("%s: not all added: %s.\n", wb.name, problem);
        press_any_key();
}

/* ------------------------------------------------------- starting */

static int wb_start(void)
{
        const char *t = getenv("TMPDIR");

        failed = 0;
        sprintf(tmp, "%.1000s/ebac-wayback.XXXXXX", (t != NULL && *t != '\0') ? t : "/tmp");
        if (mkdtemp(tmp) == NULL)
        {
                tmp[0] = '\0';
                return (-1);
        }
        return (0);
}

static void wb_end(void)
{
        cleanup();
        gb_free();
}

/* W under A, in EBaC itself (import_in_ebac()) */
static int wb_in_ebac(char *start_with)
{
        agree_all = at_end = FALSE;
        if (wb_start() != 0)
                return (-1);
        in_ebac = TRUE;
        sprintf(wb_start_with, "%.*s", MAX_START - 1, start_with);
        wb_ask();
        sprintf(start_with, "%.*s", MAX_START - 1, wb_start_with);
        in_ebac = FALSE;
        wb_end();
        return (0);
}

static void wb_usage(FILE *f)
{
        fprintf(f, "usage: bible --import wayback [--agree] [--at-end] TEXT sample|all|\"BOOKS OR CHAPTERS\"\n");
        fprintf(f, "       bible --import wayback --remove NAME | --list | --catalog\n");
        fprintf(f, "Adds a text from the Internet Archive's Wayback Machine (TEXT: its key, or short\n");
        fprintf(f, "name, as --catalog lists them), a part at a time: its sample, all of it not yet\n");
        fprintf(f, "added, or the books or chapters given (\"genesis, psalms 23, john 1-3\"). For\n");
        fprintf(f, "tests: --from DIR (each page from DIR/NAME.html), --pace MILLISECONDS (between\n");
        fprintf(f, "the archive's pages: 4000), --known FILE (texts described as in wayback.c's list).\n");
}

/* bible --import wayback ... */
static int wb_main(int argc, char **argv)
{
        const char *remove_name = "", *text = "", *what = "";
        int i, list_only = FALSE, catalog = FALSE, status = 0;
        char *f[5];

        agree_all = at_end = FALSE;
        for (i = 2; i < argc; i++)
        {
                const char *a = argv[i];

#define WB_NEEDS(n) if (i + (n) >= argc) { wb_usage(stderr); return (2); }
                if (strcmp(a, "--agree") == 0)
                        agree_all = TRUE;
                else if (strcmp(a, "--at-end") == 0)
                        at_end = TRUE;
                else if (strcmp(a, "--list") == 0)
                        list_only = TRUE;
                else if (strcmp(a, "--catalog") == 0)
                        catalog = TRUE;
                else if (strcmp(a, "--from") == 0)
                {
                        WB_NEEDS(1);
                        wb_from = argv[++i];
                }
                else if (strcmp(a, "--pace") == 0)
                {
                        WB_NEEDS(1);
                        wb_pace = atol(argv[++i]);
                }
                else if (strcmp(a, "--known") == 0)
                {
                        WB_NEEDS(1);
                        if (wb_read_known(argv[++i]) != 0)
                                return (2);
                }
                else if (strcmp(a, "--remove") == 0)
                {
                        WB_NEEDS(1);
                        remove_name = argv[++i];
                }
                else if (strcmp(a, "-h") == 0 || strcmp(a, "--help") == 0)
                {
                        wb_usage(stdout);
                        return (0);
                }
                else if (a[0] == '-')
                {
                        wb_usage(stderr);
                        return (2);
                }
                else if (text[0] == '\0')
                        text = a;
                else
                        what = a;
#undef WB_NEEDS
        }
        if (wb_start() != 0)
                return (1);
        if (catalog || list_only)
        {
                for (i = 0; wb_text_line(i, f); i++)
                {
                        wb_read(f[0]);
                        if (catalog)
                                printf("text\t%s\t%s\t%s\t%s\n", wb.key, wb.name, wb.lang, wb.title);
                        else if (wb_has_mark(wb.name))
                                printf("%s: %s\n", wb.name, wb.title);
                }
                wb_end();
                return (0);
        }
        if (remove_name[0] != '\0')
        {
                if (wb_remove(remove_name) != 0)
                {
                        printf("%s: not removed: %s.\n", remove_name, problem);
                        status = 1;
                }
                wb_end();
                return (status);
        }
        if (text[0] == '\0' || what[0] == '\0')
        {
                wb_usage(stderr);
                wb_end();
                return (2);
        }
        if (!wb_read(text))
        {
                fprintf(stderr, "%s isn't a text this importer knows (see --catalog).\n", text);
                wb_end();
                return (1);
        }
        if (wb_versification() != 0 || !wb_agree())
        {
                printf("%s: not added: %s.\n", wb.name, problem);
                wb_end();
                return (1);
        }
        wb_read_states();
        if (wb_add(what, FALSE) != 0)
        {
                printf("%s: not all added: %s.\n", wb.name, problem);
                status = 1;
        }
        wb_end();
        return (status);
}
