@echo off
chcp 65001 >nul
set PATH=D:\node;%PATH%
cd /d "%~dp0"
echo ===================================================
echo   研词译境 · 考研英语语境背词工具
echo   电脑访问: http://localhost:3000
echo   手机同Wi-Fi访问: 请查看下方局域网 IPv4 地址:3000
echo ===================================================
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do echo   局域网地址: http:%%a:3000
echo.
npm run start -- -H 0.0.0.0 -p 3000
pause
