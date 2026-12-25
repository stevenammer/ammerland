#!/usr/bin/env python3
"""Rebuild every dataset from primary logs. Run: python3 -I scripts/extract.py
data/        aggregate numbers, no prompt text
data/private owner prompts and agent task text (git-ignored, never publish)"""
import json, glob, os, re, csv, subprocess, collections, datetime as dt
H = os.path.expanduser
OUT = H('~/research/ammerland-study/data')
PROJ = H('~/.claude/projects/-home-steven')
SESSIONS = {'build': '9d86914a-da8d-4f92-9e1c-5c7ca8dcc6d2', 'finish': 'aa617d1f-4dd6-4a9d-aafb-bad3023ebd63'}
REPO, HEAD = H('~/kid-effort'), '480a811'

def ts(s): return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))

def transcript(path):
    usage, tools, times, models = {}, collections.Counter(), [], collections.Counter()
    errors = denied = commits = 0
    first_text, calls = None, {}
    for line in open(path):
        try: d = json.loads(line)
        except ValueError: continue
        if d.get('timestamp'): times.append(ts(d['timestamp']))
        m = d.get('message') or {}
        c = m.get('content')
        if d.get('type') == 'assistant':
            u = m.get('usage') or {}
            if m.get('id') and u:
                prev = usage.get(m['id'], {})
                usage[m['id']] = {k: max(prev.get(k, 0), u.get(k) or 0) for k in
                    ('input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens')}
                usage[m['id']]['model'] = m.get('model')
            for b in c if isinstance(c, list) else []:
                if b.get('type') == 'tool_use' and b['id'] not in calls:
                    calls[b['id']] = b['name']; tools[b['name']] += 1
                    cmd = str(b.get('input', {}).get('command', ''))
                    if b['name'] == 'Bash' and re.search(r'\bgit\b[^\n;&|]*\bcommit\b', cmd): commits += 1
        elif d.get('type') == 'user':
            if first_text is None and isinstance(c, str): first_text = c
            for b in c if isinstance(c, list) else []:
                if b.get('type') == 'tool_result' and b.get('is_error'):
                    errors += 1
                    if re.search(r"denied|doesn't want to proceed", str(b.get('content'))[:400]): denied += 1
    tok = collections.Counter()
    for u in usage.values():
        if u['model'] != '<synthetic>': models[u['model']] += 1
        for k, v in u.items():
            if k != 'model': tok[k] += v
    times.sort()
    active = sum(min((b - a).total_seconds(), 300) for a, b in zip(times, times[1:]))
    return dict(start=times[0].isoformat() if times else '', end=times[-1].isoformat() if times else '',
        wall_min=round((times[-1] - times[0]).total_seconds() / 60, 1) if times else 0,
        active_min=round(active / 60, 1), api_messages=len(usage), model=(models.most_common(1) or [('', 0)])[0][0],
        input=tok['input_tokens'], cache_write=tok['cache_creation_input_tokens'],
        cache_read=tok['cache_read_input_tokens'], output=tok['output_tokens'],
        tool_calls=sum(tools.values()), tool_errors=errors, denied=denied, commit_cmds=commits,
        tools=dict(tools)), first_text

ROLES = [('judge/review', r'judge|review|audit|critic|verify|check|redteam|red-team|grade'),
         ('test-writing', r'acceptance|hidden|write tests|tests for'),
         ('fix', r'\bfix|repair|bug|polish')]
def role(desc):
    for name, pat in ROLES:
        if re.search(pat, desc, re.I): return name
    return 'build/other'

agents, priv = [], []
for label, sid in SESSIONS.items():
    row, _ = transcript(f'{PROJ}/{sid}.jsonl')
    agents.append(dict(session=label, id=sid[:8], description='orchestrator', role='orchestrator', depth=0, **row))
    for f in sorted(glob.glob(f'{PROJ}/{sid}/subagents/**/agent-*.jsonl', recursive=True)):
        meta_path = f[:-6] + '.meta.json'
        meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
        row, task = transcript(f)
        desc = meta.get('description', '')
        agents.append(dict(session=label, id=os.path.basename(f)[6:14], description=desc, role=role(desc),
                           depth=meta.get('spawnDepth', ''), **row))
        priv.append(dict(id=agents[-1]['id'], description=desc, task=task))

prompts = []
for label, sid in SESSIONS.items():
    for line in open(f'{PROJ}/{sid}.jsonl'):
        d = json.loads(line)
        kind = (d.get('origin') or {}).get('kind')
        a = d.get('attachment') or {}
        if d.get('type') == 'user' and kind == 'human':
            c = d['message']['content']
            text = c if isinstance(c, str) else ' '.join(b.get('text', '') for b in c if b.get('type') == 'text')
        elif d.get('type') == 'attachment' and a.get('type') == 'queued_command' and (a.get('origin') or {}).get('kind') == 'human':
            text = a.get('prompt') if isinstance(a.get('prompt'), str) else json.dumps(a.get('prompt'))
        else: continue
        prompts.append(dict(session=label, time=d['timestamp'], text=text))
seen = set(); prompts = [p for p in sorted(prompts, key=lambda p: p['time']) if not (p['text'] in seen or seen.add(p['text']))]

def git(*a): return subprocess.run(['git', '-C', REPO, *a], capture_output=True, text=True, errors='replace').stdout
SKIP = re.compile(r'(^|/)(vendor|node_modules|assets|www|dist)/|package-lock\.json|\.(png|jpg|webp|mp3|ogg|wav|glb|gltf|ttf|woff2?|apk)$')
commits, cur = [], None
for line in git('log', HEAD, '--no-merges', '--numstat', '--format=@%h\t%aI\t%(trailers:key=Co-Authored-By,valueonly,separator=;)\t%s').splitlines():
    if line.startswith('@'):
        h, when, who, subj = line[1:].split('\t', 3)
        cur = dict(sha=h, time=when, model=who.split(' <')[0] or 'none', added=0, deleted=0, test_added=0, files=0,
                   fixlike=bool(re.search(r'\bfix|bug|broke|wrong|no longer|instead of|stops? |repair', subj, re.I)), subject=subj)
        commits.append(cur)
    elif line and cur:
        a, d, path = line.split('\t', 2)
        if a == '-' or SKIP.search(path): continue
        cur['files'] += 1; cur['added'] += int(a); cur['deleted'] += int(d)
        if re.search(r'(^|/)tests?/|\.test\.', path): cur['test_added'] += int(a)

by_sha = {c['sha']: c['model'] for c in commits}
surviving = collections.Counter()
for path in git('ls-tree', '-r', '--name-only', HEAD).splitlines():
    if SKIP.search(path) or not re.search(r'\.(js|mjs|css|html|java|gradle|json|py|sh)$', path): continue
    for line in git('blame', '--line-porcelain', HEAD, '--', path).splitlines():
        m = re.match(r'^([0-9a-f]{40}) \d+ \d+', line)
        if m: surviving[by_sha.get(m.group(1)[:7], 'merge/unmatched')] += 1

vault = []
for f in sorted(glob.glob(H('~/.local/share/hidden-acceptance/receipts/*-kid-*.json'))):
    d = json.load(open(f)); r = d.get('results') or {}
    vault.append(dict(job=d['job'], time=d['time'], head=d['target_head'][:7], status=d['status'],
                      passed=r.get('passed'), failed=r.get('failed'), errors=r.get('errors')))

def write(name, rows):
    with open(f'{OUT}/{name}', 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=[k for k in rows[0] if k != 'tools']); w.writeheader()
        for r in rows: w.writerow({k: v for k, v in r.items() if k != 'tools'})
write('agents.csv', agents); write('commits.csv', commits)
if vault: write('hidden_tests.csv', vault)
json.dump(dict(surviving), open(f'{OUT}/surviving_lines.json', 'w'), indent=1)
json.dump(prompts, open(f'{OUT}/private/owner_prompts.json', 'w'), indent=1)
json.dump(priv, open(f'{OUT}/private/agent_tasks.json', 'w'), indent=1)

def total(rows, key): return sum(r[key] for r in rows)
summary = {}
for field in ('model', 'role'):
    g = collections.defaultdict(list)
    for a in agents: g[a[field]].append(a)
    summary[field] = {k: {x: round(total(v, x), 1) for x in ('api_messages', 'input', 'cache_write', 'cache_read', 'output', 'tool_calls', 'tool_errors', 'active_min')} | {'agents': len(v)} for k, v in g.items()}
g = collections.defaultdict(list)
for c in commits: g[c['model']].append(c)
summary['commits'] = {k: dict(n=len(v), added=total(v, 'added'), deleted=total(v, 'deleted'), test_added=total(v, 'test_added'), fixlike=total(v, 'fixlike')) for k, v in g.items()}
summary['surviving_lines'] = dict(surviving); summary['owner_prompts'] = len(prompts)
summary['agents'] = len(agents); summary['first_commit'] = min(c['time'] for c in commits); summary['last_commit'] = max(c['time'] for c in commits)
json.dump(summary, open(f'{OUT}/summary.json', 'w'), indent=1)
print(json.dumps(summary, indent=1))
