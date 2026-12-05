@echo off
chcp 65001 >nul
title SEEChat Platform (Single Window)
cd /d C:\SEEChat
node start-all.mjs
pause
