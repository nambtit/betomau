// Generated from src/entries/pdf-vector.ts by tools/build-assets.ts. Edit the source, not this file.
"use strict";
(() => {
  // src/pdf-vector.ts
  var PT_PER_MM = 72 / 25.4;
  var KAPPA = 0.5522847498307936;
  var IDENTITY = [1, 0, 0, 1, 0, 0];
  var NUMBER_PATTERN = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
  var POWERS = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];
  function numbers(text) {
    return (String(text ?? "").match(NUMBER_PATTERN) || []).map(Number);
  }
  function fmt(value, decimals) {
    const power = POWERS[decimals];
    const rounded = Math.round(value * power) / power;
    return rounded === 0 ? "0" : String(rounded);
  }
  var PX_PER_UNIT = { px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };
  function parseLength(text, reference, fallback) {
    if (text == null) return fallback;
    const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(%|[a-zA-Z]*)\s*$/.exec(text);
    if (!match) return fallback;
    const value = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === "") return value;
    if (unit === "%") return value * reference / 100;
    return unit in PX_PER_UNIT ? value * PX_PER_UNIT[unit] : fallback;
  }
  function multiply(outer, inner) {
    const [a, b, c, d, e, f] = outer;
    const [a2, b2, c2, d2, e2, f2] = inner;
    return [a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2, a * e2 + c * f2 + e, b * e2 + d * f2 + f];
  }
  var TRANSFORM_PATTERN = /\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)\s*,?/y;
  function parseTransform(text) {
    if (!text || !text.trim()) return null;
    let matrix = IDENTITY;
    let index = 0;
    while (index < text.length) {
      TRANSFORM_PATTERN.lastIndex = index;
      const match = TRANSFORM_PATTERN.exec(text);
      if (!match) {
        if (text.slice(index).trim()) return null;
        break;
      }
      index = TRANSFORM_PATTERN.lastIndex;
      const values = numbers(match[2]);
      const count = values.length;
      const radians = (values[0] ?? 0) * Math.PI / 180;
      let next;
      switch (match[1]) {
        case "matrix":
          if (count !== 6) return null;
          next = [values[0], values[1], values[2], values[3], values[4], values[5]];
          break;
        case "translate":
          if (count !== 1 && count !== 2) return null;
          next = [1, 0, 0, 1, values[0], values[1] ?? 0];
          break;
        case "scale":
          if (count !== 1 && count !== 2) return null;
          next = [values[0], 0, 0, values[1] ?? values[0], 0, 0];
          break;
        case "rotate": {
          if (count !== 1 && count !== 3) return null;
          const cos = Math.cos(radians);
          const sin = Math.sin(radians);
          const [, cx = 0, cy = 0] = values;
          next = [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
          break;
        }
        case "skewX":
          if (count !== 1) return null;
          next = [1, 0, Math.tan(radians), 1, 0, 0];
          break;
        default:
          if (count !== 1) return null;
          next = [1, Math.tan(radians), 0, 1, 0, 0];
      }
      matrix = multiply(matrix, next);
    }
    return matrix;
  }
  var NAMED_COLORS = new Map("aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32".split(" ").reduce((pairs, word, i, words) => i % 2 ? pairs : pairs.concat([[word, words[i + 1]]]), []));
  var CURRENT_COLOR = "currentColor";
  function hslToRgb(hue, saturation, lightness) {
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const channel = (n) => {
      const k = (n + hue / 30) % 12;
      return 255 * (lightness - chroma / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [channel(0), channel(8), channel(4)];
  }
  function parseColor(text) {
    const value = text.trim().toLowerCase();
    if (value === "transparent") return null;
    if (value === "currentcolor") return CURRENT_COLOR;
    if (value[0] === "#") {
      const hex2 = value.slice(1);
      if (!/^[0-9a-f]+$/.test(hex2)) return void 0;
      if (hex2.length === 3 || hex2.length === 4) {
        const rgba = [...hex2].map((digit) => parseInt(digit + digit, 16));
        return rgba[3] === 0 ? null : rgba.slice(0, 3);
      }
      if (hex2.length === 6 || hex2.length === 8) {
        const rgba = hex2.match(/../g).map((pair) => parseInt(pair, 16));
        return rgba[3] === 0 ? null : rgba.slice(0, 3);
      }
      return void 0;
    }
    const functional = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(value);
    if (functional) {
      const parts = functional[2].trim().split(/\s*[,/]\s*|\s+/);
      if (parts.length < 3 || parts.length > 4) return void 0;
      const values = parts.map((part) => parseFloat(part));
      if (values.some(Number.isNaN)) return void 0;
      const alphaPart = parts[3];
      const alpha = alphaPart === void 0 ? 1 : values[3] / (alphaPart.endsWith("%") ? 100 : 1);
      if (alpha <= 0) return null;
      const clamp = (channel) => Math.max(0, Math.min(255, channel));
      if (functional[1].startsWith("rgb")) {
        return values.slice(0, 3).map((channel, i) => clamp(parts[i].endsWith("%") ? channel * 2.55 : channel));
      }
      const hue = (values[0] * (parts[0].endsWith("turn") ? 360 : 1) % 360 + 360) % 360;
      const fraction = (n) => Math.max(0, Math.min(1, n / 100));
      return hslToRgb(hue, fraction(values[1]), fraction(values[2])).map(clamp);
    }
    const hex = NAMED_COLORS.get(value);
    return hex ? hex.match(/../g).map((pair) => parseInt(pair, 16)) : void 0;
  }
  function parsePaint(text) {
    const value = text.trim();
    if (value === "none") return null;
    const reference = /^url\([^)]*\)\s*(.*)$/i.exec(value);
    if (reference) return reference[1] ? parsePaint(reference[1]) ?? null : null;
    return parseColor(value);
  }
  var STYLE_PROPERTIES = [
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "stroke-dasharray",
    "stroke-dashoffset",
    "fill-rule",
    "color",
    "visibility",
    "display",
    "overflow"
  ];
  var STYLE_PROPERTY_NAMES = STYLE_PROPERTIES;
  var isStyleProperty = (name) => STYLE_PROPERTY_NAMES.includes(name);
  var INITIAL_STYLE = {
    fill: [0, 0, 0],
    stroke: null,
    "stroke-width": 1,
    "stroke-linecap": "butt",
    "stroke-linejoin": "miter",
    "stroke-miterlimit": 4,
    "stroke-dasharray": null,
    "stroke-dashoffset": 0,
    "fill-rule": "nonzero",
    color: [0, 0, 0],
    visibility: "visible"
  };
  function declarations(element) {
    const entries = [];
    for (const name of STYLE_PROPERTIES) {
      const value = element.getAttribute(name);
      if (value !== null) entries.push([name, value]);
    }
    const styleText = element.getAttribute("style");
    if (styleText) {
      for (const declaration of styleText.split(";")) {
        const colon = declaration.indexOf(":");
        if (colon < 0) continue;
        const name = declaration.slice(0, colon).trim().toLowerCase();
        if (isStyleProperty(name)) entries.push([name, declaration.slice(colon + 1).replace(/!\s*important/i, "").trim()]);
      }
    }
    return entries;
  }
  var PROPERTY_PARSERS = {
    fill: (value) => parsePaint(value),
    stroke: (value) => parsePaint(value),
    color: (value) => {
      const color = parseColor(value);
      return color === CURRENT_COLOR ? void 0 : color;
    },
    "stroke-width": (value, viewport) => {
      const width = parseLength(value, viewport.diagonal, void 0);
      return width !== void 0 && width >= 0 ? width : void 0;
    },
    "stroke-linecap": (value) => value === "butt" || value === "round" || value === "square" ? value : void 0,
    "stroke-linejoin": (value) => value === "miter" || value === "round" || value === "bevel" || value === "miter-clip" || value === "arcs" ? value : void 0,
    "stroke-miterlimit": (value) => {
      const limit = Number(value);
      return value && limit >= 1 ? limit : void 0;
    },
    "stroke-dasharray": (value, viewport) => {
      if (value === "none") return null;
      const lengths = value.split(/[\s,]+/).filter(Boolean).map((part) => parseLength(part, viewport.diagonal, void 0));
      if (!lengths.length || !lengths.every((length) => length !== void 0 && length >= 0)) return void 0;
      if (!lengths.some((length) => length > 0)) return null;
      return lengths.length % 2 ? lengths.concat(lengths) : lengths;
    },
    "stroke-dashoffset": (value, viewport) => parseLength(value, viewport.diagonal, void 0),
    "fill-rule": (value) => value === "nonzero" || value === "evenodd" ? value : void 0,
    visibility: (value) => value === "visible" || value === "hidden" || value === "collapse" ? value : void 0,
    display: (value) => value,
    overflow: (value) => value
  };
  function applyProperty(style, name, text, viewport) {
    const value = PROPERTY_PARSERS[name](text.trim(), viewport);
    if (value !== void 0) style[name] = value;
  }
  function computeStyle(element, parentStyle, viewport) {
    const style = { ...parentStyle, display: "inline", overflow: "hidden" };
    for (const [name, text] of declarations(element)) {
      if (text === "inherit") continue;
      applyProperty(style, name, text, viewport);
    }
    return style;
  }
  function resolvePaint(paint, style) {
    return paint === CURRENT_COLOR ? style.color : paint;
  }
  function createContent() {
    return {
      lines: [],
      ctm: IDENTITY,
      decimals: 1,
      state: { fill: "0 g", stroke: "0 G", width: 1, cap: 0, join: 0, miter: 10, dash: "[] 0" },
      stack: []
    };
  }
  function save(content) {
    content.lines.push("q");
    content.stack.push({ ctm: content.ctm, decimals: content.decimals, state: { ...content.state } });
  }
  function restore(content) {
    content.lines.push("Q");
    Object.assign(content, content.stack.pop());
  }
  function concat(content, matrix) {
    const [a, b, c, d, e, f] = matrix;
    content.lines.push(`${fmt(a, 6)} ${fmt(b, 6)} ${fmt(c, 6)} ${fmt(d, 6)} ${fmt(e, 4)} ${fmt(f, 4)} cm`);
    content.ctm = multiply(content.ctm, matrix);
    const [ca, cb, cc, cd] = content.ctm;
    const scale = Math.sqrt(Math.abs(ca * cd - cb * cc));
    content.decimals = Math.max(0, Math.min(6, Math.ceil(Math.log10(scale * 10))));
  }
  function colorOperator(rgb, stroking) {
    const [r, g, b] = rgb.map((channel) => fmt(channel / 255, 3));
    if (r === g && g === b) return `${r} ${stroking ? "G" : "g"}`;
    return `${r} ${g} ${b} ${stroking ? "RG" : "rg"}`;
  }
  function setState(content, key, value, operator) {
    if (content.state[key] === value) return;
    content.state[key] = value;
    content.lines.push(operator);
  }
  var CAPS = { butt: 0, round: 1, square: 2 };
  var JOINS = { miter: 0, "miter-clip": 0, arcs: 0, round: 1, bevel: 2 };
  function setStrokeState(content, rgb, style) {
    const color = colorOperator(rgb, true);
    setState(content, "stroke", color, color);
    const width = fmt(style["stroke-width"], 3);
    setState(content, "width", width, `${width} w`);
    const cap = CAPS[style["stroke-linecap"]];
    setState(content, "cap", cap, `${cap} J`);
    const join = JOINS[style["stroke-linejoin"]];
    setState(content, "join", join, `${join} j`);
    if (join === 0) setState(content, "miter", style["stroke-miterlimit"], `${fmt(style["stroke-miterlimit"], 3)} M`);
    const lengths = style["stroke-dasharray"];
    const dash = lengths ? `[${lengths.map((length) => fmt(length, 3)).join(" ")}] ${fmt(style["stroke-dashoffset"], 3)}` : "[] 0";
    setState(content, "dash", dash, `${dash} d`);
  }
  function createPath(decimals) {
    const lines = [];
    let pendingMove = null;
    let current = "";
    let afterMove = false;
    const n = (value) => fmt(value, decimals);
    const path = {
      lines,
      segments: 0,
      moveTo(x, y) {
        pendingMove = null;
        current = `${n(x)} ${n(y)}`;
        afterMove = true;
        lines.push(`${current} m`);
      },
      beforeSegment() {
        if (pendingMove) path.moveTo(pendingMove[0], pendingMove[1]);
        path.segments++;
      },
      lineTo(x, y) {
        const point = `${n(x)} ${n(y)}`;
        if (point === current && !afterMove && !pendingMove) return;
        path.beforeSegment();
        lines.push(`${point} l`);
        current = point;
        afterMove = false;
      },
      curveTo(x1, y1, x2, y2, x, y) {
        path.beforeSegment();
        current = `${n(x)} ${n(y)}`;
        afterMove = false;
        lines.push(`${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${current} c`);
      },
      close(startX, startY) {
        path.segments++;
        lines.push("h");
        pendingMove = [startX, startY];
      }
    };
    return path;
  }
  function arcTo(path, x1, y1, rx, ry, angle, largeArc, sweep, x2, y2) {
    if (x1 === x2 && y1 === y2) return;
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    if (!rx || !ry) {
      path.lineTo(x2, y2);
      return;
    }
    const phi = angle * Math.PI / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x1 - x2) / 2;
    const dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy;
    const y1p = -sin * dx + cos * dy;
    const lambda = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
    if (lambda > 1) {
      rx *= Math.sqrt(lambda);
      ry *= Math.sqrt(lambda);
    }
    const rxx = rx * rx;
    const ryy = ry * ry;
    const numerator = rxx * ryy - rxx * y1p * y1p - ryy * x1p * x1p;
    const denominator = rxx * y1p * y1p + ryy * x1p * x1p;
    let factor = Math.sqrt(Math.max(0, numerator / denominator));
    if (largeArc === sweep) factor = -factor;
    const cxp = factor * rx * y1p / ry;
    const cyp = -factor * ry * x1p / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
    const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const vectorAngle = (ux2, uy2, vx, vy) => Math.atan2(ux2 * vy - uy2 * vx, ux2 * vx + uy2 * vy);
    const ux = (x1p - cxp) / rx;
    const uy = (y1p - cyp) / ry;
    const start = vectorAngle(1, 0, ux, uy);
    let sweepAngle = vectorAngle(ux, uy, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && sweepAngle > 0) sweepAngle -= 2 * Math.PI;
    else if (sweep && sweepAngle < 0) sweepAngle += 2 * Math.PI;
    const count = Math.max(1, Math.ceil(Math.abs(sweepAngle) / (Math.PI / 2) - 1e-7));
    const step = sweepAngle / count;
    const handle = 4 / 3 * Math.tan(step / 4);
    const toUser = (unitX, unitY) => [cx + cos * rx * unitX - sin * ry * unitY, cy + sin * rx * unitX + cos * ry * unitY];
    for (let i = 0; i < count; i++) {
      const from = start + i * step;
      const to = from + step;
      const [c1x, c1y] = toUser(Math.cos(from) - handle * Math.sin(from), Math.sin(from) + handle * Math.cos(from));
      const [c2x, c2y] = toUser(Math.cos(to) + handle * Math.sin(to), Math.sin(to) - handle * Math.cos(to));
      const [x, y] = i === count - 1 ? [x2, y2] : toUser(Math.cos(to), Math.sin(to));
      path.curveTo(c1x, c1y, c2x, c2y, x, y);
    }
  }
  var ARGUMENT_COUNTS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  var COMMAND_TOKEN = /[\s,]*([MmLlHhVvCcSsQqTtAaZz])/y;
  var NUMBER_TOKEN = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
  var FLAG_TOKEN = /[\s,]*([01])/y;
  function tracePathData(data, path) {
    let index = 0;
    let x = 0;
    let y = 0;
    let startX = 0;
    let startY = 0;
    let controlX = 0;
    let controlY = 0;
    let previous = "";
    const readGroup = (count, isArc) => {
      const values = [];
      let position = index;
      for (let i = 0; i < count; i++) {
        const token = isArc && (i === 3 || i === 4) ? FLAG_TOKEN : NUMBER_TOKEN;
        token.lastIndex = position;
        const match = token.exec(data);
        if (!match) return i === 0 ? null : false;
        values.push(Number(match[1]));
        position = token.lastIndex;
      }
      index = position;
      return values;
    };
    for (; ; ) {
      COMMAND_TOKEN.lastIndex = index;
      const commandMatch = COMMAND_TOKEN.exec(data);
      if (!commandMatch) return;
      index = COMMAND_TOKEN.lastIndex;
      let command = commandMatch[1];
      if (!previous && command !== "M" && command !== "m") return;
      let lower = command.toLowerCase();
      if (lower === "z") {
        path.close(startX, startY);
        x = startX;
        y = startY;
        previous = "z";
        continue;
      }
      for (let first = true; ; first = false) {
        const values = readGroup(ARGUMENT_COUNTS[lower], lower === "a");
        if (values === false || values === null && first) return;
        if (values === null) break;
        const relative = command === lower;
        const offsetX = relative ? x : 0;
        const offsetY = relative ? y : 0;
        switch (lower) {
          case "m":
            x = values[0] + offsetX;
            y = values[1] + offsetY;
            startX = x;
            startY = y;
            path.moveTo(x, y);
            command = relative ? "l" : "L";
            lower = "l";
            break;
          case "l":
            x = values[0] + offsetX;
            y = values[1] + offsetY;
            path.lineTo(x, y);
            break;
          case "h":
            x = values[0] + offsetX;
            path.lineTo(x, y);
            break;
          case "v":
            y = values[0] + offsetY;
            path.lineTo(x, y);
            break;
          case "c":
          case "s": {
            let x1;
            let y1;
            let rest = values;
            if (lower === "c") {
              x1 = values[0] + offsetX;
              y1 = values[1] + offsetY;
              rest = values.slice(2);
            } else {
              const smooth = previous === "c" || previous === "s";
              x1 = smooth ? 2 * x - controlX : x;
              y1 = smooth ? 2 * y - controlY : y;
            }
            controlX = rest[0] + offsetX;
            controlY = rest[1] + offsetY;
            const endX = rest[2] + offsetX;
            const endY = rest[3] + offsetY;
            path.curveTo(x1, y1, controlX, controlY, endX, endY);
            x = endX;
            y = endY;
            break;
          }
          case "q":
          case "t": {
            let endX;
            let endY;
            if (lower === "q") {
              controlX = values[0] + offsetX;
              controlY = values[1] + offsetY;
              endX = values[2] + offsetX;
              endY = values[3] + offsetY;
            } else {
              const smooth = previous === "q" || previous === "t";
              controlX = smooth ? 2 * x - controlX : x;
              controlY = smooth ? 2 * y - controlY : y;
              endX = values[0] + offsetX;
              endY = values[1] + offsetY;
            }
            path.curveTo(
              x + 2 / 3 * (controlX - x),
              y + 2 / 3 * (controlY - y),
              endX + 2 / 3 * (controlX - endX),
              endY + 2 / 3 * (controlY - endY),
              endX,
              endY
            );
            x = endX;
            y = endY;
            break;
          }
          default: {
            const endX = values[5] + offsetX;
            const endY = values[6] + offsetY;
            arcTo(path, x, y, values[0], values[1], values[2], values[3], values[4], endX, endY);
            x = endX;
            y = endY;
          }
        }
        previous = lower;
      }
    }
  }
  function traceEllipse(path, cx, cy, rx, ry) {
    const kx = KAPPA * rx;
    const ky = KAPPA * ry;
    path.moveTo(cx + rx, cy);
    path.curveTo(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry);
    path.curveTo(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy);
    path.curveTo(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry);
    path.curveTo(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy);
    path.close(cx + rx, cy);
  }
  function traceRect(path, x, y, width, height, rx, ry) {
    const right = x + width;
    const bottom = y + height;
    const kx = KAPPA * rx;
    const ky = KAPPA * ry;
    const edge = (toX, toY, fromX, fromY) => {
      if (toX !== fromX || toY !== fromY) path.lineTo(toX, toY);
    };
    path.moveTo(x + rx, y);
    edge(right - rx, y, x + rx, y);
    if (rx) path.curveTo(right - rx + kx, y, right, y + ry - ky, right, y + ry);
    edge(right, bottom - ry, right, y + ry);
    if (rx) path.curveTo(right, bottom - ry + ky, right - rx + kx, bottom, right - rx, bottom);
    edge(x + rx, bottom, right - rx, bottom);
    if (rx) path.curveTo(x + rx - kx, bottom, x, bottom - ry + ky, x, bottom - ry);
    edge(x, y + ry, x, bottom - ry);
    if (rx) path.curveTo(x, y + ry - ky, x + rx - kx, y, x + rx, y);
    path.close(x + rx, y);
  }
  function radii(element, viewport, maxX, maxY) {
    let rx = parseLength(element.getAttribute("rx"), viewport.width, -1);
    let ry = parseLength(element.getAttribute("ry"), viewport.height, -1);
    if (rx < 0) rx = ry;
    if (ry < 0) ry = rx;
    return [Math.max(0, Math.min(rx, maxX)), Math.max(0, Math.min(ry, maxY))];
  }
  function shapePath(element, tag, viewport, decimals) {
    const path = createPath(decimals);
    const length = (name, reference) => parseLength(element.getAttribute(name), reference, 0);
    switch (tag) {
      case "path":
        tracePathData(element.getAttribute("d") || "", path);
        break;
      case "rect": {
        const width = length("width", viewport.width);
        const height = length("height", viewport.height);
        if (width <= 0 || height <= 0) return null;
        const [rx, ry] = radii(element, viewport, width / 2, height / 2);
        traceRect(path, length("x", viewport.width), length("y", viewport.height), width, height, rx && ry ? rx : 0, rx && ry ? ry : 0);
        break;
      }
      case "circle": {
        const r = length("r", viewport.diagonal);
        if (r <= 0) return null;
        traceEllipse(path, length("cx", viewport.width), length("cy", viewport.height), r, r);
        break;
      }
      case "ellipse": {
        const [rx, ry] = radii(element, viewport, Infinity, Infinity);
        if (rx <= 0 || ry <= 0) return null;
        traceEllipse(path, length("cx", viewport.width), length("cy", viewport.height), rx, ry);
        break;
      }
      case "line":
        path.moveTo(length("x1", viewport.width), length("y1", viewport.height));
        path.lineTo(length("x2", viewport.width), length("y2", viewport.height));
        break;
      default: {
        const values = numbers(element.getAttribute("points"));
        for (let i = 0; i + 1 < values.length; i += 2) {
          if (i === 0) path.moveTo(values[0], values[1]);
          else path.lineTo(values[i], values[i + 1]);
        }
        if (tag === "polygon" && values.length >= 4) path.close(values[0], values[1]);
      }
    }
    return path.segments ? path : null;
  }
  var SHAPE_TAGS = /* @__PURE__ */ new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
  var ALIGNMENTS = /^x(Min|Mid|Max)Y(Min|Mid|Max)$/;
  function viewBoxMatrix(viewBox, aspectText, x, y, width, height) {
    const words = (aspectText || "").trim().split(/\s+/).filter((word) => word !== "defer");
    const firstWord = words[0];
    const align = firstWord === "none" || firstWord !== void 0 && ALIGNMENTS.test(firstWord) ? firstWord : "xMidYMid";
    let scaleX = width / viewBox[2];
    let scaleY = height / viewBox[3];
    let translateX = x;
    let translateY = y;
    if (align !== "none") {
      const scale = words[1] === "slice" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
      scaleX = scale;
      scaleY = scale;
      const [, alignX = "", alignY = ""] = ALIGNMENTS.exec(align);
      const share = { Min: 0, Mid: 0.5, Max: 1 };
      translateX += (width - viewBox[2] * scale) * share[alignX];
      translateY += (height - viewBox[3] * scale) * share[alignY];
    }
    return [scaleX, 0, 0, scaleY, translateX - viewBox[0] * scaleX, translateY - viewBox[1] * scaleY];
  }
  function viewportOf(width, height) {
    return { width, height, diagonal: Math.sqrt((width * width + height * height) / 2) };
  }
  function parseViewBox(text) {
    const values = numbers(text);
    if (values.length !== 4) return null;
    const [x = 0, y = 0, width = 0, height = 0] = values;
    return width > 0 && height > 0 ? [x, y, width, height] : false;
  }
  function renderViewport(element, style, x, y, width, height, content) {
    if (!(width > 0 && height > 0)) return;
    const viewBox = parseViewBox(element.getAttribute("viewBox"));
    if (viewBox === false) return;
    save(content);
    if (style.overflow !== "visible" && style.overflow !== "auto") {
      const n = (value) => fmt(value, content.decimals);
      content.lines.push(`${n(x)} ${n(y)} ${n(width)} ${n(height)} re W n`);
    }
    if (viewBox) concat(content, viewBoxMatrix(viewBox, element.getAttribute("preserveAspectRatio"), x, y, width, height));
    else if (x || y) concat(content, [1, 0, 0, 1, x, y]);
    const viewport = viewBox ? viewportOf(viewBox[2], viewBox[3]) : viewportOf(width, height);
    renderChildren(element, style, viewport, content);
    restore(content);
  }
  function renderChildren(parentElement, style, viewport, content) {
    for (const child of parentElement.children) renderElement(child, style, viewport, content);
  }
  function renderElement(element, parentStyle, viewport, content) {
    const tag = element.localName;
    const isShape = SHAPE_TAGS.has(tag);
    if (!isShape && tag !== "g" && tag !== "a" && tag !== "svg") return;
    const style = computeStyle(element, parentStyle, viewport);
    if (style.display === "none") return;
    if (tag === "svg") {
      const x = parseLength(element.getAttribute("x"), viewport.width, 0);
      const y = parseLength(element.getAttribute("y"), viewport.height, 0);
      const width = parseLength(element.getAttribute("width") ?? "100%", viewport.width, viewport.width);
      const height = parseLength(element.getAttribute("height") ?? "100%", viewport.height, viewport.height);
      renderViewport(element, style, x, y, width, height, content);
      return;
    }
    const matrix = parseTransform(element.getAttribute("transform"));
    if (matrix && Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]) < 1e-12) return;
    if (matrix) {
      save(content);
      concat(content, matrix);
    }
    if (isShape) paintShape(element, tag, style, viewport, content);
    else renderChildren(element, style, viewport, content);
    if (matrix) restore(content);
  }
  function paintShape(element, tag, style, viewport, content) {
    if (style.visibility !== "visible") return;
    const fillColor = tag === "line" ? null : resolvePaint(style.fill, style);
    const strokeColor = style["stroke-width"] > 0 ? resolvePaint(style.stroke, style) : null;
    if (!fillColor && !strokeColor) return;
    const path = shapePath(element, tag, viewport, content.decimals);
    if (!path) return;
    if (fillColor) {
      const color = colorOperator(fillColor, false);
      setState(content, "fill", color, color);
    }
    if (strokeColor) setStrokeState(content, strokeColor, style);
    const evenOdd = style["fill-rule"] === "evenodd" ? "*" : "";
    const operator = fillColor ? strokeColor ? `B${evenOdd}` : `f${evenOdd}` : "S";
    content.lines.push(path.lines.join("\n"), operator);
  }
  function renderSheet(svgText, widthPt, heightPt) {
    const svgDocument = new DOMParser().parseFromString(String(svgText), "image/svg+xml");
    const rootElement = svgDocument.documentElement;
    if (svgDocument.getElementsByTagName("parsererror").length || !rootElement || rootElement.localName !== "svg") {
      throw new Error("Sheet SVG could not be parsed");
    }
    const content = createContent();
    concat(content, [1, 0, 0, -1, 0, heightPt]);
    const viewBox = parseViewBox(rootElement.getAttribute("viewBox"));
    if (viewBox === false) return content.lines.join("\n");
    const userBox = viewBox || [0, 0, widthPt / PT_PER_MM * 10, heightPt / PT_PER_MM * 10];
    concat(content, viewBoxMatrix(userBox, rootElement.getAttribute("preserveAspectRatio"), 0, 0, widthPt, heightPt));
    const viewport = viewportOf(userBox[2], userBox[3]);
    const style = computeStyle(rootElement, INITIAL_STYLE, viewport);
    if (style.display !== "none") renderChildren(rootElement, style, viewport, content);
    return content.lines.join("\n");
  }
  async function deflate(bytes) {
    if (typeof CompressionStream !== "function") return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function sheetsToPdf(svgStrings, { widthMm, heightMm } = {}) {
    if (!(widthMm && widthMm > 0 && heightMm && heightMm > 0)) throw new Error("widthMm and heightMm must be positive numbers");
    const svgTexts = Array.from(svgStrings ?? []);
    if (!svgTexts.length) throw new Error("No sheets to put in the PDF");
    const widthPt = widthMm * PT_PER_MM;
    const heightPt = heightMm * PT_PER_MM;
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    const push = (part) => {
      const bytes = typeof part === "string" ? encoder.encode(part) : part;
      chunks.push(bytes);
      length += bytes.length;
    };
    const object = (id, dictionary, stream) => {
      offsets[id] = length;
      push(`${id} 0 obj
${dictionary}
`);
      if (stream) {
        push("stream\n");
        push(stream);
        push("\nendstream\n");
      }
      push("endobj\n");
    };
    push("%PDF-1.4\n");
    push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const pageIds = svgTexts.map((_, i) => 3 + i * 2);
    object(1, "<< /Type /Catalog /Pages 2 0 R >>");
    object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
    const mediaBox = `[0 0 ${fmt(widthPt, 4)} ${fmt(heightPt, 4)}]`;
    for (const [i, svgText] of svgTexts.entries()) {
      const plain = encoder.encode(renderSheet(svgText, widthPt, heightPt));
      const compressed = await deflate(plain);
      const pageId = pageIds[i];
      object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox ${mediaBox} /Resources << >> /Contents ${pageId + 1} 0 R >>`);
      if (compressed) object(pageId + 1, `<< /Length ${compressed.length} /Filter /FlateDecode >>`, compressed);
      else object(pageId + 1, `<< /Length ${plain.length} >>`, plain);
    }
    const size = 3 + pageIds.length * 2;
    const xref = length;
    push(`xref
0 ${size}
0000000000 65535 f 
${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n 
`).join("")}`);
    push(`trailer
<< /Size ${size} /Root 1 0 R >>
startxref
${xref}
%%EOF
`);
    return new Blob(chunks, { type: "application/pdf" });
  }

  // src/entries/pdf-vector.ts
  window.BCB_PDF = { sheetsToPdf };
})();
