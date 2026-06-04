# Agent Instructions: Desmos-Render Plugin

## Plugin Purpose

This plugin enables rendering of interactive Desmos graphs as static SVGs during the Quartz build process.

## Key Files

- `src/transformer.ts`: Main logic for parsing, rendering, and node replacement.
- `package.json`: Contains `playwright` dependency.

## Development Guidelines

### Playwright Usage

- Rendering happens in a headless Chromium instance. Ensure `chromium` is installed in the environment.
- The `browserInstance` is shared across calls. Do not close it inside `generateDesmosSVG`; use the `closeBrowser` utility at the end of the file-level loop.
- Use `page.setContent` with the Desmos API script to minimize network overhead.

### SVG Generation

- Ensure generated filenames are unique and URL-safe.
- If rendering fails, log an error but do not crash the entire build process.
- The `SKIP_DESMOS` environment variable can be used to bypass rendering for faster local development.

### Node Replacement

- The plugin replaces `code` nodes with `image` nodes.
- Ensure the `url` property of the new image node correctly resolves to the static output directory.

## Common Tasks

- **Adding a new setting**: Update `GraphSettings` interface and the `switch` statement in `parseSettings`.
- **Modifying equation parsing**: Update `Equation` interface and `parseEquation` function. Ensure the `latex` string passed to Desmos is properly formatted.
