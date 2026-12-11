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
    js = get(base + '/main.js')
    css = get(base + '/styles.css')
    def looks_like_js(t):
        return bool(t) and '<!doctype html' not in t[:200].lower() and '<html' not in t[:400].lower()
    def looks_like_css(t):
        return bool(t) and '<!doctype html' not in t[:200].lower() and '{' in t
    if not html or not looks_like_js(js) or not looks_like_css(css):
        return {'id': app.get('id'), 'url': url, 'skipped': 'no main.js/styles.css served'}
    extra = ''
    for f in ('learning.js', 'model.js'):
        t = get(base + '/' + f)
        if t:
            extra += t
    js = js + extra

    js_ids = set()
    for m in JS_ID.finditer(js):
        js_ids.update(g for g in m.groups() if g)
    dyn = set()
    for m in DYN_ID.finditer(js):
        dyn.update(g for g in m.groups() if g)
    html_ids = {i for i in HTML_ID.findall(html) if re.match(r'^[A-Za-z][\w-]*$', i)}
    ref_ids = set()
    for m in REF_ID.finditer(html):
        for g in m.groups():
            if g:
                ref_ids.update(g.split())
    ref_ids = {i for i in ref_ids if re.match(r'^[A-Za-z][\w-]*$', i)}
    css_clean = re.sub(r"url\(\s*['\"]?#[^)]*\)", "", css)          # url(#sprite) refs are not selectors
    css_clean = re.sub(r"/\*.*?\*/", "", css_clean, flags=re.S)      # comments
    css_ids = {i for i in CSS_ID.findall(css_clean)
               if not HEX.match(i) and len(i) > 2
               and not i.startswith('geist') and not re.match(r'^x[0-9a-f]{2}$', i)}

    missing_js = sorted(js_ids - html_ids - dyn)
    missing_css = sorted(css_ids - html_ids - dyn)
    orphan = sorted(html_ids - js_ids - css_ids - dyn - ref_ids)
    return {'id': app.get('id'), 'url': url, 'js_refs': len(js_ids),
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
    bad = [r for r in ran if r['missing_js'] or r['missing_css']]
    orph = [r for r in ran if r['orphan']]
    print(f"apps in registry: {len(apps)}")
    print(f"checked (main.js + styles.css served): {len(ran)}")
    print(f"skipped (not this family): {len(skipped)}")
    print(f"registry used: {os.path.abspath(REG)}")
    print(f"DEAD RISK  missing-in-markup: {len(bad)}")
    for r in bad:
        print(f"  {r['id']:34s} js:{r['missing_js']} css:{r['missing_css']}")
    print("PER APP (checked family)")
    for r in sorted(ran, key=lambda x: x['id']):
        print(f"  {r['id']:34s} js-refs:{r['js_refs']:<3d} js-missing:{len(r['missing_js'])} css-missing:{len(r['missing_css'])} orphan:{len(r['orphan'])}")
    print(f"ORPHAN ids in markup: {len(orph)}")
    for r in orph:
        print(f"  {r['id']:34s} {r['orphan'][:8]}")


if __name__ == '__main__':
    main()
