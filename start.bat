@echo off
cd /d "%~dp0"
where node >nul || goto missing
if not exist backend\node_modules\pg (
  call npm.cmd --prefix backend ci --no-audit --no-fund || goto missing
)
node backend\postgres.js || goto missing
where dotnet >nul || goto missing
dotnet build backend\Checker -c Release --nologo || goto missing
start "CoreTools C#" dotnet backend\Checker\bin\Release\net10.0\Checker.dll
start "CoreTools Node" node backend\server.js
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8765
exit /b

:missing
echo Check Node.js 24+, PostgreSQL 19 and .NET 10 SDK.
pause
