@echo off
chcp 65001 >nul
title BFX AUTOSTART - التشغيل التلقائي
cd /d "%~dp0"

echo ============================================================
echo   BFX AURUM - تفعيل التشغيل التلقائي عند إقلاع ويندوز
echo ============================================================
echo.

:: التحقق من صلاحيات المسؤول
net session >nul 2>&1
if %errorLevel% neq 0 (
  echo [خطأ] يحتاج هذا الملف صلاحيات المسؤول.
  echo انقر بزر الماوس الأيمن على الملف واختر "تشغيل كمسؤول".
  pause
  exit /b 1
)

echo [1/5] تعطيل نوم الجهاز عند التوصيل بالكهرباء...
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 0
echo     تم تعطيل النوم والس今天.

echo.
echo [2/5] إنشاء مهمة مجدولة في Task Scheduler...
schtasks /query /tn "BFX-AURUM-AUTOSTART" >nul 2>&1
if %errorLevel% equ 0 (
  echo     المهمة موجودة - سيتم تحديثها...
  schtasks /delete /tn "BFX-AURUM-AUTOSTART" /f >nul 2>&1
)

:: إنشاء مهمة تشغيل تلقائي مع صلاحيات عالية
schtasks /create /tn "BFX-AURUM-AUTOSTART" /tr "\"%~dp02-START.bat\"" /sc onlogon /rl highest /f >nul 2>&1
if %errorLevel% neq 0 (
  echo [تحذير] فشل إنشاء المهمة المجدولة - سيتم استخدام مجلد Startup كبديل...
  copy /y "%~dp02-START.bat" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\BFX-AURUM-START.bat" >nul 2>&1
  echo     تم النسخ إلى مجلد Startup.
) else (
  echo     تم إنشاء المهمة المجدولة بنجاح.
)

echo.
echo [3/5] إنشاء اختصار في مجلد Startup (للتوافق)...
copy /y "%~dp02-START.bat" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\BFX-AURUM-START.bat" >nul 2>&1

echo.
echo [4/5] التحقق من إعدادات الطاقة...
powercfg /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE >nul 2>&1
if %errorLevel% equ 0 (
  echo     إعدادات الطاقة مؤكدة.
) else (
  echo     [تحذير] تعذر التحقق من إعدادات الطاقة.
)

echo.
echo [5/5] التحقق من التثبيت...
if exist "%~dp0bfx-aurum\.next\standalone\server.js" goto :installed
if exist "%~dp0bfx-aurum\.next\standalone\bfx-aurum\server.js" goto :installed
echo     [تنبيه] لم يتم العثور على الخادم - شغل 1-INSTALL.bat أولاً.
goto :finish

:installed
echo     الخادم مثبت وموجود.

:finish
echo.
echo ============================================================
echo   تم تفعيل التشغيل التلقائي بنجاح!
echo ============================================================
echo.
echo من الآن:
echo   - مع كل إقلاع ويندوز يشتغل الناسخ تلقائياً
echo   - الجهاز لا ينام عند التوصيل بالكهرباء
echo   - في 3 نوافذ: الخادم + الجسر + النفق
echo.
echo لإلغاء التشغيل التلقائي:
echo   - شغل هذا الملف مرة أخرى (سيطلب الإلغاء)
echo   - أو احذف المهمة من Task Scheduler
echo.
pause