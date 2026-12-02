@echo off
chcp 65001 >nul
title BFX STOP - إيقاف الناسخ
cd /d "%~dp0"

echo ============================================================
echo   BFX AURUM - إيقاف جميع الخدمات
echo ============================================================
echo.

echo [1/3] إيقاف نوافذ الخادم والجسر والنفق...
taskkill /fi "WINDOWTITLE eq BFX*" /f >nul 2>&1
timeout /t 2 /nobreak >nul 2>&1

echo [2/3] إيقاف العمليات...
taskkill /im node.exe /f >nul 2>&1
taskkill /im cloudflared.exe /f >nul 2>&1
taskkill /im ngrok.exe /f >nul 2>&1
taskkill /im python.exe /f >nul 2>&1

echo [3/3] التحقق من الإيقاف...
timeout /t 2 /nobreak >nul 2>&1
netstat -ano 2>nul | findstr /C:":3000 " | findstr /C:"LISTENING" >nul 2>&1
if %errorLevel% equ 0 (
  echo [تحذير] المنفذ 3000 لا يزال مستخدماً - قد تحتاج إعادة المحاولة.
) else (
  echo     تم إيقاف جميع الخدمات بنجاح.
)

echo.
echo ============================================================
echo   تم الإيقاف.
echo ============================================================
echo.
echo لإعادة التشغيل:
echo   - دبل كليك على 2-START.bat
echo   - أو أعد تشغيل الحاسوب (إذا كان التشغيل التلقائي مفعلاً)
echo.
pause