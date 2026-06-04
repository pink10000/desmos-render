# quartz-plugin-desmos

Converts Desmos graph code blocks into static SVG images during the Quartz build process. 

This plugin (closely) matches the functionality of [obsidian-desmos](https://github.com/Nigecat/obsidian-desmos).

## Installation

```bash
npx quartz plugin add github:quartz-community/desmos-render
```

## Usage

Use the `desmos-graph` code block in your Markdown files. You can provide optional settings followed by equations, separated by `---`.

## Environment Variables

- `SKIP_DESMOS`: Set this to `true` in your environment to skip SVG generation for faster local development builds.

## License

MIT
