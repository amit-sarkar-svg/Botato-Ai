import PptxGenJS from "pptxgenjs";

const HEIGHT = 7.5;
const FONT_BODY = "Aptos";

const clean = (value, fallback = "") =>
  typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim()
    : fallback;

const paletteFor = (theme) => {
  const key = String(theme || "").toLowerCase();
  const themes = {
    dark: { ink: "101827", surface: "1C2738", accent: "7DD3C7", secondary: "A5B4FC", paper: "F7F9FC", text: "1B2432", muted: "617084" },
    blue: { ink: "10243A", surface: "EAF2FA", accent: "2B74C8", secondary: "60B6C8", paper: "F7FAFD", text: "172638", muted: "617084" },
    green: { ink: "12352F", surface: "E9F4EF", accent: "168A70", secondary: "D69E3D", paper: "F7FAF8", text: "1B302B", muted: "60736C" },
    warm: { ink: "3A2530", surface: "F7EEE9", accent: "C45B45", secondary: "D49A49", paper: "FCF9F6", text: "352832", muted: "796B70" },
    minimal: { ink: "20242C", surface: "F0F1F3", accent: "414D62", secondary: "9A7158", paper: "FFFFFF", text: "20242C", muted: "68707B" },
  };
  return themes[key] || themes.blue;
};

const normalizePoints = (points) =>
  (Array.isArray(points) ? points : [])
    .map((point) => clean(typeof point === "string" ? point : point?.text))
    .filter(Boolean)
    .slice(0, 10);

const normalizeDeck = (data = {}) => ({
  title: clean(data.title, "Generated presentation") || "Generated presentation",
  subtitle: clean(data.subtitle),
  coverVisualQuery: clean(data.coverVisualQuery),
  coverImage: data.coverImage && typeof data.coverImage.data === "string" ? data.coverImage : null,
  theme: clean(data.theme, "blue").toLowerCase(),
  slides: (Array.isArray(data.slides) ? data.slides : []).slice(0, 29).map((slide) => ({
    layout: clean(slide?.layout, "content").toLowerCase(),
    heading: clean(slide?.heading, "Key ideas") || "Key ideas",
    subtitle: clean(slide?.subtitle),
    visualQuery: clean(slide?.visualQuery),
    image: slide?.image && typeof slide.image.data === "string" ? slide.image : null,
    body: clean(slide?.body),
    points: normalizePoints(slide?.points),
    quote: clean(slide?.quote),
    attribution: clean(slide?.attribution),
    notes: clean(slide?.notes),
    left: slide?.left && typeof slide.left === "object" ? {
      heading: clean(slide.left.heading, "Option A"),
      points: normalizePoints(slide.left.points),
    } : null,
    right: slide?.right && typeof slide.right === "object" ? {
      heading: clean(slide.right.heading, "Option B"),
      points: normalizePoints(slide.right.points),
    } : null,
    metrics: (Array.isArray(slide?.metrics) ? slide.metrics : [])
      .slice(0, 4)
      .map((metric) => ({
        value: clean(metric?.value),
        label: clean(metric?.label),
        detail: clean(metric?.detail),
      }))
      .filter((metric) => metric.value || metric.label),
    timeline: (Array.isArray(slide?.timeline) ? slide.timeline : [])
      .slice(0, 6)
      .map((step) => ({
        label: clean(step?.label, "Step"),
        detail: clean(step?.detail),
      })),
    columns: (Array.isArray(slide?.columns) ? slide.columns : [])
      .slice(0, 3)
      .map((column) => ({
        heading: clean(column?.heading, "Focus"),
        points: normalizePoints(column?.points),
      })),
  })),
});

const addText = (slide, text, options = {}) => {
  if (!text) return;
  slide.addText(text, {
    fontFace: FONT_BODY,
    color: "263244",
    margin: 0,
    breakLine: false,
    valign: "mid",
    fit: "shrink",
    ...options,
  });
};

const addRect = (slide, pptx, x, y, w, h, fill, radius = false, extra = {}) => {
  slide.addShape(radius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
    x, y, w, h,
    rectRadius: 0.12,
    line: { color: fill, transparency: 100 },
    fill: { color: fill },
    ...extra,
  });
};

const addFooter = (slide, number, palette) => {
  slide.addShape("line", {
    x: 0.8, y: 7.0, w: 11.75, h: 0,
    line: { color: "DDE3EA", transparency: 15, width: 0.6 },
  });
  addText(slide, String(number).padStart(2, "0"), {
    x: 11.95, y: 7.12, w: 0.55, h: 0.2,
    fontSize: 8.5, color: palette.muted, align: "right",
  });
};

const addHeading = (slide, heading, subtitle, palette, index) => {
  addText(slide, `IDEA  ${String(index).padStart(2, "0")}`, {
    x: 0.8, y: 0.42, w: 2.5, h: 0.25,
    fontSize: 9, bold: true, charSpacing: 1.3, color: palette.accent,
  });
  addText(slide, heading, {
    x: 0.78, y: 0.82, w: 11.7, h: 0.72,
    fontSize: 30, bold: true, color: palette.text,
  });
  if (subtitle) {
    addText(slide, subtitle, {
      x: 0.8, y: 1.58, w: 11.55, h: 0.4,
      fontSize: 13, color: palette.muted, valign: "top",
    });
  }
};

const addBulletList = (slide, pptx, points, x, y, w, h, palette) => {
  if (!points.length) return;
  const rowHeight = Math.min(0.86, h / points.length);
  points.forEach((point, index) => {
    const rowY = y + index * rowHeight;
    slide.addShape(pptx.ShapeType.ellipse, {
      x, y: rowY + 0.16, w: 0.11, h: 0.11,
      line: { color: palette.accent, transparency: 100 },
      fill: { color: palette.accent },
    });
    addText(slide, point, {
      x: x + 0.26, y: rowY, w: w - 0.26, h: rowHeight - 0.02,
      fontSize: 16, color: palette.text, valign: "top", breakLine: false,
    });
  });
};

const visualKindFor = (text = "") => {
  const value = text.toLowerCase();
  if (/team|people|culture|customer|user|community|leadership/.test(value)) return "people";
  if (/growth|revenue|sales|finance|metric|performance|market/.test(value)) return "growth";
  if (/roadmap|timeline|phase|process|journey|plan|step|launch/.test(value)) return "journey";
  if (/technology|digital|\bai\b|software|data|platform|product|system/.test(value)) return "technology";
  if (/nature|climate|energy|sustain|environment|health|wellbeing/.test(value)) return "nature";
  return "abstract";
};

const svgData = (heading, palette, index, cover = false) => {
  const kind = visualKindFor(heading);
  const background = cover ? palette.ink : palette.surface;
  const accent = `#${palette.accent}`;
  const secondary = `#${palette.secondary}`;
  const pale = cover ? "#FFFFFF" : `#${palette.text}`;
  const base = `
    <rect width="960" height="720" rx="42" fill="#${background}"/>
    <circle cx="790" cy="115" r="190" fill="${accent}" opacity=".10"/>
    <circle cx="160" cy="640" r="220" fill="${secondary}" opacity=".11"/>
    <path d="M38 555 C240 450 310 670 500 560 S800 500 930 370" fill="none" stroke="${accent}" stroke-width="2" opacity=".24"/>
  `;
  let motif = "";
  if (kind === "growth") {
    motif = `
      <rect x="135" y="120" width="690" height="480" rx="30" fill="${pale}" opacity=".94"/>
      <path d="M205 500 H755" stroke="${secondary}" stroke-width="3" opacity=".45"/>
      <rect x="250" y="375" width="85" height="125" rx="12" fill="${secondary}" opacity=".75"/>
      <rect x="395" y="300" width="85" height="200" rx="12" fill="${accent}" opacity=".82"/>
      <rect x="540" y="220" width="85" height="280" rx="12" fill="${secondary}" opacity=".9"/>
      <rect x="685" y="155" width="85" height="345" rx="12" fill="${accent}"/>
      <path d="M220 360 L410 270 L555 205 L720 115" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="720" cy="115" r="19" fill="${secondary}"/>
    `;
  } else if (kind === "journey") {
    motif = `
      <rect x="100" y="135" width="760" height="450" rx="34" fill="${pale}" opacity=".94"/>
      <path d="M185 370 C320 210 440 535 565 355 S730 225 790 310" fill="none" stroke="${accent}" stroke-width="15" stroke-linecap="round"/>
      <circle cx="185" cy="370" r="44" fill="${secondary}"/>
      <circle cx="405" cy="365" r="44" fill="${accent}"/>
      <circle cx="565" cy="355" r="44" fill="${secondary}"/>
      <circle cx="790" cy="310" r="54" fill="${accent}"/>
      <rect x="150" y="455" width="125" height="18" rx="9" fill="${secondary}" opacity=".45"/>
      <rect x="500" y="455" width="135" height="18" rx="9" fill="${accent}" opacity=".4"/>
    `;
  } else if (kind === "people") {
    motif = `
      <rect x="110" y="125" width="740" height="470" rx="36" fill="${pale}" opacity=".94"/>
      <circle cx="480" cy="265" r="82" fill="${accent}"/>
      <path d="M335 520 C345 405 400 365 480 365 S615 405 625 520" fill="${accent}" opacity=".84"/>
      <circle cx="280" cy="330" r="62" fill="${secondary}"/>
      <path d="M165 520 C175 430 215 395 280 395 S385 430 395 520" fill="${secondary}" opacity=".8"/>
      <circle cx="680" cy="330" r="62" fill="${secondary}"/>
      <path d="M565 520 C575 430 615 395 680 395 S785 430 795 520" fill="${secondary}" opacity=".8"/>
      <circle cx="480" cy="265" r="18" fill="${pale}" opacity=".78"/>
      <circle cx="280" cy="330" r="14" fill="${pale}" opacity=".78"/>
      <circle cx="680" cy="330" r="14" fill="${pale}" opacity=".78"/>
    `;
  } else if (kind === "technology") {
    motif = `
      <rect x="120" y="110" width="720" height="500" rx="38" fill="${pale}" opacity=".94"/>
      <rect x="205" y="190" width="550" height="320" rx="25" fill="${accent}" opacity=".18" stroke="${accent}" stroke-width="8"/>
      <rect x="260" y="250" width="170" height="195" rx="20" fill="${secondary}" opacity=".82"/>
      <rect x="470" y="250" width="225" height="34" rx="17" fill="${accent}"/>
      <rect x="470" y="315" width="180" height="20" rx="10" fill="${secondary}" opacity=".7"/>
      <rect x="470" y="360" width="215" height="20" rx="10" fill="${secondary}" opacity=".48"/>
      <rect x="470" y="405" width="140" height="20" rx="10" fill="${secondary}" opacity=".34"/>
      <circle cx="345" cy="345" r="46" fill="${pale}" opacity=".86"/>
      <path d="M325 348 L340 365 L372 324" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  } else if (kind === "nature") {
    motif = `
      <rect x="115" y="120" width="730" height="485" rx="38" fill="${pale}" opacity=".94"/>
      <circle cx="680" cy="250" r="90" fill="${secondary}" opacity=".82"/>
      <path d="M165 505 C290 335 405 590 530 405 S700 455 800 320" fill="none" stroke="${accent}" stroke-width="25" stroke-linecap="round"/>
      <path d="M330 495 C320 385 370 300 460 245 C480 350 440 445 330 495Z" fill="${secondary}" opacity=".88"/>
      <path d="M525 485 C525 365 585 285 690 245 C690 355 635 450 525 485Z" fill="${accent}" opacity=".86"/>
      <path d="M330 495 L405 365 M525 485 L620 345" stroke="${pale}" stroke-width="8" opacity=".75"/>
    `;
  } else {
    motif = `
      <rect x="125" y="120" width="710" height="480" rx="38" fill="${pale}" opacity=".94"/>
      <circle cx="375" cy="340" r="155" fill="${accent}" opacity=".88"/>
      <circle cx="565" cy="295" r="125" fill="${secondary}" opacity=".8"/>
      <circle cx="570" cy="430" r="95" fill="${accent}" opacity=".62"/>
      <path d="M250 500 C370 405 495 540 715 190" fill="none" stroke="${pale}" stroke-width="12" opacity=".78"/>
      <circle cx="715" cy="190" r="27" fill="${secondary}"/>
      <rect x="260" y="570" width="315" height="15" rx="7" fill="${secondary}" opacity=".55"/>
    `;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720"><defs><linearGradient id="wash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity=".15"/><stop offset="1" stop-color="${secondary}" stop-opacity=".2"/></linearGradient></defs><rect width="960" height="720" rx="42" fill="url(#wash)"/>${base}${motif}<text x="810" y="670" text-anchor="end" font-family="Arial" font-size="18" font-weight="700" fill="${accent}" opacity=".8">${String(index).padStart(2, "0")}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};

const addIllustration = (slide, heading, palette, index, x, y, w, h, cover = false, image = null) => {
  slide.addImage({
    data: image?.data || svgData(heading, palette, index, cover),
    x, y, w, h,
    ...(image?.data
      ? {
          sizing: { type: "cover", w, h },
          rounding: true,
          altText: image.altText || heading,
        }
      : {}),
  });
};

const addCover = (pptx, deck, palette) => {
  const slide = pptx.addSlide();
  slide.background = { color: palette.ink };
  addRect(slide, pptx, 0, 0, 0.18, HEIGHT, palette.accent);
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 9.35, y: -1.25, w: 5.4, h: 5.4,
    line: { color: palette.accent, transparency: 75, width: 1.5 },
    fill: { color: palette.accent, transparency: 88 },
  });
  addIllustration(slide, deck.title, palette, 0, 7.0, 0, 6.333, HEIGHT, true, deck.coverImage);
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 10.2, y: 3.15, w: 3.2, h: 3.2,
    line: { color: palette.secondary, transparency: 55, width: 1.2 },
    fill: { color: palette.secondary, transparency: 92 },
  });
  addText(slide, "BOTATO AI", {
    x: 0.95, y: 0.72, w: 2.2, h: 0.3,
    fontSize: 10, bold: true, charSpacing: 1.6, color: palette.accent,
  });
  addText(slide, deck.title, {
    x: 0.92, y: 2.05, w: 5.65, h: 2.15,
    fontSize: 42, bold: true, color: "FFFFFF",
    valign: "mid", breakLine: false,
  });
  if (deck.subtitle) {
    addText(slide, deck.subtitle, {
      x: 0.97, y: 4.5, w: 5.5, h: 0.85,
      fontSize: 18, color: "D7E1EA", valign: "top",
    });
  }
  return slide;
};

const addStandardSlide = (slide, pptx, item, palette) => {
  const points = item.points;
  if (item.columns.length) {
    const gap = 0.24;
    const colW = (11.75 - gap * (item.columns.length - 1)) / item.columns.length;
    const top = 2.05;
    const height = 4.3;
    item.columns.forEach((column, index) => {
      const x = 0.78 + index * (colW + gap);
      if (index > 0) {
        slide.addShape("line", {
          x: x - gap / 2, y: top + 0.12, w: 0, h: height - 0.24,
          line: { color: "DDE3EA", width: 1 },
        });
      }
      addIllustration(slide, column.heading, palette, index + 1, x + colW - 1.15, top + 0.08, 0.85, 0.65);
      addText(slide, column.heading, {
        x: x + 0.27, y: top + 0.3, w: colW - 1.35, h: 0.62,
        fontSize: 18, bold: true, color: palette.text,
      });
      addBulletList(slide, pptx, column.points, x + 0.3, top + 1.2, colW - 0.6, height - 1.4, palette);
    });
    return;
  }

  slide.addShape("line", {
    x: 0.82, y: 2.1, w: 0, h: 4.1,
    line: { color: palette.accent, width: 2.2 },
  });
  if (item.body) {
    addText(slide, item.body, {
      x: 1.12, y: 2.28, w: 5.55, h: points.length ? 1.25 : 3.7,
      fontSize: 17, color: palette.text, valign: "top",
    });
  }
  if (points.length) {
    addBulletList(slide, pptx, points.slice(0, 5), 1.12, item.body ? 3.75 : 2.38, 5.55, item.body ? 2.25 : 3.7, palette);
  }
  addIllustration(slide, `${item.heading} ${item.body} ${points.join(" ")}`, palette, 1, 7.12, 2.02, 5.42, 4.35, false, item.image);
};

const addComparisonSlide = (slide, pptx, item, palette) => {
  const columns = item.left && item.right
    ? [item.left, item.right]
    : item.columns.slice(0, 2);
  if (columns.length < 2) return addStandardSlide(slide, pptx, item, palette);
  columns.forEach((column, index) => {
    const x = index ? 6.82 : 0.78;
    addRect(slide, pptx, x, 2.1, 5.72, 4.25, palette.surface, true);
    addRect(slide, pptx, x, 2.1, 5.72, 0.08, index ? palette.secondary : palette.accent);
    addIllustration(slide, column.heading, palette, index + 1, x + 4.42, 2.25, 1.08, 0.8, false, index === 1 ? item.image : null);
    addText(slide, column.heading, {
      x: x + 0.32, y: 2.42, w: 3.85, h: 0.54,
      fontSize: 18, bold: true, color: palette.text,
    });
    addBulletList(slide, pptx, column.points, x + 0.36, 3.14, 5.02, 2.8, palette);
  });
};

const addMetricsSlide = (slide, pptx, item, palette) => {
  const metrics = item.metrics.slice(0, 4);
  if (!metrics.length) return addStandardSlide(slide, pptx, item, palette);
  const gap = 0.22;
  const cardW = (11.75 - gap * (metrics.length - 1)) / metrics.length;
  metrics.forEach((metric, index) => {
    const x = 0.78 + index * (cardW + gap);
    if (index > 0) {
      slide.addShape("line", {
        x: x - gap / 2, y: 2.55, w: 0, h: 2.8,
        line: { color: "DDE3EA", width: 1 },
      });
    }
    addText(slide, metric.value, {
      x: x + 0.24, y: 2.92, w: cardW - 0.48, h: 0.72,
      fontSize: 30, bold: true, color: palette.accent,
      align: "center",
    });
    addText(slide, metric.label, {
      x: x + 0.24, y: 3.82, w: cardW - 0.48, h: 0.56,
      fontSize: 17, bold: true, color: palette.text, align: "center",
    });
    if (metric.detail) {
      addText(slide, metric.detail, {
        x: x + 0.24, y: 4.45, w: cardW - 0.48, h: 0.55,
        fontSize: 12, color: palette.muted, align: "center",
      });
    }
  });
};

const addTimelineSlide = (slide, pptx, item, palette) => {
  const steps = item.timeline;
  if (!steps.length) return addStandardSlide(slide, pptx, item, palette);
  const lineY = 3.05;
  slide.addShape(pptx.ShapeType.line, {
    x: 1.15, y: lineY, w: 11.0, h: 0,
    line: { color: palette.accent, width: 2.2, beginArrowType: "none", endArrowType: "none" },
  });
  const slotW = 11.0 / steps.length;
  steps.forEach((step, index) => {
    const center = 1.15 + slotW * (index + 0.5);
    slide.addShape(pptx.ShapeType.ellipse, {
      x: center - 0.12, y: lineY - 0.12, w: 0.24, h: 0.24,
      line: { color: palette.paper, width: 1.5 }, fill: { color: palette.accent },
    });
    addText(slide, step.label, {
      x: center - slotW / 2 + 0.08, y: 2.25, w: slotW - 0.16, h: 0.5,
      fontSize: 14, bold: true, color: palette.text,
      align: "center",
    });
    addText(slide, step.detail, {
      x: center - slotW / 2 + 0.08, y: 3.45, w: slotW - 0.16, h: 1.25,
      fontSize: 12, color: palette.muted, valign: "top", align: "center",
    });
  });
};

const addSlide = (pptx, item, index, palette) => {
  const slide = pptx.addSlide();
  slide.background = { color: palette.paper };
  addHeading(slide, item.heading, item.subtitle, palette, index);
  switch (item.layout) {
    case "comparison":
      addComparisonSlide(slide, pptx, item, palette);
      break;
    case "metrics":
      addMetricsSlide(slide, pptx, item, palette);
      break;
    case "timeline":
      addTimelineSlide(slide, pptx, item, palette);
      break;
    case "quote":
      addRect(slide, pptx, 0.78, 2.05, 11.75, 3.9, palette.surface, true);
      addText(slide, `“${item.quote || item.body || item.points[0] || "A clear idea, well expressed."}”`, {
        x: 1.25, y: 2.55, w: 7.0, h: 2.1,
        fontSize: 26, bold: true, color: palette.text,
        align: "left",
      });
      addText(slide, item.attribution, {
        x: 1.27, y: 5.05, w: 6.5, h: 0.38,
        fontSize: 13, color: palette.muted,
      });
      addIllustration(slide, item.heading, palette, 1, 8.5, 2.42, 3.5, 2.7, false, item.image);
      break;
    case "section":
      addRect(slide, pptx, 0.78, 2.15, 0.12, 3.6, palette.accent);
      addText(slide, item.body || item.points.join("  ·  "), {
        x: 1.2, y: 2.35, w: 6.3, h: 2.5,
        fontSize: 28, bold: true, color: palette.text,
        valign: "top",
      });
      addIllustration(slide, item.heading, palette, 1, 7.7, 2.2, 4.7, 3.7, false, item.image);
      break;
    default:
      addStandardSlide(slide, pptx, item, palette);
  }
  addFooter(slide, index + 1, palette);
  const notes = [item.notes, item.image?.credit].filter(Boolean).join("\n");
  if (notes) slide.addNotes(notes);
  return slide;
};

export const normalizePresentation = normalizeDeck;

export const generatePpt = async (input) => {
  const deck = normalizeDeck(input);
  const pptx = new PptxGenJS();
  const palette = paletteFor(deck.theme);

  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Botato AI";
  pptx.company = "Botato AI";
  pptx.subject = deck.subtitle || "Generated presentation";
  pptx.title = deck.title;
  pptx.lang = "en-US";
  pptx.theme = {
    headFontFace: FONT_BODY,
    bodyFontFace: FONT_BODY,
    lang: "en-US",
  };

  const cover = addCover(pptx, deck, palette);
  if (deck.subtitle || deck.coverImage?.credit) {
    cover.addNotes([deck.subtitle, deck.coverImage?.credit].filter(Boolean).join("\n"));
  }
  deck.slides.forEach((slide, index) => addSlide(pptx, slide, index + 1, palette));

  const output = await pptx.write({ outputType: "nodebuffer", compression: true });
  return Buffer.isBuffer(output) ? output : Buffer.from(output);
};

export default generatePpt;
