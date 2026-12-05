# SEEChat - Start All Services
# Usage: Right-click -> Run with PowerShell, or: .\start-all.ps1

$ErrorActionPreference = "Continue"
$root = $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  SEEChat - Starting All Services" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. LiveKit Server
Write-Host "[1/4] Starting LiveKit Server..." -ForegroundColor Yellow
$livekit = Start-Process -FilePath "$root\livekit\livekit-server.exe" -PassThru -WindowStyle Minimized
Write-Host "  LiveKit PID: $($livekit.Id)" -ForegroundColor Green

# 2. Backend (NestJS)
Write-Host "[2/4] Starting Backend (NestJS)..." -ForegroundColor Yellow
$backend = Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npx nest start" -PassThru -WindowStyle Normal
Write-Host "  Backend PID: $($backend.Id)" -ForegroundColor Green

# 3. Web App (Vite)
Write-Host "[3/4] Starting Web App (Vite)..." -ForegroundColor Yellow
$webapp = Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$root\frontend\web-app'; npx vite --host" -PassThru -WindowStyle Normal
Write-Host "  Web App PID: $($webapp.Id)" -ForegroundColor Green

# 4. Admin Panel (Vite)
Write-Host "[4/4] Starting Admin Panel (Vite)..." -ForegroundColor Yellow
$admin = Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd '$root\frontend\admin-panel'; npx vite --host" -PassThru -WindowStyle Normal
Write-Host "  Admin Panel PID: $($admin.Id)" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  All services started!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Backend:      http://localhost:3000/api/v1" -ForegroundColor White
Write-Host "  Web App:      http://localhost:5173" -ForegroundColor White
Write-Host "  Admin Panel:  http://localhost:5174" -ForegroundColor White
Write-Host "  LiveKit:      ws://localhost:7880" -ForegroundColor White
Write-Host ""
Write-Host "  Press any key to stop all services..." -ForegroundColor Red
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

# Stop all
Write-Host ""
Write-Host "Stopping all services..." -ForegroundColor Red
Stop-Process -Id $livekit.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $webapp.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $admin.Id -Force -ErrorAction SilentlyContinue
Write-Host "All services stopped." -ForegroundColor Green