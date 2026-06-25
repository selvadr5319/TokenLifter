# 🏋️ ChibiClaude — Claude Code Usage Character

A floating always-on-top anime chibi weightlifter that **auto-reacts to your Claude Code usage** — exact model detection, exact token counts, zero guessing.

---

## How It Works

```
Claude Code  →  localhost:7891 (ChibiClaude proxy)  →  api.anthropic.com
                        ↓
                 Reads model + tokens
                        ↓
                 Updates character in real-time
```

ChibiClaude runs a tiny local proxy. When you launch Claude Code through it, every API request passes through — the proxy reads the model name and token counts, then updates the character. Claude Code works exactly the same, zero difference.

**What gets tracked (100% accurate):**
- ✅ Exact model (Haiku / Sonnet / Opus) — auto-switches character color
- ✅ Exact input + output token counts
- ✅ Message count
- ✅ Real-time updates on every API call

---

## Quick Start

### 1. Install & run ChibiClaude

```bash
cd chibi-claude
npm install
npm start
```

The floating character appears in the bottom-right corner.

### 2. Launch Claude Code through the proxy

**Option A — Use the launcher script:**
```bash
# Windows CMD
start-claude.bat

# PowerShell
.\start-claude.ps1
```

**Option B — Manual (any terminal):**
```bash
# Windows CMD
set ANTHROPIC_BASE_URL=http://127.0.0.1:7891 && claude

# PowerShell
$env:ANTHROPIC_BASE_URL="http://127.0.0.1:7891"; claude

# Mac/Linux
ANTHROPIC_BASE_URL=http://127.0.0.1:7891 claude
```

**Option C — Click the green bar in ChibiClaude** to copy the command.

### 3. Use Claude Code normally

Every message you send will be tracked. The character auto-detects:
- Which model you're using → outfit color changes
- How many tokens → character strains more

---

## Character States

| Usage % | State | Character |
|---------|-------|-----------|
| 0–30% | Easy | Standing tall, smiling 😊 |
| 30–60% | Moderate | Feeling the burn 😤 |
| 60–85% | Struggle | Sweating, squatting 😫 |
| 85–99% | Critical | Shaking, sparks, red eyes 🔴 |
| 100% | Dead | Flat on ground 💀 |

## Model Colors

| Model | Color | Token Limit |
|-------|-------|------------|
| Haiku | 🔵 Blue | 4,000 tokens |
| Sonnet | 🟡 Amber | 8,000 tokens |
| Opus | 🟣 Purple | 12,000 tokens |

---

## Features

- **♂/♀ Toggle** — switch between male and female characters
- **Auto model detection** — outfit changes when Claude Code switches models
- **Always on top** — floats above all windows
- **Draggable** — grab the title bar, move anywhere
- **System tray** — right-click for menu, click to show/hide
- **Debug panel** — press D to see real-time proxy logs
- **F12** — open Chrome DevTools for debugging
- **Reset** — revive the character, zero the counters

---

## Build Installer (.exe)

```bash
npm run build
```

Creates `dist/ChibiClaude Setup 1.0.0.exe` — installs with Desktop shortcut.

---

## Troubleshooting

**Character not reacting?**
- Check the green bar says "🟢 Connected"
- Press D to open debug panel — see if requests are arriving
- Make sure you started Claude Code with `ANTHROPIC_BASE_URL` set

**Port 7891 already in use?**
- Another ChibiClaude instance is running. Close it first.

**Claude Code says "connection refused"?**
- ChibiClaude must be running BEFORE you start Claude Code

**F12 not working?**
- Click inside the character window first, then press F12
