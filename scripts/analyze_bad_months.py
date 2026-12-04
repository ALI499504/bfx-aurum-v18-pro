import sqlite3, json, datetime

c = sqlite3.connect('db/custom.db')
cur = c.cursor()
cur.execute("SELECT tradesJson FROM BacktestRun ORDER BY runAt DESC LIMIT 1")
trades = json.loads(cur.fetchone()[0])

# الأشهر المحددة: 2025-06, 2025-08, 2025-11, 2026-07, 2026-12
target_months = ['2025-06', '2025-08', '2025-11', '2026-07', '2026-12']

print("=" * 70)
print("تحليل عميق للأشهر الخاسرة الكبيرة")
print("=" * 70)

for month in target_months:
    print(f"\n{'='*70}")
    print(f"شهر {month}")
    print(f"{'='*70}")
    
    mt = [t for t in trades if datetime.datetime.fromtimestamp(t['entryT']/1000, tz=datetime.timezone.utc).strftime('%Y-%m') == month]
    
    if not mt:
        print("  لا توجد صفقات")
        continue
    
    total_pnl = sum(t['pnl'] for t in mt)
    wins = [t for t in mt if t['pnl'] > 0]
    losses = [t for t in mt if t['pnl'] <= 0]
    
    print(f"\nالإجمالي:")
    print(f"  عدد الصفقات: {len(mt)}")
    print(f"  الرابحة: {len(wins)} ({len(wins)/len(mt)*100:.1f}%)")
    print(f"  الخاسرة: {len(losses)} ({len(losses)/len(mt)*100:.1f}%)")
    print(f"  صافي الربح/الخسارة: ${total_pnl:.2f}")
    
    # تحليل حسب الاستراتيجية
    by_strat = {}
    for t in mt:
        s = t['strategy']
        if s not in by_strat:
            by_strat[s] = {'trades': 0, 'pnl': 0.0, 'wins': 0, 'losses': 0}
        by_strat[s]['trades'] += 1
        by_strat[s]['pnl'] += t['pnl']
        if t['pnl'] > 0:
            by_strat[s]['wins'] += 1
        else:
            by_strat[s]['losses'] += 1
    
    print(f"\nحسب الاستراتيجية:")
    for s, d in sorted(by_strat.items(), key=lambda x: x[1]['pnl']):
        wr = d['wins']/d['trades']*100 if d['trades'] else 0
        print(f"  {s:3s}: ${d['pnl']:8.2f} | {d['trades']:3d} صفقة | {wr:5.1f}% فوز | {d['wins']:2d}ر {d['losses']:2d}خ")
    
    # أكبر 5 خسائر
    biggest_losses = sorted([t for t in mt if t['pnl'] < 0], key=lambda x: x['pnl'])[:5]
    if biggest_losses:
        print(f"\nأكبر 5 خسائر:")
        for t in biggest_losses:
            dt = datetime.datetime.fromtimestamp(t['entryT']/1000, tz=datetime.timezone.utc)
            print(f"  {t['strategy']:3s} | ${t['pnl']:7.2f} | {dt.strftime('%Y-%m-%d %H:%M')} | {t['dir']:4s} | SL={t['slPips']:.0f} بيب")
    
    # أكبر 5 مكاسب
    biggest_wins = sorted([t for t in mt if t['pnl'] > 0], key=lambda x: -x['pnl'])[:5]
    if biggest_wins:
        print(f"\nأكبر 5 مكاسب:")
        for t in biggest_wins:
            dt = datetime.datetime.fromtimestamp(t['entryT']/1000, tz=datetime.timezone.utc)
            print(f"  {t['strategy']:3s} | ${t['pnl']:7.2f} | {dt.strftime('%Y-%m-%d %H:%M')} | {t['dir']:4s} | SL={t['slPips']:.0f} بيب")

print(f"\n{'='*70}")
print("الخلاصة والتوصيات")
print(f"{'='*70}")