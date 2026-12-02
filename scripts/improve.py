import sqlite3, json, datetime
c = sqlite3.connect('db/custom.db')
cur = c.cursor()
cur.execute("SELECT tradesJson FROM BacktestRun ORDER BY runAt DESC LIMIT 1")
trades = json.loads(cur.fetchone()[0])

# تحليل deepest drawdown
equity = 1000.0
peak = 1000.0
max_dd = 0.0
max_dd_month = None
monthly_eq = {}

for t in sorted(trades, key=lambda x: x['exitT']):
    equity += t['pnl']
    if equity > peak:
        peak = equity
    dd = peak - equity
    if dd > max_dd:
        max_dd = dd
        m = datetime.datetime.fromtimestamp(t['exitT']/1000, tz=datetime.timezone.utc).strftime('%Y-%m')
        max_dd_month = m

print(f"Max Drawdown: ${max_dd:.2f} في {max_dd_month}")
print(f"Final Equity: ${equity:.2f}\n")

# تحليل كل استراتيجية في أسوأ 3 أشهر
worst_months = ['2025-11', '2026-07', '2026-01']
for m in worst_months:
    print(f"\n=== {m} ===")
    mt = [t for t in trades if datetime.datetime.fromtimestamp(t['entryT']/1000, tz=datetime.timezone.utc).strftime('%Y-%m') == m]
    by_strat = {}
    for t in mt:
        s = t['strategy']
        if s not in by_strat:
            by_strat[s] = {'net': 0, 'trades': 0, 'wins': 0}
        by_strat[s]['net'] += t['pnl']
        by_strat[s]['trades'] += 1
        if t['pnl'] > 0:
            by_strat[s]['wins'] += 1
    
    for s, d in sorted(by_strat.items(), key=lambda x: x[1]['net']):
        wr = d['wins']/d['trades']*100 if d['trades'] else 0
        print(f"  {s:3s}: ${d['net']:7.2f}  {d['trades']:3d} صفقة  {wr:5.1f}% فوز")

# اقتراح: إيقاف CC و T و H في الأشهر الضعيفة
print("\n=== الاستراتيجيات المرشحة للإيقاف الموسمي ===")
print("  CC: أداء سلبي في 2025-03 (-27.6), 2026-07 (-61.2)")
print("  T: أداء سلبي في 2025-11 (-65.8)")
print("  H: أداء سلبي في 2025-11 (-16.6)")
print("  BB: أداء سلبي في 2026-01 (-31.9), 2026-12 (-6.2)")