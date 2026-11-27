# VES Studio: what the app does today (UI context)

Engine v0.6.6. Web app: Next.js + shadcn/ui, a single-page workspace (`apps/web/components/workspace.tsx`)
talking to a FastAPI engine (`services/geophysics-api`). No accounts or database: work lives in the browser
(autosave) and in portable project files (`*.ves.json`).

## Flow: seven tabs, left to right
Later tabs unlock as work progresses (QC/Curve/Inversion need processed data; Interpretation needs an inversion run).

| Tab | What the user does | Key outputs / states |
|---|---|---|
| **0 Project** | Name, location, client, researcher, survey date, status; VES station (id, lat/long with validation, elevation, notes); save/open/new project file | Processing history log (every action timestamped); autosave |
| **1 Data** | Choose electrode array and units; choose what was measured (resistance / voltage+current / apparent resistivity); upload CSV or XLSX (sheet picker) or load the built-in synthetic sample; map columns (auto-detected, ✓/✗ per field); press Process | Schlumberger requires measured MN/2 in every row, including supplied apparent resistivity. No missing-MN approximation. Original file kept with SHA-256; units never assumed silently |
| **2 QC** | Review processed table (ρa, K, QC status per row); read issues; exclude / restore points | Row status PASS / WARNING / ERROR / EXCLUDED, INFO/WARNING/ERROR issues, nothing silently dropped |
| **3 Curve** | Log-log apparent resistivity vs spacing (hover, click-to-inspect, zoom/pan); point inspector | Original measurements remain visible alongside the prepared curve |
| **4 Inversion** | Choose layers (2-7); Run inversion; each run is kept and listed as a chip (never overwritten) | Automatic repeated-spacing averaging and 3-point Hanning smoothing for sounding arrays; optional Use raw data toggle; fixed, disclosed 3% assumed measurement error. No advanced preparation controls. Observed vs model plot, resistivity-depth profile, layer table, fit-quality card (below). Raw-data preference is saved; historical runs retain their original settings. |
| **5 Interpretation** | Per layer: ranked lithology suggestions (not a verdict), pick lithology, set confidence; geological column figure; geological context; draft/edit conclusion | Lithology catalogue with colours/hatches, `verified=False` ranges flagged |
| **6 Report & export** | One-click exports | PDF report; processed CSV; layer CSV; inversion JSON; curve PNG/SVG; geological-column PNG/SVG; project file |

Arrays supported: Schlumberger, Wenner, pole-pole (sounding arrays: working curve and 1D inversion are meaningful);
dipole-dipole, pole-dipole, gradient (profiling arrays: inversion works but the UI/report warns it is of limited meaning
as a single-location 1D model). Working-curve preparation is available for sounding arrays only.

The MN/2 column selector stays available for Schlumberger data in every measurement mode. Users can choose any
uploaded column, even when its heading is unrecognised or blank. Validate & process is disabled until all
required fields are mapped; missing or invalid MN/2 values are flagged by the engine.

Legacy Schlumberger project files marked as using assumed MN/2 are rejected before changing the current project.
If the browser's saved session used that assumption, the workspace shows recovery controls: autosave stays paused,
the complete original project can be downloaded, and the user can start a new project with measured MN/2 or open
a compatible project. Old run settings are preserved rather than silently recalculated. The API also rejects
legacy `assume_point_mn: true` requests. Its explicit `mn_is_full` conversion remains available to API clients;
the web column mapper expects MN/2.

## What an inversion run returns (what the Inversion tab shows)
- **Layer table:** ρ, thickness, top, bottom (last layer is a half-space) **+ new:** ρ range and depth-to-top range
  of equivalent models (all models that fit as well as the best, 95 % region; `*` = range reaches the resistivity limit,
  i.e. not constrained by the data). If points <= parameters it says "cannot constrain" instead.
- **Fit quality:** RMS on the fitted (working) curve and on the raw data, points fitted (n of n_raw), χ², iterations,
  **optimiser finished** (yes/no) and **fit within assumed error** (χ² <= 1, usually "no" on noisy field data),
  starts tried and the regularisation that won, run ID, engine and pyGIMLi versions.
- **Warnings:** non-uniqueness note; working-curve note (shows both misfits: preparation can hide real structure).
- **Behaviour to design around:** a run takes about 3-5 s (multi-start search + equivalence sampling), so it needs a
  busy state. Several runs coexist; one is "active" and drives the plot, table, interpretation and report.

## Charts
Observed vs model (observed, observed-with-warning, excluded, working curve, model response), resistivity-depth layer
profile, geological column, lithology legend. Plotly (log axes labelled 1-2-5 in full). Light/dark theme toggle.

## API surface (for any new front end)
`GET /health`, `/arrays`, `/lithologies`, `/figures/legend`; `POST /process`, `/working-curve`, `/invert`,
`/suggest-lithology`, `/draft-summary`, `/parse-xlsx`, `/figures/curve`, `/figures/column`,
`/export/processed.csv`, `/export/layers.csv`, `/report.pdf`. Interactive docs at `http://localhost:8000/docs`.

## Known limits and honest caveats the UI should keep visible
- Results are unvalidated against WinResist and published examples; lithology resistivity ranges are unverified.
- VES inversion is non-unique: show ranges next to every layer value; never present one confident table.
- Real field data are noisy: raw-data misfit of 10 % or more is normal on field soundings.
- Persistence is browser + project file only. No accounts, no server-side projects.
- Apparent resistivity "reported" by other tools may use the point-electrode K (differs from exact K by ~7 % at
  AB/2 = 1).

## Workspace layout
Workflow steps sit in the left sidebar. The centre canvas scrolls independently of the fixed Back/Next footer; unavailable next steps explain their prerequisite. Notifications, data checks, API errors and session status live in the right sidebar. Below desktop width, a bell button opens that sidebar; workflow labels collapse on small screens. Notifications remain available until dismissed (latest ten per session). The interface uses shadcn/ui preset `b5usvcdiuw` (Sera style, Mist palette, Figtree text and Oxanium headings) in light and dark mode: grey surfaces, charcoal actions, Geist Mono data, neutral success/info indicators, red errors and amber warnings. Scientific plot series and geological colours retain their meaning. Theme reference: https://ui.shadcn.com/docs/theming; component source: https://github.com/shadcn-ui/ui.
