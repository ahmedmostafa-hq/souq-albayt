#!/usr/bin/env python3
"""Restore check: read a backup snapshot and verify it can rebuild the store data."""
import json, os, sys, glob

def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)

def main(snap_dir):
    need = ['products','sales','sale_items','returns','return_items','profiles','suggestions','settings']
    data, problems = {}, []
    for t in need:
        p = os.path.join(snap_dir, t + '.json')
        if not os.path.exists(p):
            problems.append(f'missing file {t}.json'); continue
        try:
            data[t] = load(p)
        except Exception as e:
            problems.append(f'{t}.json unreadable: {e}')
    if problems:
        print('FAIL', problems); return 1
    for t in need:
        print(f'{t}: {len(data[t])} rows')
    sale_ids = {s['id'] for s in data['sales']}
    orphan = [i for i in data['sale_items'] if i.get('sale_id') not in sale_ids]
    if orphan: problems.append(f'{len(orphan)} sale_items point at a missing sale')
    ret_ids = {r['id'] for r in data['returns']}
    orphan_r = [i for i in data['return_items'] if i.get('return_id') not in ret_ids]
    if orphan_r: problems.append(f'{len(orphan_r)} return_items point at a missing return')
    by_sale = {}
    for i in data['sale_items']:
        by_sale.setdefault(i['sale_id'], []).append(i)
    bad = 0
    for s in data['sales']:
        items = by_sale.get(s['id'], [])
        calc = round(sum(float(i['price']) * float(i['qty']) for i in items), 2)
        sub = round(float(s.get('subtotal') or 0), 2)
        if items and abs(calc - sub) > 0.05: bad += 1
    if bad: problems.append(f'{bad} sales whose item sum != subtotal')
    stext = json.dumps(data['settings'], ensure_ascii=False)
    for b in ('dump_key','watch_key','sb_secret','service_role'):
        if b in stext: problems.append(f'settings snapshot leaks {b}')
    rec = os.path.join(snap_dir, 'receipts')
    on_orders = [s for s in data['sales'] if s.get('receipt_url')]
    files = [f for f in os.listdir(rec) if f != '_manifest.json'] if os.path.isdir(rec) else []
    print(f'orders with a transfer screenshot: {len(on_orders)}; files copied: {len(files)}')
    if len(on_orders) > len(files): problems.append(f'{len(on_orders)-len(files)} screenshots missing')
    print()
    if problems:
        print('RESTORE CHECK: FAIL')
        for p in problems: print(' -', p)
        return 1
    print('RESTORE CHECK: PASS - snapshot is complete and internally consistent')
    return 0

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob('/tmp/bk/data/*'))[-1]
    sys.exit(main(d))
