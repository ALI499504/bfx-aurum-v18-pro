#!/usr/bin/env python3
import re

# تحسين 2: تعديل Regime blocks
with open('src/lib/engine/backtest.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# استبدال range_low_vol
content = re.sub(
    r"(case 'range_low_vol':\n\s*//[^\n]+\n\s*)return new Set\(\['AA', 'W', 'X', 'Y'\]\);",
    r"\1return new Set(['AA', 'W', 'X', 'Y', 'CC']);",
    content
)

# استبدال range_high_vol
content = re.sub(
    r"(case 'range_high_vol':\n\s*)return new Set\(\['AA', 'W', 'X', 'Y'\]\);",
    r"\1return new Set(['AA', 'W', 'X', 'Y', 'CC']);",
    content
)

# استبدال weak_bull/bear
content = re.sub(
    r"(case 'weak_bull':\n\s*case 'weak_bear':\n\s*)return new Set\(\['AA', 'W', 'X', 'Y'\]\);",
    r"\1// الضعيفة: T و H تفشل في الترند الضعيف\n      return new Set(['AA', 'W', 'X', 'Y', 'T', 'H']);",
    content
)

with open('src/lib/engine/backtest.ts', 'w', encoding='utf-8') as f:
    f.write(content)

print("✓ تحسين 2: تم تعديل Regime blocks")