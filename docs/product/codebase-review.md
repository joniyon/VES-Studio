# VES Studio: codebase assessment and improvement plan

Updated: 9 November 2026

Reviewed source: `832c867` · Engine: `0.6.5`

Status: assessment completed; proposed application fixes are not implemented by this document.

Implementation update, 27 November 2026: finding 1 is addressed in engine v0.6.6 and the web workspace by removing
the missing-MN option entirely, including for supplied apparent resistivity. Measured MN/2 is required for all
Schlumberger inputs. Legacy requests that enable the assumption are rejected, and saved projects that used it
are preserved rather than replayed. The findings below describe the reviewed source; the remaining findings
are still open. Field validation must expand beyond the initial two locations with complete measured geometry.

## Overall assessment

VES Studio has a sound foundation for its intended workflow: turn field measurements into an apparent-resistivity curve, invert that curve into an electrical layer model, and help a user produce an interpreted geological column and report.

The separation between the Next.js interface and the Python scientific engine is appropriate. The engine already has substantial automated coverage, and the product explicitly distinguishes numerical results from geological interpretation. A rewrite is not warranted.

The most important work is now correctness and preservation of results. Some supported inputs can produce incorrect resistivity values, some charts use inconsistent coordinates, and project restoration can lose inversion history. These issues should be resolved before describing V1 as ready for professional use. A successful synthetic example or passing test suite is useful evidence, but neither establishes that every supported workflow is reliable.

## How the product is organised

```mermaid
flowchart LR
    A[CSV or XLSX] --> B[Column mapping and explicit units]
    B --> C[Processing and QC]
    C --> D[Apparent-resistivity curve]
    C --> E[POST /invert: pyGIMLi]
    E --> F[Electrical layer model and ranges]
    F --> G[User geological interpretation]
    G --> H[Geological column and report]
```

| Area | Current responsibility | Assessment |
| --- | --- | --- |
| `apps/web` | Project editing, imports, QC review, plots, interpretation and export requests | Suitable stack; too much state and request coordination lives in one workspace component |
| `app/arrays`, `app/processing`, `app/quality` | Geometry, units, apparent resistivity and row-level issues | Good separation; missing-geometry and non-finite-value handling need correction |
| `app/inversion` | pyGIMLi adapter, multiple starting models, run metadata and equivalence sampling | Useful abstraction; numerical edge cases and uncertainty claims need further validation |
| `app/interpretation` | Indicative lithology catalogue and ranked suggestions | Correctly advisory; catalogue ranges remain unverified |
| `app/reports` | Figures, CSV exports and PDF reports | Substantial functionality; output provenance and uncertainty need to be consistent |
| Browser storage and `*.ves.json` | Project persistence | Appropriate V1 scope, but completed run results are not actually preserved |

Paths beginning with `app/` in this table are under `services/geophysics-api/`.

The geological column must remain an **interpretation of an electrical model**, not an automatically identified geological log. Resistivity depends on material properties and water conditions, and multiple subsurface models can explain similar observations. This distinction agrees with the [EPA explanation of electrical resistivity and equivalence](https://www.epa.gov/environmental-geophysics/electrical-resistivity) and the [USGS discussion of factors affecting resistivity](https://www.usgs.gov/centers/new-york-water-science-center/science/borehole-geophysics).

## What is already working well

- Scientific calculations stay behind the API, with a narrow pyGIMLi adapter rather than library calls scattered through the interface.
- Geometry tests include analytic checks and comparisons with pyGIMLi; a separate layered-earth forward implementation provides another check.
- The data model retains source-row identifiers, QC issues, exclusions and processing lineage.
- Upload originals and SHA-256 hashes are retained, and users can choose units and column mappings.
- Inversion exposes fit metrics, software versions, multiple starting models and equivalent-model ranges.
- Prepared curves retain a separate raw-data misfit, helping users see when preparation improves appearance more than agreement with measurements.
- Lithology suggestions offer alternatives, allow “Unclassified,” and leave confidence and interpretation to the user.

## Confirmed defects, in priority order

P1 means a high-priority correctness or data-preservation problem. P2 means a significant defect to address before a reliable public release. The evidence labels distinguish executed probes from paths established by source inspection.

### 1. P1 — Missing MN can create resistivity from invented geometry

**Evidence:** executed synthetic engine probe; frontend availability confirmed in source and the browser.

The “MN/2 is not in my file” option is available for resistance and voltage/current measurements. Processing substitutes `MN/2 = 0.001 × AB/2` and uses that value to calculate apparent resistivity. Actual potential-electrode spacing is necessary for that conversion; an arbitrary small spacing does not recover the missing measurement geometry.

For example, `AB/2 = 10 m` and `R = 1 Ω`, with MN unknown, produces approximately **15,708 Ωm** and row status `PASS`. If the actual MN/2 were 1 m, the same resistance would produce approximately **155.5 Ωm**. A dataset-level assumption warning exists, but it does not make the conversion valid.

**Recommended fix:** require real MN for resistance or voltage/current input. Restrict the documented missing-MN approximation to already-calculated apparent-resistivity input, and retain its warning throughout inversion and reporting.

Source: [apparent_resistivity.py](../../services/geophysics-api/app/processing/apparent_resistivity.py), lines 59–67 and 139–149; [workspace.tsx](../../apps/web/components/workspace.tsx), lines 480–487.

### 2. P1 — Restoring a project can overwrite its saved inversion history

**Evidence:** confirmed by current source inspection; the outage sequence below was not browser-tested.

Project files save inversion settings and exclusions, but omit completed results. Opening a project clears runs and requests every inversion again. Autosave is enabled before this reconstruction finishes.

A failure path is: save a project containing runs, make the API unavailable, reload, and wait for autosave. Restoration leaves the run list empty, and autosave can overwrite the saved run recipes with that empty list. Slow reconstruction also creates a vulnerable interval.

**Recommended fix:** persist complete results and their original inputs and versions. Load them without requiring the API. Suspend autosave during restoration and make recalculation an explicit new run. An engine upgrade must not silently replace historical results.

Source: [workspace.tsx](../../apps/web/components/workspace.tsx), lines 306–351; [project.ts](../../apps/web/lib/project.ts), `SavedState`.

### 3. P1 — Ordinary reprocessing deletes previous runs

**Evidence:** confirmed by current source inspection.

Every non-silent “Validate & process” call clears the run list, even if the data has not changed. Upload and remapping paths also reset results. This conflicts with the requirement that every inversion run is retained.

**Recommended fix:** associate runs with immutable dataset revisions. Reprocessing should create or select a revision and retain older runs, labelled with the revision they used.

Source: [workspace.tsx](../../apps/web/components/workspace.tsx), lines 147–155, 200–202 and 206–216.

### 4. P1 — The geological column can use different inputs from its displayed layer values

**Evidence:** confirmed by current source inspection; the unit-change sequence is a manual reproduction scenario.

A run stores its result and exclusions, but column requests reconstruct input from the current project units and mapping. Changing those inputs clears processed data while retaining the old run. Interpretation remains accessible.

For example, invert with distances in metres, change the distance unit to centimetres, then open Interpretation. The layer cards use the earlier result, while the column request recalculates from the newly interpreted distances. The draft conclusion has the same dependency. Report navigation becomes locked after this change, so this is not a claim that the normal PDF button remains accessible.

Column generation, layer CSV, model-curve figures, PDF generation and draft summaries also rerun inversion on the server. Editing a lithology label should not require solving the numerical model again.

**Recommended fix:** have each run own its complete input snapshot and result. Generate all views and exports from that validated snapshot. Keep new inversion work behind `POST /invert`; rendering an existing result should not trigger another inversion.

Source: [workspace.tsx](../../apps/web/components/workspace.tsx), lines 274–299, 470 and 553; [main.py](../../services/geophysics-api/app/api/main.py), lines 201–239.

### 5. P2 — Some observed and model curves use different horizontal coordinates

**Evidence:** executed synthetic frontend and Matplotlib probes.

Dipole-dipole and pole-dipole observed points use `a`, while model responses use `a × (n + 1)` and `a × (n + 0.5)`, respectively. For dipole-dipole with `a = 10` and `n = 1, 2, 3`, observed points appear at `[10, 10, 10]`, while the model appears at `[20, 30, 40]`. The same problem affects exported figures and PDFs.

Gradient data uses signed position `x`, but the charts always use a logarithmic horizontal axis. Zero and negative offsets cannot be displayed correctly.

**Recommended fix:** return canonical plotting coordinates, labels and axis type from the engine/API. Use the same coordinates for observations and predictions in every renderer; use an appropriate linear position axis for gradient profiles.

Source: [curve-chart.tsx](../../apps/web/components/curve-chart.tsx), lines 7–8, 27, 49 and 59; [figures.py](../../services/geophysics-api/app/reports/figures.py), lines 29–51.

### 6. P2 — Valid gradient geometry can crash inversion

**Evidence:** executed synthetic engine probe.

Gradient position can be negative or zero. The initial-model generator treats it as a positive spacing and takes its logarithm. Valid rows with `AB = 100 m`, `MN = 5 m`, offsets `−10, −5, 0, 5, 10 m`, and apparent resistivity `100 Ωm` pass processing but fail the default multi-start inversion.

**Recommended fix:** separate position from a positive geometry-derived depth scale, with appropriate tests. Until supported and scientifically justified, clearly limit profiling-array inversion instead of advertising all six arrays as equally validated 1D sounding workflows.

Source: [gradient.py](../../services/geophysics-api/app/arrays/gradient.py), lines 23–25; [service.py](../../services/geophysics-api/app/inversion/service.py), lines 24–40.

### 7. P2 — Non-finite values can pass QC and then disappear from inversion

**Evidence:** executed synthetic engine probes.

Numeric validation checks missing values but does not consistently reject infinity or overflow. For example, a resistance string of `"inf"` can receive `PASS`; a sufficiently large finite resistance can overflow during calculation. Inversion later filters non-finite resistivity out, while API serialization turns it into `null`.

**Recommended fix:** check finiteness before and after unit conversion and derived calculations. Retain each affected row with an explicit QC error and explain why it is excluded from inversion.

Source: [apparent_resistivity.py](../../services/geophysics-api/app/processing/apparent_resistivity.py), lines 92–98 and 145–156; [service.py](../../services/geophysics-api/app/inversion/service.py), lines 86–94.

### 8. P2 — Autosave can report success after failure; project imports are insufficiently validated

**Evidence:** executed isolated storage and project-parser probes; success-label behaviour confirmed in source.

Storage quota errors are swallowed, but the interface still updates its “Autosaved” timestamp. Keeping original XLSX bytes alongside parsed rows makes storage capacity relevant.

Project import checks only `format` and `version`. A file containing those two fields and nothing else is accepted, then fails when missing station fields are read.

**Recommended fix:** report save failures and retain the last successful timestamp. Validate the whole project before changing current state, including collections, mappings and active-run references. Use schema migrations. IndexedDB is an option for larger browser projects within the existing no-account, no-server-database scope.

Source: [project.ts](../../apps/web/lib/project.ts), lines 60–73; [workspace.tsx](../../apps/web/components/workspace.tsx), lines 312–350.

### 9. P2 — Exports do not consistently carry uncertainty and validation caveats

**Evidence:** source inspection, generated synthetic PDF text extraction and CSV inspection.

The PDF includes a non-uniqueness explanation and a separate equivalent-model range table when available. However, it omits explicit warnings that results remain unvalidated against WinResist and published examples, and that lithology ranges are unverified. It does not render the run-specific warning list. Standalone geological columns and layer CSV exports contain point values without equivalent-model ranges. Interpretation cards also show point layer values without the ranges beside them.

**Recommended fix:** define a shared result-summary contract covering values, available ranges, assumptions, validation status and run identity. Carry it into the interpretation screen, standalone figures, CSVs and PDF. Where ranges are unavailable, state that explicitly.

Source: [pdf.py](../../services/geophysics-api/app/reports/pdf.py), lines 32–38, 79–93 and 180; [exports.py](../../services/geophysics-api/app/reports/exports.py), lines 20–34; [figures.py](../../services/geophysics-api/app/reports/figures.py), lines 60–96.

### 10. P2 — Public inversion configuration lacks validation and compute limits

**Evidence:** executed request/configuration probes; oversized workloads were not executed.

The API accepts an untyped configuration dictionary and passes it into a dataclass. Malformed settings such as `n_layers: "three"`, `working: null`, or unknown configuration keys can return HTTP 500. The configuration also accepts extremely large iteration, starting-model and sample counts. No application-level bounds on those costs are visible in the reviewed code.

**Recommended fix:** use validated request models with finite positive values, supported enums, coherent bounds, and maximum workload sizes. Return understandable validation errors. Establish concurrency and resource limits before public deployment; assess deployment controls separately.

Source: [main.py](../../services/geophysics-api/app/api/main.py), lines 62–64 and 126–137; [types.py](../../services/geophysics-api/app/inversion/types.py), `InversionConfig`.

## Scientific questions that need further validation

These are additional numerical limitations, distinct from the confirmed workflow defects above.

- **Working-curve fit metrics:** fitting averaged observations expands each target across original electrode configurations, but reported RMS averages predictions before calculating residuals. Opposite residuals can cancel in the reported metric. A synthetic finite-MN overlap probe produced a displayed RMS of approximately 1.21% versus 6.23% for the expanded residual calculation. The example included a large MN ratio accepted with a warning; it establishes an edge case, not its prevalence in field data. Make the fitted objective and reported metrics consistent. See [service.py](../../services/geophysics-api/app/inversion/service.py), lines 151–180.
- **Parameter bounds:** the pyGIMLi adapter clips parameters after optimisation and recalculates the response. That response is consistent with the clipped model, but the model has not been optimised within those bounds, and the convergence flag describes the preceding solver run. Apply constraints inside optimisation and test boundary behaviour. See [pygimli_backend.py](../../services/geophysics-api/app/inversion/pygimli_backend.py), lines 56–60.
- **Equivalent-model ranges:** the adaptive search samples around a best model using a 95% threshold; its sampled extrema are not validated probability intervals. The code acknowledges correlated prepared points and distinguishes ranges from probability intervals. Validate search coverage, noise assumptions and sensitivity to sample count before making stronger confidence claims. See [equivalence.py](../../services/geophysics-api/app/inversion/equivalence.py).
- **Independent validation:** retain the documented need for published worked examples, verified lithology references and geophysicist review. Agreement with pyGIMLi alone is not independent validation of an entire workflow that also uses pyGIMLi for inversion.

Keep the existing caveats visible: inversion is non-unique; lithology ranges are unverified; results are not yet validated against WinResist and published examples; raw field-data misfit of 10% or more is normal and must be interpreted in context; persistence is browser plus project file only. Preserve the project's approximately 7% point-electrode versus exact-K example at AB/2 = 1 with its geometry context, rather than presenting that percentage as a universal correction.

## Architecture and product improvements

The main architectural improvement should be an immutable run record containing the input dataset revision, mapping, units, assumptions, QC selection, processing settings, inversion configuration, numerical result, software versions and creation time. Interpretation should refer to that run. Plot, layer table, column and report should all read from the same record.

The 815-line workspace currently combines persistence, imports, requests, run selection, interpretation and rendering. Extract project transitions into a reducer or equivalent state model, persistence into a dedicated module, and request handling into focused hooks. Use cancellation or request-generation identifiers so an old response cannot populate a newly opened project.

Generate frontend API types from a validated OpenAPI contract where practical. The current hand-maintained types do not prevent runtime drift. Add a Python dependency lock and CI gates; the reviewed repository has a JavaScript lockfile and local hooks, but no tracked Python lockfile or CI workflow. Neither a server database nor accounts are necessary to address these defects.

The visual shell is partly implemented. Left-rail tools and the separate zoom control are placeholders, while Plotly's own chart controls work. Right-rail panels contain unfinished content, and the specified phone read-only mode is not enforced. Complete these after result correctness and preservation. For the core user task, give the resistivity curve and geological column prominence, with settings and explanations available alongside them.

Documentation also needs reconciliation. The acceptance checklist overstates all-array inversion and plotting coverage; current recovery tests do not exercise gradient and pole-dipole inversion. The flow document describes a full-MN toggle that the frontend does not expose, and its engine version and typography description are stale. Current browser storage is an intentional V1 choice, not a requirement to add database/auth immediately.

## Recommended stages and acceptance gates

| Stage | Work | Evidence required before moving on |
| --- | --- | --- |
| 1. Correct scientific inputs and plots | Missing-MN restriction, finite-value QC, array coordinates, gradient handling | Invalid geometry cannot yield a plausible curve; observations and predictions share coordinates; no unexplained missing points |
| 2. Preserve projects and runs | Immutable run snapshots, safe restoration, schema validation, honest autosave status, stale-response protection | Restore without API access; failed storage is visible; reprocessing keeps runs; changing inputs cannot change an old column |
| 3. Make outputs consistent | Render saved results without reinversion; carry ranges, caveats and run identity into every export | Displayed and exported results match the selected run and preserve its assumptions |
| 4. Validate and harden V1 | Numerical edge cases, independent benchmarks, specialist review, API limits, dependency locking and CI | Documented numerical tolerances and reviewed reports; malformed requests fail clearly; bounded compute |
| 5. Complete the workspace | Functional tools, clearer plot/column layout, keyboard and responsive behaviour, corrected documentation | Browser acceptance checks cover the complete single-station workflow and phone read-only behaviour |

Keep engine and frontend implementation commits separate, bump both engine version declarations when engine code changes, and pause for review after each stage. Multi-station workflows, mapping and AI can remain later scope while these acceptance gates are outstanding.

## Verification record

The earlier assessment at the same source revision completed frontend lint, TypeScript checking and **119 passing engine tests**. The engine suite emitted two warnings: a Starlette/httpx test-client deprecation and an invalid-subtraction warning in a forward-model test.

The browser check exercised the built-in synthetic Schlumberger sample through loading, processing, inversion and plotted layer results. The resulting three-layer fit showed approximately **0.886% RMS**. Interpretation opened with the expected layer values and suggestions; final column-image rendering and browser PDF export were not confirmed in that check. API/report tests cover generated output formats, but this is not a substitute for visual report review.

Targeted synthetic probes established the numerical, chart-coordinate, parser, storage and API-validation examples described above. The restoration and stale-input scenarios were traced through source and should be converted into automated regression tests. No private field files were accessed for this assessment, and production deployment behaviour was not evaluated.

Checks rerun for this documentation stage on 9 November:

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npx tsc --noEmit` | Passed |
| Engine `pytest -q` with the documented LAPACK environment | 119 passed; the same two warnings noted above |

This update changes documentation only; the listed application defects remain open.
