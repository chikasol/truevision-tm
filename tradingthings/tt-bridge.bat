@echo off
title TradingThings -> TrueVision TM
cd /d "%~dp0"
python -c "import websockets" 2>nul || pip install websockets
python tt-bridge.py %*
pause
