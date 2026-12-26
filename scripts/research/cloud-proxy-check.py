#!/usr/bin/env python3
"""Retrospective persistence / dew-point-spread benchmark, never a cloud forecast.
Input: IEM EPKK JSONL. Targets are subsequent METARs at exact 2, 6, 12 hours.
This tests archived observations available before each target, not archived TAFs.
"""
import collections
import datetime as dt
import json
import re
import sys

rows = {}
for line in open(sys.argv[1]):
    row = json.loads(line)
    t = dt.datetime.fromisoformat(row['at'].replace('Z', '+00:00'))
    if not dt.datetime(2021, 1, 1, tzinfo=dt.timezone.utc) <= t < dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc):
        continue
    tokens = row['raw'].split()
    layers = [int(m.group(1))*100 for x in tokens if (m := re.fullmatch(r'(?:BKN|OVC|VV)(\d{3})(?:CB|TCU)?', x))]
    clear = any(x in ('CAVOK', 'NSC', 'NCD', 'SKC') or re.fullmatch(r'(?:FEW|SCT)\d{3}(?:CB|TCU)?', x) for x in tokens)
    unknown = any(re.fullmatch(r'(?:BKN|OVC|VV)///(?:CB|TCU)?', x) for x in tokens)
    # An additional obscured layer could be lower than a known high layer.
    ceiling_low = True if layers and min(layers) < 200 else (
        None if unknown else (False if layers or clear else None)
    )
    temp = next((re.fullmatch(r'(M?\d{2})/(M?\d{2})', x) for x in tokens if re.fullmatch(r'(M?\d{2})/(M?\d{2})', x)), None)
    val = lambda x: -int(x[1:]) if x.startswith('M') else int(x)
    spread = val(temp.group(1)) - val(temp.group(2)) if temp else None
    rows[t] = (ceiling_low, spread)

def add(c, predicted, actual):
    c['n'] += 1
    c['events'] += int(actual)
    c['brier_sum'] += (int(predicted) - int(actual)) ** 2
    c['hits'] += int(predicted and actual)
    c['false_alarms'] += int(predicted and not actual)

def blank(): return {'n':0,'events':0,'brier_sum':0,'hits':0,'false_alarms':0}
result = {}
for horizon in (2,6,12):
    all_slices = collections.defaultdict(lambda: {'persistence':blank(),'spread_proxy':blank()})
    for t,(current,spread) in rows.items():
        # One origin every six hours limits (but does not eliminate) correlation.
        if t.minute or t.hour % 6 or current is None or spread is None: continue
        target = rows.get(t + dt.timedelta(hours=horizon))
        if target is None or target[0] is None: continue
        # Cloud-condensation estimate 125 m / °C; this is not a measured ceiling.
        proxy = max(0, spread) * 125 < 200 * .3048
        for key in ('all',f'month-{t.month:02}'):
            add(all_slices[key]['persistence'], current, target[0])
            add(all_slices[key]['spread_proxy'], proxy, target[0])
    result[str(horizon)] = dict(all_slices)
print(json.dumps({'description':'Known METAR at forecast origin versus later METAR; not TAF or observed forecasts', 'period':'2021-01-01 to 2025-12-31 UTC','thresholdFt':200,'results':result},indent=2))
