import { visit } from 'unist-util-visit';
import * as fs from 'fs/promises';
import { existsSync } from 'fs';
import * as path from 'path';
import { chromium } from 'playwright';

// src/transformer.ts
var DegreeModeValues = {
  Radians: "radians",
  Degrees: "degrees"
};
var ColorConstant = {
  RED: "#c74440",
  BLUE: "#2d70b3",
  GREEN: "#388c46",
  ORANGE: "#fa7e19",
  PURPLE: "#6042a6",
  BLACK: "#000000"
};
var LineStyle = {
  SOLID: "solid",
  DASHED: "dashed",
  DOTTED: "dotted"
};
var PointStyle = {
  POINT: "point",
  OPEN: "open",
  CROSS: "cross"
};
var DEFAULT_GRAPH_SETTINGS = {
  width: 600,
  height: 400,
  left: -10,
  right: 10,
  bottom: -7,
  top: 7,
  grid: true,
  degreeMode: DegreeModeValues.Radians,
  hideAxisNumbers: false,
  xAxisLogarithmic: false,
  yAxisLogarithmic: false
};
var DEFAULT_GRAPH_WIDTH = 20;
var DEFAULT_GRAPH_HEIGHT = 14;
function parseStringToEnum(obj, key) {
  const objKey = Object.keys(obj).find((k) => k.toUpperCase() === key.toUpperCase());
  return objKey ? obj[objKey] : null;
}
function parseColor(value) {
  if (value.startsWith("#") && /^[0-9a-zA-Z]+$/.test(value.slice(1))) {
    return value;
  }
  return parseStringToEnum(ColorConstant, value);
}
function simpleEvaluate(expr) {
  if (!expr) return 0;
  const clean = expr.toLowerCase().trim();
  if (clean === "pi") return Math.PI;
  if (clean === "-pi") return -Math.PI;
  const num = Number(clean);
  return isNaN(num) ? 0 : num;
}
function adjustBounds(settings) {
  if (settings.left !== void 0 && settings.right === void 0 && settings.left >= DEFAULT_GRAPH_SETTINGS.right) {
    settings.right = settings.left + DEFAULT_GRAPH_WIDTH;
  }
  if (settings.left === void 0 && settings.right !== void 0 && settings.right <= DEFAULT_GRAPH_SETTINGS.left) {
    settings.left = settings.right - DEFAULT_GRAPH_WIDTH;
  }
  if (settings.bottom !== void 0 && settings.top === void 0 && settings.bottom >= DEFAULT_GRAPH_SETTINGS.top) {
    settings.top = settings.bottom + DEFAULT_GRAPH_HEIGHT;
  }
  if (settings.bottom === void 0 && settings.top !== void 0 && settings.top <= DEFAULT_GRAPH_SETTINGS.bottom) {
    settings.bottom = settings.top - DEFAULT_GRAPH_HEIGHT;
  }
}
function parseSettings(settingsStr) {
  const settings = {};
  for (const line of settingsStr.split(/[;\n]/g)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("=");
    const key = parts[0]?.trim();
    if (!key) continue;
    const valueParts = parts.slice(1);
    const val = valueParts.length > 0 ? valueParts.join("=").trim() : void 0;
    switch (key) {
      case "hideAxisNumbers":
      case "xAxisLogarithmic":
      case "yAxisLogarithmic":
      case "grid":
        settings[key] = val ? val.toLowerCase() === "true" : true;
        break;
      case "xAxisLabel":
      case "yAxisLabel":
        if (val) settings[key] = val;
        break;
      case "top":
      case "bottom":
      case "left":
      case "right":
      case "width":
      case "height":
        if (val) settings[key] = simpleEvaluate(val);
        break;
      case "degreeMode":
        if (val) {
          const mode = parseStringToEnum(
            DegreeModeValues,
            val
          );
          if (mode !== null) settings.degreeMode = mode;
        }
        break;
      case "defaultColor":
        if (val) {
          const color = parseColor(val);
          if (color) settings.defaultColor = color;
        }
        break;
    }
  }
  return settings;
}
function parseEquation(eq) {
  const segments = eq.split("|").map((s) => s.trim()).filter((s) => s);
  const equation = { equation: segments.shift() || "" };
  for (const seg of segments) {
    const upper = seg.toUpperCase();
    if (upper === "HIDDEN") {
      equation.hidden = true;
      continue;
    }
    if (upper === "NOLINE") {
      equation.line = false;
      continue;
    }
    const style = parseStringToEnum(LineStyle, upper) ?? parseStringToEnum(PointStyle, upper);
    if (style) {
      equation.style = style;
      continue;
    }
    const color = parseColor(seg);
    if (color) {
      equation.color = color;
      continue;
    }
    if (upper.startsWith("LABEL:")) {
      equation.label = seg.split(":").slice(1).join(":").trim();
      continue;
    }
    if (upper === "LABEL") {
      equation.label = "";
      continue;
    }
    if (!equation.restrictions) equation.restrictions = [];
    equation.restrictions.push(seg);
  }
  return equation;
}
var browserInstance = null;
async function getBrowser() {
  if (!browserInstance) {
    const chromiumPath = "/usr/bin/chromium";
    const executablePath = existsSync(chromiumPath) ? chromiumPath : void 0;
    browserInstance = await chromium.launch({ headless: true, executablePath });
  }
  return browserInstance;
}
async function closeBrowser() {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}
function buildDesmosExpression(eq, idx, defaultColor) {
  const expr = {
    id: `expr-${idx}`,
    latex: eq.equation
  };
  if (eq.color) expr.color = eq.color;
  else if (defaultColor) expr.color = defaultColor;
  if (eq.hidden) expr.hidden = true;
  if (eq.line === false) expr.lines = false;
  if (eq.label !== void 0 && eq.label !== "") {
    expr.label = eq.label;
    expr.showLabel = true;
  }
  if (eq.style) {
    const styleMap = {
      [LineStyle.DASHED]: "DASHED",
      [LineStyle.DOTTED]: "DOTTED",
      [PointStyle.OPEN]: "OPEN",
      [PointStyle.CROSS]: "CROSS"
    };
    const mappedStyle = styleMap[eq.style];
    if (mappedStyle) {
      if (eq.style === LineStyle.DASHED || eq.style === LineStyle.DOTTED) {
        expr.lineStyle = mappedStyle;
      } else {
        expr.pointStyle = mappedStyle;
      }
    }
  }
  if (eq.restrictions && eq.restrictions.length > 0) {
    const formattedRestrictions = eq.restrictions.map((r) => `\\left\\{${r}\\right\\}`).join("");
    expr.latex = `${expr.latex}${formattedRestrictions}`;
  }
  return expr;
}
async function generateDesmosSVG(equations, settings) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    const fullSettings = { ...DEFAULT_GRAPH_SETTINGS, ...settings };
    const expressions = equations.map(
      (eq, idx) => buildDesmosExpression(eq, idx, fullSettings.defaultColor)
    );
    const html = `<!DOCTYPE html>
<html>
<head>
    <script src="https://www.desmos.com/api/v1.9/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6"></script>
    <style>body { margin: 0; padding: 0; } #calculator { width: ${fullSettings.width}px; height: ${fullSettings.height}px; }</style>
</head>
<body>
    <div id="calculator"></div>
    <script>
        const calc = Desmos.GraphingCalculator(document.getElementById('calculator'), {
            expressions: false, settingsMenu: false, zoomButtons: false,
            expressionsTopbar: false, border: false, lockViewport: true
        });
        calc.setMathBounds({ left: ${fullSettings.left}, right: ${fullSettings.right}, bottom: ${fullSettings.bottom}, top: ${fullSettings.top} });
        calc.updateSettings({
            degreeMode: ${fullSettings.degreeMode === DegreeModeValues.Degrees},
            showGrid: ${fullSettings.grid},
            showXAxis: ${!fullSettings.hideAxisNumbers},
            showYAxis: ${!fullSettings.hideAxisNumbers},
            xAxisNumbers: ${!fullSettings.hideAxisNumbers},
            yAxisNumbers: ${!fullSettings.hideAxisNumbers},
            polarMode: false
        });
        ${JSON.stringify(expressions)}.forEach(expr => calc.setExpression(expr));
        window.calculator = calc;
        window.desmosReady = true;
    </script>
</body>
</html>`;
    await page.setContent(html);
    await page.waitForFunction(
      () => window.desmosReady === true,
      { timeout: 1e4 }
    );
    const svgData = await page.evaluate(
      async ({ width, height }) => {
        const calc = window.calculator;
        if (!calc) return void 0;
        return new Promise((resolve) => {
          calc.asyncScreenshot(
            {
              mode: "preserveX",
              width,
              height,
              targetPixelRatio: 1,
              format: "svg",
              showLabels: true
            },
            (data) => resolve(data)
          );
        });
      },
      { width: fullSettings.width, height: fullSettings.height }
    );
    if (!svgData) {
      throw new Error("Failed to capture Desmos screenshot: svgData is undefined");
    }
    return svgData;
  } finally {
    await page.close();
  }
}
var DesmosGraph = () => {
  return {
    name: "DesmosGraph",
    markdownPlugins(ctx) {
      return [
        () => async (tree, file) => {
          if (process.env.SKIP_DESMOS) {
            return;
          }
          const nodesToProcess = [];
          visit(tree, "code", (node, index, parent) => {
            if (node.lang === "desmos-graph" && parent) {
              nodesToProcess.push({ node, index, parent });
            }
          });
          if (nodesToProcess.length === 0) return;
          const outputDir = path.join(ctx.argv.output, "static", "desmos");
          await fs.mkdir(outputDir, { recursive: true });
          const filePath = file.history[0] || "unknown";
          let relativePath = filePath;
          if (path.isAbsolute(filePath)) {
            relativePath = path.relative(ctx.argv.directory, filePath);
          }
          const ext = path.extname(relativePath);
          const nameWithoutExt = relativePath.substring(0, relativePath.length - ext.length);
          const cleanPath = nameWithoutExt.replace(/^(content[/\\\\])?notes[/\\\\]/, "");
          const safeBasename = cleanPath.replace(/[^a-zA-Z0-9-_]/g, "-").toLowerCase();
          let graphCount = 1;
          for (const { node, index, parent } of nodesToProcess) {
            try {
              const settingsRaw = node.value.includes("---") ? node.value.split("---")[0] : "";
              const equationsRaw = node.value.includes("---") ? node.value.split("---").slice(1).join("---") : node.value;
              const equations = (equationsRaw || "").split(/\r?\n/g).filter((line) => line.trim()).map(parseEquation);
              const settings = parseSettings(settingsRaw || "");
              adjustBounds(settings);
              const filename = `${safeBasename}-desmos${graphCount}.svg`;
              const outputFilePath = path.join(outputDir, filename);
              const svgData = await generateDesmosSVG(equations, settings);
              await fs.writeFile(outputFilePath, svgData, "utf-8");
              console.log(`
Desmos SVG generated: ${filename}`);
              parent.children.splice(index, 1, {
                type: "image",
                url: `/static/desmos/${filename}`,
                alt: "Desmos Graph",
                title: "Desmos Graph",
                data: { hProperties: { className: ["desmos-graph"] } }
              });
              graphCount++;
            } catch (e) {
              console.error(`Failed to process desmos graph: ${e}`);
            }
          }
          await closeBrowser();
        }
      ];
    }
  };
};

export { DesmosGraph };
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map