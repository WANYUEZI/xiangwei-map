@echo off
chcp 65001 >nul
echo 正在启动乡味地图 Web 管理后台...
echo.
set "DIR=%~dp0\..\web-admin"

REM 尝试用 Python 启动
python -m http.server 8080 --directory "%DIR%" 2>nul
if %errorlevel% == 0 goto done

REM 尝试用 Node 启动
node -e "require('http').createServer((req,res)=>{const fs=require('fs'),path=require('path'),url=req.url==='/'?'/index.html':req.url;const f=path.join(process.argv[1],url);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end()}else{res.writeHead(200);res.end(d)}})}).listen(8080)" "%DIR%" 2>nul
if %errorlevel% == 0 goto done

echo 未能自动启动服务器，请手动安装 Python 后重试
echo 或者直接用微信开发者工具打开 web-admin/index.html
pause
exit /b 1

:done
echo.
echo ===========================================
echo  管理后台已启动，请用浏览器访问：
echo  http://localhost:8080
echo ===========================================
echo.
echo 按任意键关闭服务器...
pause >nul