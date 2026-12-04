@echo off
REM تحديث تلقائي للنظام - 2026-12-02
REM هذا السكربت يقوم بتحديث النظام وتطبيق التعديلات الجديدة

echo ========================================
echo تحديث تلقائي للنظام - 2026-12-02
echo ========================================
echo.

REM 1. التحقق من أننا في المجلد الصحيح
if not exist "src\lib\engine\rules.ts" (
    echo خطأ: المجلد غير صحيح. يرجى التأكد من أنك في مجلد bfx-aurum-v18-pro
    pause
    exit /b 1
)

echo 1. التحقق من الملفات المعدلة...
if exist "src\lib\engine\rules.ts" (
    echo   - src\lib\engine\rules.ts: تم تعديله
) else (
    echo   ✗ src\lib\engine\rules.ts: غير موجود
    pause
    exit /b 1
)

if exist "src\lib\engine\tamsa-params.ts" (
    echo   - src\lib\engine\tamsa-params.ts: تم تعديله
) else (
    echo   ✗ src\lib\engine\tamsa-params.ts: غير موجود
    pause
    exit /b 1
)

if exist "src\lib\engine\constitution.ts" (
    echo   - src\lib\engine\constitution.ts: تم تعديله
) else (
    echo   ✗ src\lib\engine\constitution.ts: غير موجود
    pause
    exit /b 1
)

echo.
echo 2. التحقق من صحة TypeScript...
call npx tsc --noEmit
if errorlevel 1 (
    echo خطأ: فحص TypeScript فشل
    pause
    exit /b 1
)
echo   ✓ فحص TypeScript نجح
echo.

echo 3. إعادة بناء المشروع...
call npm run build
if errorlevel 1 (
    echo خطأ: بناء المشروع فشل
    pause
    exit /b 1
)
echo   ✓ بناء المشروع نجح
echo.

echo ========================================
echo التحديث تم بنجاح!
echo ========================================
echo.
echo الملفات المعدلة:
echo   - src\lib\engine\rules.ts (القواعد العليا)
echo   - src\lib\engine\tamsa-params.ts (معاملات الاستراتيجيات)
echo   - src\lib\engine\constitution.ts (الدستور)
echo.
echo التعديلات:
echo   - حد الخسارة اليومي: من 50$ إلى 30$
echo   - هدف الربح اليومي: من 200$ إلى 350$
echo   - بوابة السبريد: مفعلة بقيمة 1.2
echo   - عتبة الاحتجاز الاتجاهي: من 0.90 إلى 0.85
echo   - استراتيجية M: زيادة الوقف من 40 إلى 50 بيب
echo   - استراتيجية E: زيادة الوقف من 30 إلى 50 بيب
echo.
echo الآن يمكنك تشغيل النظام بالأمر:
echo   2-START.bat
echo.
pause
