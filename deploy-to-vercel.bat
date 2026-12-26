@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   Wrap Battle - Deploy to Vercel
echo ========================================
echo.

git config user.name "0x30K"
git config user.email "olifedigital@gmail.com"

echo Checking repository status...
git status -s
echo.

set /p MSG="Commit message (press Enter for default): "
if "%MSG%"=="" set MSG=chore: Deploy update to Vercel

git add -A
git diff --cached --quiet
if %errorlevel%==0 (
    echo No new changes to commit. Pushing existing commits...
) else (
    git commit -m "%MSG%"
    if errorlevel 1 (
        echo.
        echo [ERROR] Commit failed.
        pause
        exit /b 1
    )
)

echo.
echo Pushing to GitHub (origin main) as 0x30K ^<olifedigital@gmail.com^>...
git push origin main
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed. Check your GitHub login or connection.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Pushed! Vercel is now deploying...
echo   https://wrap-battle.vercel.app
echo ========================================
echo.
pause
