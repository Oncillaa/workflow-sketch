![Workflow Sketch — Oncilla Digital Archive, illustrative cover](docs/brand/cover.jpg)

<p align="center"><img src="docs/cover.svg" width="100%" alt="Workflow Sketch: a visual process design instrument"></p>

**[Open the app online →](https://oncillaa.github.io/apps/workflow-sketch/)** · [Downloads](https://github.com/Oncillaa/workflow-sketch/releases) · [All 15 portable tools](https://github.com/Oncillaa/oncilla-offline-studio/releases/tag/v1.1.0)

# Workflow Sketch

Draw a small, directed workflow without signing up for a diagramming service. Use four node types, move steps directly or by coordinates, annotate decisions, and export a figure or its editable source. **No runtime dependencies, credentials, telemetry or external APIs.**

[Русский →](README.ru.md) · [Example document](examples/editorial.workflow.json) · [Desktop screenshot](docs/desktop.png) · [Phone layout](docs/mobile.png)

## Open it

**Local server (Node.js 20+):**

```sh
npm start
```

Open **http://127.0.0.1:4191/**. No `npm install` is necessary. A six-step editorial handoff is already on the board. The layout and example adapt to an English or Russian browser; the EN/RU switch changes the interface, not the labels you wrote.

**One offline HTML file:** run `npm run portable`, then open `dist/workflow-sketch.html` in a browser. That file embeds all scripts, styles and icons and needs no server, connection or installation. This is different from opening the source `index.html` directly: the source uses ES modules and needs a static server.

![Working editor with a selected decision, a retry loop and node inspector](docs/desktop.png)

## Create a reviewable diagram

1. **New → Blank board** starts a clean document. Click the pencil next to the title to name it. **Add node** creates a start, action, decision or end near the current view.
2. **Connect two nodes.** Select the source and destination on the board, or use the inspector's two lists. A link can have a short label such as “Approved”. Self-links, duplicates in the same direction and missing endpoints are rejected; cycles through different steps are valid.
3. **Move, tidy and inspect.** Drag nodes to move them, drag the empty board to pan, and use **Fit** or **+ / −** to change the view. Enter exact X/Y positions in the inspector. The tree-shaped **Arrange nodes** button lays out the whole graph. Dense graphs use a bounded grid. Undo restores your prior positions.
4. **Edit safely.** Change a step's type, label and note, or retarget a link. Removing a node also removes its attached links, after confirmation. The last **35 editing steps** can be undone or redone.
5. **Export the right file.** **SVG** is a standalone diagram with no scripts, embedded notes, external fonts or images. Long node labels are shortened on the figure. **JSON** retains complete labels, private notes, positions and directed links. Open that JSON later to continue editing.

### Keyboard and mobile

Tab to a node and press the arrow keys to move it by **8 units**, or Shift + arrow for **32**. In Connect mode press Enter on each endpoint. Escape cancels an active connection or drag. Ctrl/Cmd+Z undoes changes; Ctrl/Cmd+Shift+Z or Ctrl+Y redoes them (text inputs keep their native editing shortcuts). The **Object navigator** and inspector provide a non-drag path to every node and link. On smaller screens the inspector sits below the canvas; use **Fit** to see the full graph.

## Your data

Only a JSON file you explicitly select is read. No SVG, script, arbitrary markup, database or executable workflow is imported. Input is validated against an allowlist and rendered as text and SVG primitives. The source server only serves the app's public assets and the synthetic example. Download the editable JSON before closing or reloading: the session and its history live in memory only. If a browser still displays a downloaded SVG, opening it does not restore the editor state.

**Limits:** 256 KiB UTF-8 JSON, 100 nodes, 240 links; a bounded 1800 × 1100 logical board. Title: 80 Unicode code points; node label: 64; private note: 360; link label: 32. Hidden control characters are rejected. The router draws orthogonal connections, but does not guarantee avoidance of every other node or label. There is no real-time collaboration, cloud sync, process execution, or BPMN compatibility. A public host can see the page visit, not the diagrams entered into the app.

## Verify or host

- `npm test`: built-in Node tests for input validation, history, deletion cascades, stable layout, routing, cycles and bounded 100-node arrangements.
- `npm run portable`: creates the offline HTML artifact with a content security policy restricting scripts and styles to the embedded content.
- `python tests/browser_smoke.py`: optional acceptance tests require Python Playwright, Node and Chromium. Set `WORKFLOW_CHROMIUM` to an existing Chromium executable if needed. The test serves a nested static path and checks real pointer drag, keyboard actions, desktop and touch-size editing, exports, invalid import recovery, and a direct, network-disabled portable HTML session. Set `WORKFLOW_SCREENSHOTS=1` to refresh the actual UI screenshots.
- **Static deployment:** upload only `index.html`, `src/`, and `docs/mark.svg`. The app uses relative paths and needs no server-side API. The portable HTML is an alternative, not a required site asset.

Tested in Chromium at desktop and 390/320 px touch viewports. Physical phones, Safari and screen-reader hardware were not tested.

[MIT license](LICENSE). The sample diagrams, screenshots and artwork are original and synthetic.
