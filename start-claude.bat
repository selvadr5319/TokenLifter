@echo off
echo.
echo  ====================================
echo   ChibiClaude - Claude Code Launcher
echo  ====================================
echo.
echo  Setting proxy to track your usage...
echo.

set ANTHROPIC_BASE_URL=http://127.0.0.1:7891

echo  ANTHROPIC_BASE_URL = %ANTHROPIC_BASE_URL%
echo.
echo  Starting Claude Code...
echo  (Make sure ChibiClaude app is running first!)
echo.
echo  ====================================
echo.

claude %*
