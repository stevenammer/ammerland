#!/usr/bin/env python3
"""Owner prompts sorted by hand into one category each. ONE rater (Claude), not blinded.
Indexes refer to data/private/owner_prompts.json (time order)."""
import json, os, collections
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
CODES = {
 'run the agents (kick, refill, poll, route)': '0 1 2 3 7 8 9 10 11 12 14 15 19 21 22 23 24 42 43 44 45 46 52 66 71 72 75 80 81 82 85 87 99 100 103',
 'new feature or scope': '18 20 37 38 39 40 47 53 62 63 64 65 70 73 74 76 78 105 106',
 'quality bar or restating intent': '13 30 31 48 49 50 68 77 84 86 107',
 'status check': '5 6 16 17 25 26 27 28 29 41 67 83 90 95 97 98 102',
 'device, access, permission, install': '4 32 33 34 35 36 51 54 55 56 57 58 59 60 61 69 79 88 89 91 92 93 94 96 101 104',
}
p = json.load(open('data/private/owner_prompts.json'))[:108]
idx = [int(i) for v in CODES.values() for i in v.split()]
assert sorted(idx) == list(range(108)), (set(range(108)) - set(idx), [i for i, n in collections.Counter(idx).items() if n > 1])
out = {k: len(v.split()) for k, v in CODES.items()}
out['_new_scope_on_or_after_dec24_local'] = sum(p[int(i)]['time'] >= '2026-12-24T05:00' for i in CODES['new feature or scope'].split())
json.dump(out, open('data/prompt_codes.json', 'w'), indent=1); print(out)
