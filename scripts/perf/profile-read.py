# profile-read.py PROFILE.json [what] : reads a CPU profile of profile-drive.py
#   (none)  time by file, inclusive under the loop's stages, top self times
#   runs    the longest stretches each kind of work (streets, sink, world, gc, frame) kept the main thread, and how many over 8 / 16 ms
#   long [ms]  inside the street builder's stretches over ms (16): which section under buildSteps
# 21 Dec 2026: a hitch comes from the longest stretch, not from the total. See .claude/rules/performance.md.
import sys
WHAT = sys.argv[2] if len(sys.argv) > 2 else ''
if WHAT == 'runs':
    import json, sys, collections
    P = json.load(open(sys.argv[1])); N = {n['id']: n for n in P['nodes']}
    par = {}
    for n in P['nodes']:
        for c in n.get('children', []): par[c] = n['id']
    def cls(nid):
        k = nid; names = []
        while k is not None: names.append(N[k]['callFrame']['functionName']); k = par.get(k)
        top = names[0]
        if top == '(garbage collector)': return 'gc'
        if top in ('(idle)', '(program)'): return None
        if 'buildSteps' in names or 'work' in names: return 'streets'
        if 'sinkStep' in names: return 'sink'
        if 'pump' in names or 'makeBuildings' in names: return 'world'
        if 'frame' in names or 'loop' in names: return 'frame'
        return 'other'
    runs = collections.defaultdict(list); cur = None; acc = 0
    for s, d in zip(P['samples'], P['timeDeltas']):
        c = cls(s)
        if c == cur: acc += d
        else:
            if cur: runs[cur].append(acc / 1000)
            cur, acc = c, d
    for k, v in runs.items():
        v.sort(reverse=True)
        print(f'{k:8} total {sum(v):7.0f} ms  n {len(v):5}  longest {[round(x,1) for x in v[:8]]}  over8ms {sum(1 for x in v if x>8)} over16 {sum(1 for x in v if x>16)}')

elif WHAT == 'long':
    import json, sys, collections
    P = json.load(open(sys.argv[1])); N = {n['id']: n for n in P['nodes']}; TH = float(sys.argv[3]) if len(sys.argv) > 3 else 16
    par = {}
    for n in P['nodes']:
        for c in n.get('children', []): par[c] = n['id']
    def chain(nid):
        k = nid; out = []
        while k is not None:
            cf = N[k]['callFrame']; out.append((cf['functionName'] or 'anon') + ':' + cf['url'].split('/')[-1].split('?')[0].replace('.js','') + ':' + str(cf['lineNumber'] + 1)); k = par.get(k)
        return out
    def is_streets(ch): return any(x.startswith('buildSteps:') or x.startswith('work:roads') for x in ch)
    blocks = []; cur = None
    for s, d in zip(P['samples'], P['timeDeltas']):
        ch = chain(s); st = is_streets(ch)
        if st:
            if cur is None: cur = [0, collections.Counter()]
            cur[0] += d
            # the frame just under buildSteps (the section's callee) + leaf
            idx = next((i for i, x in enumerate(ch) if x.startswith('buildSteps:')), None)
            sect = ch[idx - 1] if idx else ch[0]
            cur[1][sect + ' <- ' + ch[0]] += d
        else:
            if cur: blocks.append(cur); cur = None
    agg = collections.Counter(); n = 0
    for ms, c in blocks:
        if ms / 1000 < TH: continue
        n += 1
        for k, v in c.items(): agg[k.split(' <- ')[0]] += v
    print(n, 'blocks over', TH, 'ms; time inside them by the section under buildSteps (ms):')
    for k, v in agg.most_common(25): print(f'{v/1000:8.0f}  {k}')
    print('longest five:')
    for ms, c in sorted(blocks, key=lambda b: -b[0])[:5]:
        print(round(ms / 1000, 1), [(k, round(v / 1000, 1)) for k, v in c.most_common(3)])

else:
    import json, sys, collections, re
    P = json.load(open(sys.argv[1])); N = {n['id']: n for n in P['nodes']}
    par = {}
    for n in P['nodes']:
        for c in n.get('children', []): par[c] = n['id']
    dt = P['timeDeltas']; S = P['samples']
    self = collections.Counter()
    for s, d in zip(S, dt): self[s] += d
    total = (P['endTime'] - P['startTime']) / 1000
    def name(n):
        cf = n['callFrame']; u = cf['url'].split('/')[-1].split('?')[0]
        return (cf['functionName'] or '(anon)') + ' ' + u + ':' + str(cf['lineNumber'] + 1)
    byfile = collections.Counter(); byfn = collections.Counter(); incl = collections.Counter()
    ROOTS = ['work', 'pump', 'buildSteps', 'tickReveal', 'render', 'sinkStep', 'makeBuildings', 'run']
    for nid, us in self.items():
        n = N[nid]; cf = n['callFrame']; u = cf['url'].split('/')[-1].split('?')[0] or cf['functionName']
        byfile[u] += us; byfn[name(n)] += us
        seen = set(); k = nid
        while k is not None:
            f = N[k]['callFrame']['functionName']
            if f in ROOTS and f not in seen: incl[f] += us; seen.add(f)
            k = par.get(k)
    print('total s', round(total / 1000, 1))
    print('-- by file (ms)');  [print(f'{v/1000:9.0f}  {k}') for k, v in byfile.most_common(22)]
    print('-- inclusive under'); [print(f'{v/1000:9.0f}  {k}') for k, v in incl.most_common()]
    print('-- top self');     [print(f'{v/1000:9.0f}  {k}') for k, v in byfn.most_common(40)]

