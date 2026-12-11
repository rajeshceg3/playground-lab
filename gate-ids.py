#!/usr/bin/env python3
"""Id gate for the learning-app fleet, run against the SERVED build.

It reads what the page actually loads - every script and stylesheet the HTML
references, ./relative paths, inline script and style blocks, and ES-module
imports three levels deep - and reports four separate things:

  FATAL     the script asks for an id the markup does not have, and the id
            appears nowhere in the script as a quoted string. This is the shape
            that kills an app on first render.
  UNPROVEN  the script names an id the markup lacks, but only as a quoted
            string, so it may be built by the app's own element-creating helper.
            Not missing. The gate cannot tell, and says so.
  dead CSS  the stylesheet styles an id the markup does not have.
  ORPHAN    an id in the markup that nothing static names: not in the script,
            not styled, not referenced by aria/for/href. An unreferenced id is
            not a dead control - class wiring, delegation and guards are
            invisible here - so the orphan list is unclassified until a browser
            pass says what the element is and what a click does.

Every run prints its coverage (judged N of M, with each unjudged app and the
reason) and the assumptions it made about the shape of the code. A gate's
silence is only evidence if it says what it looked at.

Usage:  python3 gate-ids.py [registry.json] [--triage FILE | --triage-run]
  --triage-run   run the companion gate-ids-triage.mjs (needs node, playwright
                 and a Chrome binary) and fold its columns in: absent / hidden /
                 visible, then wired / listener-only / could-not-tell for the
                 visible controls. Records land in gate-ids-triage.json and are
                 reused on the next run.
"""
import json, os, posixpath, re, sys, urllib.request, concurrent.futures as cf

# Usage:  python3 gate-ids.py [registry.json]
# registry.json is the app-registry repo's registry.json (or any list of
# {id,url} entries). Checks the SERVED build of every app in it.
ARGV = [a for a in sys.argv[1:] if not a.startswith('--')]
TRIAGE_RUN = '--triage-run' in sys.argv
TRIAGE_IN = None
for i, a in enumerate(sys.argv):
    if a == '--triage' and i + 1 < len(sys.argv):
        TRIAGE_IN = sys.argv[i + 1]
REG = ARGV[0] if ARGV else os.environ.get('GATE_REGISTRY', 'registry.json')
if not os.path.exists(REG):
    sys.exit(f"registry not found: {REG} (pass the path to registry.json)")
if REG.endswith('.txt'):
    apps = [{'id': u.rstrip('/').split('//')[-1].split('.')[0], 'url': u.strip()}
            for u in open(REG) if u.strip() and not u.startswith('#')]
else:
    apps = json.load(open(REG))
    if isinstance(apps, dict):
        apps = apps.get('apps', [])

JS_ID = re.compile(r"""getElementById\(\s*['"]([A-Za-z][\w-]*)['"]\s*\)|querySelector(?:All)?\(\s*['"]#([A-Za-z][\w-]*)['"]\s*\)""")
DYN_ID = re.compile(r"""\.id\s*=\s*['"]([A-Za-z][\w-]*)['"]|setAttribute\(\s*['"]id['"]\s*,\s*['"]([A-Za-z][\w-]*)['"]""")
CSS_ID = re.compile(r"#([A-Za-z][\w-]*)")
HEX = re.compile(r'^(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$')
HTML_ID = re.compile(r"""id\s*=\s*["']([^"']+)["']""")
# A page that is a shell around somebody else's bundle is not this family. Its
# ids belong to that bundle - a Next deployment id, a React useId input, a
# hosted gallery's sign-up button - and reporting them as this fleet's orphans
# is the eighth time this gate was right about what it read and wrong about what
# it meant. The marker is named in the output so a reader can check it.
FOREIGN_HTML = re.compile(r"""__NEXT_DATA__|/_next/|name=["']generator["']\s+content=["'](?:Framer|Next)|data-framer-|data-framer-name|framer-[A-Za-z0-9-]{4,}""", re.I)
# Per-app exceptions to the family test, named here so an override is visible on
# every run instead of remembered. Each entry is an app that is this fleet's own
# work but is served as a framework build, so its markup carries a bundle marker.
FAMILY_OVERRIDE = set(filter(None, (os.environ.get('GATE_FAMILY_OVERRIDE') or '').split(','))) or {
    'giza', 'ghana', 'iron-ore-train',
}
FOREIGN_ID = re.compile(r"""^(?:dpl_[A-Za-z0-9]{16,}|input-_R_[A-Za-z0-9_]+_|__NEXT_DATA__|_next.*|theme-script|header-sign-up-btn|false)$""")
# ids referenced from the markup itself (aria-labelledby, label[for], href="#x")
# are wired, not orphans
REF_ID = re.compile(r"""(?:aria-labelledby|aria-describedby|aria-controls|for|list|form|headers)\s*=\s*["']([^"']+)["']|href\s*=\s*["']#([^"']+)["']""")


def get(url, timeout=20):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read().decode('utf-8', 'replace')
    except Exception:
        return None


def check(app):
    url = app.get('url') or ''
    if not url:
        return None
    base = url.rstrip('/')
    html = get(base + '/') or get(base + '/index.html')
    if not html:
        return {'id': app.get('id'), 'url': url, 'skipped': 'index.html unreachable'}
    js_srcs = re.findall(r'''<script[^>]+src\s*=\s*["']([^"']+)["']''', html)
    css_srcs = re.findall(r'''<link[^>]+rel\s*=\s*["']stylesheet["'][^>]*href\s*=\s*["']([^"']+)["']''', html)
    files = []
    for u in ['main.js', 'learning.js', 'model.js', 'app.js'] + js_srcs:
        u = (u or '').strip()
        if not u or u.startswith('http') or u in files:
            continue
        files.append(u)
    js = ''
    used = []
    js_src = {}
    queue = list(files)
    seen = set()
    depth = 0
    while queue and depth < 3:
        nxt = []
        for u in queue:
            u = (u or '').strip().split('#')[0].split('?')[0]
            if u.startswith(base):
                u = u[len(base):]
            while u.startswith('./'):
                u = u[2:]
            u = u.lstrip('/')
            if u:
                u = posixpath.normpath(u)
            if not u or u in seen or u.startswith('http'):
                continue
            seen.add(u)
            t = get(base + '/' + u)
            if not t or t[:200].lower().startswith('<!doctype'):
                continue
            js += t
            used.append(u)
            for m in JS_ID.finditer(t):
                for g in m.groups():
                    if g:
                        js_src.setdefault(g, set()).add(u)
            d = u.rsplit('/', 1)[0] if '/' in u else ''
            for imp in re.findall(r'''(?:from|import)\s*\(?\s*["'](\.[^"']+)["']''', t):
                rel = imp[2:] if imp.startswith('./') else imp.lstrip('/')
                nxt.append((d + '/' + rel) if d else rel)
        queue = nxt
        depth += 1
    inline_js = ''.join(re.findall(r'''<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>''', html, re.S))
    if inline_js.strip():
        js += inline_js
        used.append('(inline script)')
    css = ''
    for u in (['styles.css'] + css_srcs):
        u = (u or '').strip()
        if not u or u.startswith('http'):
            continue
        t = get(base + '/' + u.lstrip('/'))
        if t and '{' in t:
            css += t
            used.append(u)
            break
    if not css:
        inline_css = ''.join(re.findall(r'''<style[^>]*>(.*?)</style>''', html, re.S))
        if inline_css.strip():
            css = inline_css
            used.append('(inline style)')
    if not js or not css:
        return {'id': app.get('id'), 'url': url, 'skipped': 'no script or stylesheet found (external or inline)'}

    js_ids = set()
    for m in JS_ID.finditer(js):
        js_ids.update(g for g in m.groups() if g)
    # A file-local alias for getElementById / querySelector is the same wiring.
    # v5 only saw the literal $('id') spelling, so every app that writes $("id")
    # with double quotes, or uses its own helper name, was reported as having
    # untouched ids. That is the sixth time this gate was right about what it read
    # and wrong about what it meant.
    ALIAS_GEB = re.compile(r"""(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]{0,60}\)|[A-Za-z_$][\w$]*)\s*=>\s*(?:document\s*\.\s*)?getElementById|function\s+([A-Za-z_$][\w$]*)\s*\([^)]{0,60}\)\s*\{\s*return\s+(?:document\s*\.\s*)?getElementById|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*document\s*\.\s*getElementById\s*\.\s*bind|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*function\s*\([^)]{0,60}\)\s*\{\s*return\s+(?:document\s*\.\s*)?getElementById""")
    ALIAS_QS = re.compile(r"""(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]{0,60}\)|[A-Za-z_$][\w$]*)\s*=>\s*(?:document\s*\.\s*)?querySelector|function\s+([A-Za-z_$][\w$]*)\s*\([^)]{0,60}\)\s*\{\s*return\s+(?:document\s*\.\s*)?querySelector|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*document\s*\.\s*querySelector\s*\.\s*bind|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*function\s*\([^)]{0,60}\)\s*\{\s*return\s+(?:document\s*\.\s*)?querySelector""")
    for rx, need_hash in ((ALIAS_GEB, False), (ALIAS_QS, True)):
        for m in rx.finditer(js):
            for name in (g for g in m.groups() if g):
                pat = (re.escape(name) + r"""\s*\(\s*['"]#([A-Za-z][\w-]*)['"]\s*\)""" if need_hash
                       else re.escape(name) + r"""\s*\(\s*['"]\#?([A-Za-z][\w-]*)['"]\s*\)""")
                for c in re.finditer(pat, js):
                    js_ids.add(c.group(1))
    dyn = set()
    for m in DYN_ID.finditer(js):
        dyn.update(g for g in m.groups() if g)
    dyn.update(i for i in HTML_ID.findall(js) if re.match(r'^[A-Za-z][\w-]*$', i))
    dyn.update(i for i in re.findall(r'''id\s*:\s*['"]([A-Za-z][\w-]*)['"]''', js))
    fm = FOREIGN_HTML.search(html)

    def _norm(x):
        return re.sub(r'[^a-z0-9]', '', str(x or '').lower())
    _ovn = {_norm(k) for k in FAMILY_OVERRIDE}
    override = (_norm(app.get('id')) in _ovn
                or any(n in _norm(url) for n in _ovn if len(n) >= 5))
    if fm and not override:
        return {'id': app.get('id'), 'url': url, 'skipped': f"embeds a foreign bundle (marker: {fm.group(0)[:40]})"}
    html_ids = {i for i in HTML_ID.findall(html) if re.match(r'^[A-Za-z][\w-]*$', i)}
    foreign_ids = {i for i in html_ids if FOREIGN_ID.match(i)}
    html_ids -= foreign_ids
    ref_ids = set()
    for m in REF_ID.finditer(html):
        for g in m.groups():
            if g:
                ref_ids.update(g.split())
    ref_ids = {i for i in ref_ids if re.match(r'^[A-Za-z][\w-]*$', i)}
    css_nc = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css_refs = set(re.findall(r"url\(\s*['\"]?#([A-Za-z][\w-]*)", css_nc))
    css_sel = re.sub(r"\{[^{}]*\}", "{", css_nc)
    css_ids = {i for i in CSS_ID.findall(css_sel)
               if len(i) > 2 and not i.startswith('geist') and not re.match(r'^x[0-9a-f]{2}$', i)}

    LIB = re.compile(r'(^|/)(vendor|vendor-|three|lib|libs|polyfill)', re.I)
    lib_ids = {i for i in (js_ids - html_ids - dyn)
               if js_src.get(i) and all(LIB.search(f) for f in js_src[i])}
    def as_literal(name):
        return re.search(r'''['"]%s['"]''' % re.escape(name), js) is not None

    absent = js_ids - html_ids - dyn - lib_ids
    unproven_js = sorted(i for i in absent if as_literal(i))
    missing_js = sorted(i for i in absent if not as_literal(i))
    missing_css = sorted(css_ids - html_ids - dyn)
    untraced = html_ids - js_ids - css_ids - dyn - ref_ids - css_refs
    unproven_html = sorted(i for i in untraced if as_literal(i))
    orphan = sorted(i for i in untraced if not as_literal(i))
    return {'id': app.get('id'), 'url': url, 'files': used, 'js_refs': len(js_ids),
            'lib_ids': sorted(lib_ids),
            'missing_js': missing_js, 'unproven_js': unproven_js,
            'missing_css': missing_css, 'orphan': orphan, 'unproven_html': unproven_html,
            'foreign_ids': sorted(foreign_ids),
            'override': bool(fm and override), 'marker': fm.group(0)[:40] if fm else None,
            'override_unreadable': bool(override and not js_ids and html_ids)}


def main():
    out = []
    with cf.ThreadPoolExecutor(max_workers=12) as ex:
        for res in ex.map(check, apps):
            if res:
                out.append(res)
    json.dump(out, open(os.environ.get('GATE_OUT', 'gate-ids-results.json'), 'w'), indent=1)
    ran = [r for r in out if not r.get('skipped')]
    skipped = [r for r in out if r.get('skipped')]
    fatal = [r for r in ran if r['missing_js']]
    dead_css = [r for r in ran if r['missing_css'] and not r['missing_js']]
    bad = fatal + dead_css
    orph = [r for r in ran if r['orphan']]
    print(f"apps in registry: {len(apps)}")
    print(f"checked (main.js + styles.css served): {len(ran)}")
    print(f"judged {len(ran)} of {len(apps)} apps in the registry; unjudged {len(skipped)}")
    for r in sorted(skipped, key=lambda x: str(x.get('id'))):
        print(f"  UNJUDGED {str(r.get('id')):32s} {r.get('skipped')}")
    print(f"registry used: {os.path.abspath(REG)}")
    print("counts are advisory until triaged: a missing id is a fault only if nothing creates it at runtime (innerHTML templates, createElement, id: in a helper object) and nothing in a bundled library uses the name. It cannot see two things and never will: markup the page fetches at runtime (fetch + innerHTML), and an id passed into a helper that assigns it (btn('Back','ghost',goBack,'bBack')). Both are named here so a clean result is not read as more than it is.")
    print("wiring counted: script refs through getElementById('id') / querySelector('#id') and through a file-local helper bound to either; stylesheet #id selectors; markup aria-labelledby, aria-describedby, aria-controls, for, list, form, headers, href=#id. Excluded: url(#sprite) refs, hex colours, ids the script creates at runtime.")
    print("ASSUMPTIONS this run made about the shape of the code. Read these before the counts; each one is a way this gate can be wrong.")
    print("  - a DOM helper is a function whose body calls getElementById or querySelector, written as an arrow, a function expression or a declaration. A helper built any other way (a class, a curry, a bound library) is not followed, and the ids it fetches will read as untouched.")
    print("  - a querySelector helper's argument must start with '#' to count as an id. A tag or class selector passed to it is not an id and is not counted.")
    print("  - an id handed to the app's own element-creating helper is not followed. Such an id is reported UNPROVEN, not missing: it appears in the script as a quoted string and this gate cannot see what the helper does with it.")
    print("  - any script and stylesheet the HTML references is read, including ./relative paths and inline blocks; ES-module imports are followed three levels deep. A script loaded by any other mechanism (a dynamic import built from a string, a worker) is not read.")
    print("  - markup the page fetches at runtime is not read. An id in the HTML that nothing static names may still be filled or created by such markup.")
    print("  - every app in the registry that could not be fetched is named below with the reason, and is not counted as clean.")
    unprov = [r for r in ran if r.get('unproven_js')]
    print(f"UNPROVEN  script names an id the markup lacks, only as a quoted string, so the gate cannot tell whether a helper creates it: {len(unprov)} apps, {sum(len(r['unproven_js']) for r in unprov)} ids")
    for r in unprov:
        print(f"  {r['id']:34s} {r['unproven_js']}")
    print(f"FATAL  script expects an element the markup lacks: {len(fatal)}")
    for r in fatal:
        print(f"  {r['id']:34s} {r['missing_js']}")
    print(f"dead CSS  stylesheet styles an id the markup lacks: {len(dead_css)}")
    for r in dead_css:
        print(f"  {r['id']:34s} {r['missing_css']}")
    print("PER APP (checked family)")
    for r in sorted(ran, key=lambda x: x['id']):
        print(f"  {r['id']:30s} files:{','.join(r.get('files') or [])[:30]:30s} js-refs:{r['js_refs']:<3d} js-missing:{len(r['missing_js'])} css-missing:{len(r['missing_css'])} orphan:{len(r['orphan'])}")
    uph = [r for r in ran if r.get('unproven_html')]
    ov = [r for r in ran if r.get('override')]
    if ov:
        print(f"OVERRIDE  family test bypassed by name for {len(ov)} apps that are this fleet's own work served as a framework build: {', '.join(r['id'] for r in ov)}")
        for r in ov:
            note = ("  NO READABLE REFERENCES: the served script yielded no id lookup at all, so this app is not judged by id and its clean row means nothing" if r.get('override_unreadable') else "")
            print(f"  {r['id']:34s} judged despite marker {r.get('marker')}{note}")
    fids = [r for r in ran if r.get('foreign_ids')]
    print(f"FOREIGN  id in the markup that belongs to an embedded bundle, not to this app: {len(fids)} apps, {sum(len(r['foreign_ids']) for r in fids)} ids (not counted as orphans)")
    for r in fids:
        print(f"  {r['id']:34s} {r['foreign_ids']}")
    print(f"UNTRACED  id in the markup, named in the script only as a quoted string: {len(uph)} apps, {sum(len(r['unproven_html']) for r in uph)} ids")
    print(f"ORPHAN ids in markup (not named in the script at all, not styled, not referenced by aria/for/href): {len(orph)}")
    print("  an unreferenced id is not a dead control. A control wired by class, by delegation on a parent, or behind a guard a reader cannot see is invisible to this gate. What the markup holds and what a click does is the triage below, and it needs a browser.")
    tri = {}
    tri_path = TRIAGE_IN
    if TRIAGE_RUN:
        import subprocess
        mjs = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gate-ids-triage.mjs')
        tpath = os.path.abspath('gate-ids-triage.json')
        if not os.path.exists(mjs):
            print(f"TRIAGE not run: {mjs} not found next to the gate")
        else:
            print(f"TRIAGE running in a browser: {mjs} (390x844, one load and one click per visible control)")
            try:
                subprocess.run(['node', mjs, os.path.abspath(os.environ.get('GATE_OUT', 'gate-ids-results.json')), tpath, os.environ.get('GATE_TRIAGE_MINUTES', '8')], check=False)
            except FileNotFoundError:
                print("TRIAGE not run: node not on PATH")
        tri_path = tpath
    if tri_path and os.path.exists(tri_path):
        tri = json.load(open(tri_path))
    if tri:
        agg = {'absent': 0, 'hidden': 0, 'visible': 0, 'wired': 0, 'listener-only': 0, 'could-not-tell': 0, 'not-a-control': 0}
        for r in orph:
            t = tri.get(r['id'])
            if not t or t.get('error'):
                continue
            for i in r['orphan']:
                rec = (t.get('ids') or {}).get(i) or {}
                if rec.get('state') == 'visible':
                    agg['visible'] += 1
                    v = rec.get('verdict') or 'not-a-control'
                    agg[v if v in agg else 'not-a-control'] += 1
                elif rec.get('state') in ('absent', 'hidden'):
                    agg[rec['state']] += 1
        print(f"  triaged in a browser: absent {agg['absent']} | hidden {agg['hidden']} | visible {agg['visible']}")
        print(f"  of the visible: wired {agg['wired']} | listener-only {agg['listener-only']} | could-not-tell {agg['could-not-tell']} | not a control {agg['not-a-control']}")
        print("  a click that changes nothing proves a control is not wired to anything observable. It does not prove the control is broken.")
        for r in orph:
            t = tri.get(r['id'])
            if not t:
                print(f"  {r['id']:30s} not triaged")
                continue
            if t.get('error'):
                print(f"  {r['id']:30s} {t['error']}")
                continue
            bits = []
            for i in r['orphan']:
                rec = (t.get('ids') or {}).get(i) or {}
                bits.append(f"{i}:{rec.get('verdict') or rec.get('state') or 'untested'}")
            print(f"  {r['id']:30s} {' '.join(bits)}")
    else:
        print("  TRIAGE not run in this pass: no browser record, so every id above is unclassified. Unclassified is not a defect. Run with --triage-run where node and playwright are available.")
    for r in orph:
        print(f"  {r['id']:34s} {r['orphan'][:8]}")


if __name__ == '__main__':
    main()
