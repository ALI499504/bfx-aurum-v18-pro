#!/usr/bin/env python3

# تحسين 3: إضافة حد الخسارة الشهري
with open('src/lib/engine/backtest.ts', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# إدراج متغيرات حد الخسارة الشهري بعد weekStopped
insert_pos = None
for i, line in enumerate(lines):
    if 'let weekStopped = false;' in line:
        insert_pos = i + 1
        break

if insert_pos:
    lines.insert(insert_pos, '  let monthStopped = false; // حد الخسارة الشهري\n')
    lines.insert(insert_pos + 1, '  let monthPnl = 0;\n')
    lines.insert(insert_pos + 2, '  let monthKeyPrev = \'\';\n')
    lines.insert(insert_pos + 3, '  const MONTHLY_LOSS_LIMIT = 50; // $50 حد أقصى شهري\n')

# إضافة تتبع monthPnl في doClose (بعد weekPnl += tr.pnl)
for i, line in enumerate(lines):
    if 'weekPnl += tr.pnl;' in line:
        lines.insert(i + 1, '    monthPnl += tr.pnl; // تتبع الخسارة الشهرية\n')
        break

# إضافة فحص حد الخسارة الشهرية (بعد weekStopped check)
for i, line in enumerate(lines):
    if "if (weekStopped)" in line and "continue;" in line:
        lines.insert(i + 1, '        if (monthStopped) { bump(\'monthlyStop\'); logBlock(\'monthlyStop\', t, st); continue; } // حد الخسارة الشهري\n')
        break

# إضافة منطق العتبة الشهرية (بعد dayFuseBlocked check)
for i, line in enumerate(lines):
    if 'if (dayFuseBlocked && !wasDayFuse)' in line:
        lines.insert(i + 1, '      // حد الخسارة الشهري: يمنع الدخول الجديد إذا تجاوزت الخسارة المحققة + العائمة الحد\n')
        lines.insert(i + 2, '      if (!monthStopped && (monthPnl + floatingAll) <= -MONTHLY_LOSS_LIMIT) monthStopped = true;\n')
        break

# إضافة monthKeyPrev logic (بعد dayKey logic)
for i, line in enumerate(lines):
    if 'dayKey = new Date(dn * 86400e3).toISOString().slice(0, 10);' in line:
        lines.insert(i + 1, '      const mk = new Date(t).toISOString().slice(0, 7); // YYYY-MM\n')
        lines.insert(i + 2, '      if (mk !== monthKeyPrev) {\n')
        lines.insert(i + 3, '        monthKeyPrev = mk;\n')
        lines.insert(i + 4, '        monthPnl = 0;\n')
        lines.insert(i + 5, '        monthStopped = false;\n')
        lines.insert(i + 6, '      }\n')
        break

with open('src/lib/engine/backtest.ts', 'w', encoding='utf-8') as f:
    f.writelines(lines)

print("✓ تحسين 3: تم إضافة حد الخسارة الشهري")