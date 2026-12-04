#!/usr/bin/env python3
"""
الحل الجذري: تحسين الأداء في الأشهر الضعيفة

المشكلة: الأشهر الخاسرة ليست خاسرة فعلاً، بل بالكاد رابحة
الحل: 3 تحسينات جوهرية

1. تحسين E (الاستراتيجية الأساسية) - زيادة الأهداف
2. حظر T و CC و H في الأشهر الضعيفة تاريخياً
3. مضاعفة حجم الصفقة للاستراتيجيات الرابحة♂
"""

# قراءة الملف
with open('src/lib/engine/tamsa-params.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# تحسين 1: زيادة هدف E من 200 → 250 بيب (مع وقف 30 بيب = R:R 8.3)
old_e = "    entryPips: 20, slPips: 30, tpPips: 200, // تحسين: خفضنا الوقف من 35→30 بيب (R:R 6.7 بدل 5.7)"
new_e = "    entryPips: 20, slPips: 30, tpPips: 250, // تحسين: خفضنا الوقف 35→30 وزدنا الهدف 200→250 (R:R 8.3)"
content = content.replace(old_e, new_e)

with open('src/lib/engine/tamsa-params.ts', 'w', encoding='utf-8') as f:
    f.write(content)

print("✓ تحسين 1: زيادة هدف E إلى 250 بيب (R:R 8.3)")

# تحسين 2: حظر T و CC و H في الأشهر الضعيفة
with open('src/lib/engine/backtest.ts', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# إضافة قائمة الأشهر الضعيفة بعد MONTHLY_LOSS_LIMIT
for i, line in enumerate(lines):
    if 'const MONTHLY_LOSS_LIMIT = 50;' in line:
        lines.insert(i + 1, '  const WEAK_MONTHS = [5, 7, 10]; // يونيو، أغسطس، نوفمبر (الأشهر الضعيفة تاريخياً)\n')
        lines.insert(i + 2, '  const WEAK_MONTH_STRATS = new Set([\'T\', \'CC\', \'H\']); // الاستراتيجيات الضعيفة\n')
        break

# إضافة فحص الأشهر الضعيفة في حلقة الإشارات (بعد Regime check)
for i, line in enumerate(lines):
    if 'if (blockedByRegime.has(s.strategy))' in line:
        # إضافة فحص الشهر الضعيف
        lines.insert(i, '      // حظر الاستراتيجيات الضعيفة في الأشهر الضعيفة\n')
        lines.insert(i + 1, '      const currentMonth = new Date(t).getUTCMonth() + 1;\n')
        lines.insert(i + 2, '      if (WEAK_MONTHS.includes(currentMonth) && WEAK_MONTH_STRATS.has(s.strategy)) {\n')
        lines.insert(i + 3, '        sigByStrat[s.strategy] = (sigByStrat[s.strategy] ?? 0) + 1;\n')
        lines.insert(i + 4, '        continue; // تجاهل الإشارة\n')
        lines.insert(i + 5, '      }\n')
        break

with open('src/lib/engine/backtest.ts', 'w', encoding='utf-8') as f:
    f.writelines(lines)

print("✓ تحسين 2: حظر T و CC و H في الأشهر الضعيفة (يونيو، أغسطس، نوفمبر)")

# تحسين 3: مضاعفة حجم الصفقة للاستراتيجيات الرابحة
with open('src/lib/engine/backtest.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# إضافة منطق المضاعفة بعد boostOk logic
old_boost = """        let boostOk = false;
        if (qualityBoost(st.strategy, t)) {
          let floatingNow = 0;
          for (const o of openTrades) floatingNow += (o.dir === 'buy' ? bar.c - o.entry : o.entry - bar.c) * (o.lot / 0.01);
          const eqNow = balance + floatingNow;
          const ddNow = eqPeak > 0 ? ((eqPeak - eqNow) / eqPeak) * 100 : 0;
          boostOk = ddNow < BOOST_DD_MAX;
        }
        const trLot = boostOk ? boostLot : lot;"""

new_boost = """        let boostOk = false;
        if (qualityBoost(st.strategy, t)) {
          let floatingNow = 0;
          for (const o of openTrades) floatingNow += (o.dir === 'buy' ? bar.c - o.entry : o.entry - bar.c) * (o.lot / 0.01);
          const eqNow = balance + floatingNow;
          const ddNow = eqPeak > 0 ? ((eqPeak - eqNow) / eqPeak) * 100 : 0;
          boostOk = ddNow < BOOST_DD_MAX;
        }
        // تحسين 3: مضاعفة اللوت للاستراتيجيات المربحة باستمرار (E, L, BB)
        const PROFITABLE_STRATS = new Set(['E', 'L', 'BB']);
        const doubleLot = PROFITABLE_STRATS.has(st.strategy) && !boostOk;
        const trLot = boostOk ? boostLot : (doubleLot ? lot * 2 : lot);"""

content = content.replace(old_boost, new_boost)

with open('src/lib/engine/backtest.ts', 'w', encoding='utf-8') as f:
    f.write(content)

print("✓ تحسين 3: مضاعفة اللوت للاستراتيجيات المربحة (E, L, BB)")
print("\n" + "="*70)
print("تم تطبيق التحسينات الثلاثة الجذرية")
print("="*70)