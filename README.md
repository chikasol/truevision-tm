# TrueVision TM — CME order flow on Vest Markets perps

A Chrome / Edge extension (Manifest V3) that draws live CME order flow on top of the
[Vest Markets](https://vestmarkets.com) perpetuals chart (NAS100-PERP / SP500-PERP).

Part of **The Range** trading course by TrueVision, built for Vietnamese
futures traders who trade NQ / ES exposure through perps.

## What it does

- **Order flow overlay** from CME futures, mapped onto the perp price: footprint, delta, CVD, DOM ladder,
  Time & Sales. Data comes from one of:
  - a local ATAS X bridge (`localhost:5311`, the `RangeL2Bridge` indicator in `atas/`, default source),
  - a local Rithmic or TradingThings bridge (`127.0.0.1:5312`, scripts in `rithmic/` and `tradingthings/`).
- **Read-only**: it never logs in, reads balances or places orders.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, choose this folder.
3. Open the Vest trade page, the panel appears on the chart. Start the ATAS X bridge or the TradingThings bridge first.

Vietnamese guide: [HUONG-DAN.txt](HUONG-DAN.txt).

### ATAS X bridge

1. Build with the .NET SDK (ATAS X installed at `C:\Program Files\ATAS X`, change `AtasDir` in the `.csproj` if not):
   `dotnet build atas/RangeL2Bridge.csproj -c Release`
2. Copy `RangeL2Bridge.dll` from `atas/bin/Release/` to `%APPDATA%\ATAS X\Indicators`, restart ATAS X.
3. Add **The Range · L2 Bridge** to an NQ or ES chart. The extension on Vest picks it up automatically.

## Layout

| File | Role |
|---|---|
| `manifest.json`, `bg.js` | extension shell, API fetch with the user's key |
| `vest.js` | reads the Vest chart (inside an iframe) and maps futures prices to perp prices |
| `draw.js`, `studies.js`, `l2.js` | footprint / delta / CVD / DOM drawing |
| `settings.js`, `ui.js`, `api.js` | settings, shared UI, data sources |
| `atas/RangeL2Bridge.cs` | ATAS X indicator that serves the chart's tape, DOM (Level 2), volume profile and per-minute delta on `localhost:5311`; read-only, never places orders |
| `rithmic/rithmic-bridge.py` | local bridge from Rithmic market data (needs the Rithmic R \| Protocol SDK, not included) |
| `tradingthings/tt-bridge.py` | local bridge from TradingThings |

Fonts in `fonts/` are under the SIL Open Font License (`fonts/OFL.txt`).
