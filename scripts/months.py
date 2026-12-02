import sqlite3, json, collections
c = sqlite3.connect('db/custom.db')
cur = c.cursor()
cur.execute("SELECT tradesJson FROM BacktestRun ORDER BY runAt DESC LIMIT 1")
trades = json.loads(cur.fetchone()[0])

# تجميع شهري لكل استراتيجية
per = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0.0, 0]))  # strat -> month -> [trades, net, wins]
for t in trades:
    m = __import__('datetime').datetime.utcfromtimestamp(t['entryT']/1000).strftime('%Y-%m')
    d = per[t['strategy']][m]
    d[0] += 1
    d[1] += t['pnl']
    if t['pnl'] > 0:
        d[2] += 1

totals = {s: sum(v[1] for v in ms.values()) for s, ms in per.items()}
print("=== كل الاستراتيجيات: الصافي/عدد الصفقات ===")
for s, net in sorted(totals.items(), key=lambda x: -x[1]):
    n = sum(v[0] for v in per[s].values())
    print(f"  {s:>3}: net={net:9.2f}  trades={n:5d}")

# أسوأ 6 أشهر
monthly = collections.defaultdict(float)
for s, ms in per.items():
    for m, v in ms.items():
        monthly[m] += v[1]
worst = sorted(monthly.items(), key=lambda x: x[1])[:6]
print("\n=== أسوأ 6 أشهر ===")
for m, net in worst:
    print(f"  {m}: {net:.2f}")

for m, _ in worst[:3]:
    print(f"\n=== تفصيل {m} ===")
    rows = []
    for s, ms in per.items():
        if m in ms:
            n, net, w = ms[m]
            rows.append((net, s, n, w))
    for net, s, n, w in sorted(rows):
        wr = (w/n*100) if n else 0
        print(f"  {s:>3}: net={net:8.2f} trades={n:4d} win%={wr:5.1f}")

# أفضل استراتيجية لكل شهر خاسر
print("\n=== أفضل/أسوأ استراتيجية في كل شهر خاسر ===")
for m, _ in worst:
    rows = [(ms[m][1], s) for s, ms in per.items() if m in ms]
    rows.sort()
    print(f"  {m}: الأسوأ={rows[0][1]}({rows[0][0]:.1f})  الأفضل={rows[-1][1]}({rows[-1][0]:.1f})")