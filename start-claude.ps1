# ChibiClaude - Claude Code Launcher (PowerShell)
# ================================================
# Starts Claude Code with proxy routing so ChibiClaude
# can track your real model + token usage.
#
# Usage:
#   .\start-claude.ps1              # start Claude Code
#   .\start-claude.ps1 "fix bug"    # start with a prompt

Write-Host ""
Write-Host "  ====================================" -ForegroundColor Cyan
Write-Host "   ChibiClaude - Claude Code Launcher" -ForegroundColor Cyan
Write-Host "  ====================================" -ForegroundColor Cyan
Write-Host ""

$env:ANTHROPIC_BASE_URL = "http://127.0.0.1:7891"

Write-Host "  Proxy:  $env:ANTHROPIC_BASE_URL" -ForegroundColor Green
Write-Host "  (Make sure ChibiClaude app is running!)" -ForegroundColor Yellow
Write-Host ""

# Pass through any arguments to claude
claude @args
