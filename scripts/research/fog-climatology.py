#!/usr/bin/env python3
"""Rebuild the EPKK climatology from IEM METAR JSONL records (at, raw).

Usage: python3 scripts/research/fog-climatology.py INPUT.jsonl > OUTPUT.json
Records are UTC, grouped by Europe/Warsaw local month and hour. The input must
cover 2021-01-01 through 2025-12-31 UTC; the endpoint dates are documented in
metadata. Only reports with a parsed prevailing visibility enter the denominator.
"""
import collections
import datetime as dt
import hashlib
import json
import re
import sys
from zoneinfo import ZoneInfo

path = sys.argv[1]
raw_bytes = open(path, 'rb').read()
rows = {}
for line in raw_bytes.splitlines():
    row = json.loads(line)
    t = dt.datetime.fromisoformat(row['at'].replace('Z', '+00:00'))
    if dt.datetime(2021, 1, 1, tzinfo=dt.timezone.utc) <= t < dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc):
        rows[row['at']] = (t, row['raw'])
if len(rows) < 80000:
    raise SystemExit('Incomplete source file: expected five years of observations')
counts = [[{'fog': 0, 'observations': 0} for _ in range(4)] for _ in range(12)]
missing = 0
for t, raw in rows.values():
    tokens = raw.split()
    # The four-digit visibility follows the wind, never a runway/RVR group.
    wind = next((i for i, x in enumerate(tokens) if re.fullmatch(r'(?:\d{3}|VRB)\d{2,3}(?:G\d{2,3})?(?:KT|MPS)', x)), None)
    rest = tokens[wind + 1:] if wind is not None else []
    visibility = next((9999 if x == 'CAVOK' else int(x) for x in rest if x == 'CAVOK' or re.fullmatch(r'\d{4}', x)), None)
    if visibility is None:
        missing += 1
        continue
    local = t.astimezone(ZoneInfo('Europe/Warsaw'))
    cell = counts[local.month - 1][local.hour // 6]
    cell['observations'] += 1
    if visibility < 1000 and any(x in ('FG', 'FZFG') for x in tokens):
        cell['fog'] += 1
result = {'source': 'Iowa Environmental Mesonet, EPKK METAR/SPECI',
          'fromUtc': '2021-01-01T00:00:00Z', 'untilUtcExclusive': '2026-01-01T00:00:00Z',
          'timezone': 'Europe/Warsaw', 'sha256': hashlib.sha256(raw_bytes).hexdigest(),
          'reports': len(rows), 'excludedNoVisibility': missing, 'cells': counts}
print(json.dumps(result, ensure_ascii=False, indent=2))
