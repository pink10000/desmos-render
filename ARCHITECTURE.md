# Architecture: Desmos-Render Plugin

This plugin converts Desmos graph code blocks into SVG images using a headless browser.

## Core Components

### 1. Transformer Plugin (`src/transformer.ts`)

The plugin implements the `markdownPlugins` hook. It uses `unist-util-visit` to find code blocks with the language `desmos-graph`.

### 2. Parsers

- **`parseSettings`**: Extracts graph configuration (width, height, bounds, grid, etc.) from the first part of the code block.
- **`parseEquation`**: Extracts equation logic, colors, styles (dashed, dotted), and restrictions from the second part (delimited by `---`).

### 3. Headless Renderer (`generateDesmosSVG`)

- Uses **Playwright** to launch a headless Chromium instance.
- Loads a minimal HTML page that includes the Desmos API script.
- Configures the `Desmos.GraphingCalculator` with the parsed settings and equations.
- Captures an SVG screenshot using `calc.asyncScreenshot`.
- **Browser Lifecycle**: Maintains a `browserInstance` to reuse across multiple graphs for better performance, closing it after each file's processing.

### 4. Output Management

- SVGs are saved to `public/static/desmos/` using a slugified version of the source file path.
- The original code block node is replaced with an `image` node pointing to the generated SVG.

## Data Flow

1. Visit `desmos-graph` code block.
2. Split input by `---` into settings and equations.
3. Generate a unique filename based on the page slug.
4. Pass equations and settings to Playwright.
5. Save the returned SVG string to the filesystem.
6. Replace the Markdown node with an image reference.
