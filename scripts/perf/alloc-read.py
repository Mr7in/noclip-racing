# alloc-read.py PROFILE.json [seconds] : who allocates on the benchmark drive (profile-drive.py with ALLOC=1). MB by function (self) and
# by file; "by caller" names the function that called a built-in. Typed arrays' own bytes lie outside V8's heap and are not in here.
import json, sys, collections
P = json.load(open(sys.argv[1])); SEC = float(sys.argv[2]) if len(sys.argv) > 2 else 90
fn = collections.Counter(); fl = collections.Counter(); inc = collections.Counter()
def nm(n): c = n['callFrame']; return '%s %s:%d' % (c['functionName'] or '(anon)', c['url'].split('/')[-1].split('?')[0], c['lineNumber'] + 1)
def walk(root):
    st = [(root, ())]
    while st:
        n, path = st.pop(); k = nm(n); s = n['selfSize']; here = path
        if n['callFrame']['url']: here = path + (k,)
        if s:
            fn[here[-1] if here else k] += s; fl[(here[-1].split(' ')[-1].split(':')[0]) if here else k] += s
            for q in set(here): inc[q] += s
        for c in n['children']: st.append((c, here))
walk(P['head']); T = sum(fn.values())
print('total %.0f MB, %.1f MB a second' % (T / 1e6, T / 1e6 / SEC))
for t, c, m in (('self', fn, 30), ('file', fl, 14), ('inclusive', inc, 30)):
    print('--', t); [print('%8.1f MB %5.1f %%  %s' % (v / 1e6, 100 * v / T, k)) for k, v in c.most_common(m)]
