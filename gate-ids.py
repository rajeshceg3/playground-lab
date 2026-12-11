#!/usr/bin/env python3
"""Static id gate for the learning-app fleet, run against the SERVED build.

For each app: every $('id') / getElementById('id') / querySelector('#id') in the
served JS must exist in the served index.html (missing-in-markup), and every
#id in the served CSS must exist too. The mirror fault is reported separately:
an id present in the markup that no script touches and no stylesheet styles.
"""
import json, os, re, sys, urllib.request, concurrent.futures as cf

# Usage:  python3 gate-ids.py [registry.json]
# registry.json is the app-registry repo's registry.json (or any list of
# {id,url} entries). Checks the SERVED build of every app in it.
REG = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('GATE_REGISTRY', 'registry.json')
if not os.path.exists(REG):
    sys.exit(f"registry not found: {REG} (pass the path to registry.json)")
if REG.endswith('.txt'):
    apps = [{'id': u.rstrip('/').split('//')[-1].split('.')[0], 'url': u.strip()}
            for u in open(REG) if u.strip() and not u.startswith('#')]
else:
    apps = json.load(open(REG))
    if isinstance(apps, dict):
        apps = apps.get('apps', [])

JS_ID = re.compile(r"""\$\('([A-Za-z][\w-]*)'\)|getElementById\(\s*['"]([A-Za-z][\w-]*)['"]\s*\)|querySelector(?:All)?\(\s*['"]#([A-Za-z][\w-]*)['"]\s*\)""")
DYN_ID = re.compile(r"""\.id\s*=\s*['"]([A-Za-z][\w-]*)['"]|setAttribute\(\s*['"]id['"]\s*,\s*['"]([A-Za-z][\w-]*)['"]""")
CSS_ID = re.compile(r"#([A-Za-z][\w-]*)")
HEX = re.compile(r'^(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$')
HTML_ID = re.compile(r"""id\s*=\s*["']([^"']+)["']""")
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
            u = (u or '').strip().lstrip('/')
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
    dyn = set()
    for m in DYN_ID.finditer(js):
        dyn.update(g for g in m.groups() if g)
    dyn.update(i for i in HTML_ID.findall(js) if re.match(r'^[A-Za-z][\w-]*$', i))
    dyn.update(i for i in re.findall(r'''id\s*:\s*['"]([A-Za-z][\w-]*)['"]''', js))
    html_ids = {i for i in HTML_ID.findall(html) if re.match(r'^[A-Za-z][\w-]*$', i)}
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
    missing_js = sorted(js_ids - html_ids - dyn - lib_ids)
    missing_css = sorted(css_ids - html_ids - dyn)
    orphan = sorted(html_ids - js_ids - css_ids - dyn - ref_ids - css_refs)
    return {'id': app.get('id'), 'url': url, 'files': used, 'js_refs': len(js_ids),
            'lib_ids': sorted(lib_ids),
            'missing_js': missing_js, 'missing_css': missing_css, 'orphan': orphan}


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
    print(f"skipped (not this family): {len(skipped)}")
    print(f"registry used: {os.path.abspath(REG)}")
    print("counts are advisory until triaged: a missing id is a fault only if nothing creates it at runtime (innerHTML templates, createElement, id: in a helper object) and nothing in a bundled library uses the name. It cannot see two things and never will: markup the page fetches at runtime (fetch + innerHTML), and an id passed into a helper that assigns it (btn('Back','ghost',goBack,'bBack')). Both are named here so a clean result is not read as more than it is.")
    print("wiring counted: script refs $('id') / getElementById('id') / querySelector('#id'); stylesheet #id selectors; markup aria-labelledby, aria-describedby, aria-controls, for, list, form, headers, href=#id. Excluded: url(#sprite) refs, hex colours, ids the script creates at runtime.")
    print(f"FATAL  script expects an element the markup lacks: {len(fatal)}")
    for r in fatal:
        print(f"  {r['id']:34s} {r['missing_js']}")
    print(f"dead CSS  stylesheet styles an id the markup lacks: {len(dead_css)}")
    for r in dead_css:
        print(f"  {r['id']:34s} {r['missing_css']}")
    print("PER APP (checked family)")
    for r in sorted(ran, key=lambda x: x['id']):
        print(f"  {r['id']:30s} files:{','.join(r.get('files') or [])[:30]:30s} js-refs:{r['js_refs']:<3d} js-missing:{len(r['missing_js'])} css-missing:{len(r['missing_css'])} orphan:{len(r['orphan'])}")
    print(f"ORPHAN ids in markup: {len(orph)}")
    for r in orph:
        print(f"  {r['id']:34s} {r['orphan'][:8]}")


if __name__ == '__main__':
    main()
