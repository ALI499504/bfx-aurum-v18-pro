@echo off
chcp 65001 >nul
title BFX AURUM SERVER - خادم الناسخ
cd /d "%~dp0"
setlocal enabledelayedexpansion

rem ============================================================
rem  BFX AURUM - التشغيل التلقائي مع إعادة التشغيل التلقائي
rem  يعمل في الخلفية حتى عند إغلاق النافذة
rem ============================================================

set "ROOT=%CD%"

rem --- التحقق من التثبيت ---
if exist "%ROOT%\bfx-aurum\.next\standalone\server.js" goto srv_ok
if exist "%ROOT%\bfx-aurum\.next\standalone\bfx-aurum\server.js" goto srv_ok
echo [خطأ] لم يتم التثبيت بعد — شغّل 1-INSTALL.bat أولاً.
pause
exit /b 1

:srv_ok

rem --- حارس التشغيل المزدوج ---
netstat -ano 2>nul | findstr /C:":3000 " | findstr /C:"LISTENING" >nul 2>&1 && (
  echo الناسخ يعمل أصلاً على المنفذ 3000 — لا حاجة لتشغيله again.
  exit /b 0
)

rem --- إعداد البيئة ---
set "PATH=%ROOT%\runtime\node;%PATH%"
set "NODE_ENV=production"
set "PORT=3000"
set "DATABASE_URL=file:!ROOT:\=/!bfx-aurum/db/custom.db"
if exist "%ROOT%\password.txt" set /p SITE_PASSWORD=<"%ROOT%\password.txt"

rem --- تشغيل الجسر في الخلفية ---
echo تشغيل الجسر المحلي...
start "BFX BRIDGE" /min cmd /c "%ROOT%\START-BRIDGE-LOCAL.bat"

rem --- تشغيل النفق في الخلفية ---
echo تشغيل النفق العام...
start "BFX TUNNEL" /min cmd /c "%ROOT%\START-TUNNEL.bat"

rem --- انتظار قليل ثم فتح المتصفح ---
timeout /t 6 /nobreak >nul
start "" "http://localhost:3000"

rem --- تشغيل الخادم مع إعادة التشغيل التلقائي ---
cd /d "%ROOT%\bfx-aurum"
set "SRV=.next\standalone\server.js"
if exist ".next\standalone\bfx-aurum\server.js" set "SRV=.next\standalone\bfx-aurum\server.js"

:loop
echo [%date% %time%] خادم الناسخ يعمل على المنفذ 3000
echo لا تغلق هذه النافذة — الناسخ يعمل في الخلفية.
node %SRV%
echo [%date% %time%] الخادم توقف — إعادة تشغيل تلقائية بعد 10 ثوانٍ...
timeout /t 10 /nobreak >nul
goto loop