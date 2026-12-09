(() => {
  // code.ts
  var TOOL_ID = "a14e05fc-3359-442e-9517-a207dd14633d";
  var DISPLAY_NAME = "RTL - V2.0 — Create translated RTL/LTR preview";
  var PARAMS_KEY = TOOL_ID + ":params";
  var DEFAULTS = { language: "Arabic", direction: "Auto" };
  var LANGUAGE_PROFILES = {
    English: { code: "en", script: "Latin", rtl: false, fonts: ["Noto Sans"] },
    French: { code: "fr", script: "Latin", rtl: false, fonts: ["Noto Sans"] },
    German: { code: "de", script: "Latin", rtl: false, fonts: ["Noto Sans"] },
    Spanish: { code: "es", script: "Latin", rtl: false, fonts: ["Noto Sans"] },
    Arabic: { code: "ar", script: "Arabic", rtl: true, fonts: ["Noto Sans Arabic"] },
    Hebrew: { code: "he", script: "Hebrew", rtl: true, fonts: ["Noto Sans Hebrew"] },
    Persian: { code: "fa", script: "Arabic", rtl: true, fonts: ["Noto Sans Arabic"] },
    Urdu: { code: "ur", script: "Arabic", rtl: true, fonts: ["Noto Sans Arabic"] },
    Russian: { code: "ru", script: "Cyrillic", rtl: false, fonts: ["Noto Sans"] },
    Ukrainian: { code: "uk", script: "Cyrillic", rtl: false, fonts: ["Noto Sans"] },
    Bulgarian: { code: "bg", script: "Cyrillic", rtl: false, fonts: ["Noto Sans"] },
    Hindi: { code: "hi", script: "Devanagari", rtl: false, fonts: ["Noto Sans Devanagari"] },
    Bengali: { code: "bn", script: "Bengali", rtl: false, fonts: ["Noto Sans Bengali"] },
    Tamil: { code: "ta", script: "Tamil", rtl: false, fonts: ["Noto Sans Tamil"] },
    Telugu: { code: "te", script: "Telugu", rtl: false, fonts: ["Noto Sans Telugu"] },
    "Chinese Simplified": { code: "zh-CN", script: "Simplified Chinese", rtl: false, fonts: ["Noto Sans SC", "Noto Sans CJK SC"] },
    "Chinese Traditional": { code: "zh-TW", script: "Traditional Chinese", rtl: false, fonts: ["Noto Sans TC", "Noto Sans CJK TC"] },
    Japanese: { code: "ja", script: "Japanese", rtl: false, fonts: ["Noto Sans JP", "Noto Sans CJK JP"] },
    Korean: { code: "ko", script: "Korean", rtl: false, fonts: ["Noto Sans KR", "Noto Sans CJK KR"] },
    Thai: { code: "th", script: "Thai", rtl: false, fonts: ["Noto Sans Thai"] }
  };
  function createReport(mirrored = false) {
    return {
      mirrored,
      entries: {
        "Auto Layout": { changed: 0, failed: 0, notes: [] },
        Frames: { changed: 0, failed: 0, notes: [] },
        "Nested layouts": { changed: 0, failed: 0, notes: [] },
        Groups: { changed: 0, failed: 0, notes: [] },
        Components: { changed: 0, failed: 0, notes: [] },
        Instances: { changed: 0, failed: 0, notes: [] },
        "Protected visuals": { changed: 0, failed: 0, notes: [] },
        "Directional icons": { changed: 0, failed: 0, notes: [] },
        "Text alignment": { changed: 0, failed: 0, notes: [] },
        Typography: { changed: 0, failed: 0, notes: [] }
      }
    };
  }
  function recordFailure(report, keys, node, cause) {
    const detail = `${node.name || node.type}: ${cause instanceof Error ? cause.message : String(cause)}`;
    for (const key of keys) {
      report.entries[key].failed += 1;
      if (report.entries[key].notes.length < 3) report.entries[key].notes.push(detail);
    }
  }
  function reportRows(report, translated, translationFailed, translationNotes) {
    const order = ["Auto Layout", "Frames", "Nested layouts", "Groups", "Components", "Instances", "Protected visuals", "Directional icons", "Text alignment", "Typography"];
    const rows = order.map((area) => {
      const entry = report.entries[area];
      const defaultNote = !report.mirrored && area !== "Instances" && area !== "Text alignment" ? "Already matched target direction" : "—";
      return { area, changed: entry.changed, failed: entry.failed, note: entry.notes.join(" · ") || defaultNote };
    });
    rows.push({ area: "Translation", changed: translated, failed: translationFailed, note: translationNotes.join(" · ") || "—" });
    return rows;
  }
  var activeReport = createReport();
  var cachedFonts = null;
  var fontMappingNotes = [];
  var includeHiddenLayers = false;
  var activeLoaders = [];
  var loaderTimer = null;
  var loaderDotPhase = 0;
  function solidPaint(r, g, b, opacity = 1) {
    return { type: "SOLID", color: { r, g, b }, opacity };
  }
  function hideLoadingOverlays() {
    if (loaderTimer != null) {
      clearInterval(loaderTimer);
      loaderTimer = null;
    }
    for (const loader of activeLoaders) {
      if (!loader.target.removed) loader.target.locked = loader.wasLocked;
      if (!loader.overlay.removed) loader.overlay.remove();
    }
    activeLoaders = [];
  }
  function showLoadingOverlays(targets) {
    hideLoadingOverlays();
    loaderDotPhase = 0;
    for (const target of targets) {
      const box = target.absoluteBoundingBox;
      if (box == null || box.width <= 0 || box.height <= 0) continue;
      const overlay = figma.createFrame();
      overlay.name = "Translation in progress";
      overlay.resize(box.width, box.height);
      overlay.x = box.x;
      overlay.y = box.y;
      overlay.fills = [solidPaint(0.07, 0.08, 0.1, 0.28)];
      overlay.clipsContent = true;
      const panelWidth = Math.min(80, Math.max(48, box.width - 16));
      const panelHeight = Math.min(40, Math.max(32, box.height - 16));
      const panel = figma.createFrame();
      overlay.appendChild(panel);
      panel.name = "Three-dot loader";
      panel.resize(panelWidth, panelHeight);
      panel.x = Math.max(0, (box.width - panelWidth) / 2);
      panel.y = Math.max(0, (box.height - panelHeight) / 2);
      panel.cornerRadius = panelHeight / 2;
      panel.fills = [solidPaint(1, 1, 1)];
      const dotSize = 8;
      const dotGap = 8;
      const dotsWidth = dotSize * 3 + dotGap * 2;
      const dotsX = (panelWidth - dotsWidth) / 2;
      const dotsY = (panelHeight - dotSize) / 2;
      const dots = [figma.createEllipse(), figma.createEllipse(), figma.createEllipse()];
      dots.forEach((dot, index) => {
        panel.appendChild(dot);
        dot.name = `Progress dot ${index + 1}`;
        dot.resize(dotSize, dotSize);
        dot.x = dotsX + index * (dotSize + dotGap);
        dot.y = dotsY;
        dot.fills = [solidPaint(0.2, 0.2, 0.24)];
        dot.opacity = index === 0 ? 1 : index === 1 ? 0.45 : 0.2;
      });
      const wasLocked = target.locked;
      target.locked = true;
      overlay.locked = true;
      activeLoaders.push({ overlay, dots, target, wasLocked });
    }
    if (activeLoaders.length > 0) {
      loaderTimer = setInterval(() => {
        for (const loader of activeLoaders) {
          loader.dots.forEach((dot, index) => {
            if (!dot.removed) {
              const distance = (index - loaderDotPhase + 3) % 3;
              dot.opacity = distance === 0 ? 1 : distance === 1 ? 0.45 : 0.2;
            }
          });
        }
        loaderDotPhase = (loaderDotPhase + 1) % 3;
      }, 280);
    }
  }
  function topLevelSelection() {
    const selection = [...figma.currentPage.selection];
    const selectedIds = new Set(selection.map((node) => node.id));
    return selection.filter((node) => {
      let parent = node.parent;
      while (parent != null && parent.type !== "PAGE" && parent.type !== "DOCUMENT") {
        if (selectedIds.has(parent.id)) return false;
        parent = parent.parent;
      }
      return true;
    });
  }
  function normalizeParams(input) {
    const value = input == null ? void 0 : input.language;
    const language = value != null && Object.prototype.hasOwnProperty.call(LANGUAGE_PROFILES, value) ? value : "Arabic";
    const direction = (input == null ? void 0 : input.direction) === "RTL" || (input == null ? void 0 : input.direction) === "LTR" ? input.direction : "Auto";
    return { language, direction };
  }
  function readParams() {
    try {
      return normalizeParams(JSON.parse(figma.root.getPluginData(PARAMS_KEY)));
    } catch (e) {
      return DEFAULTS;
    }
  }
  function writeParams(params) {
    figma.root.setPluginData(PARAMS_KEY, JSON.stringify(params));
  }
  function escapeAttribute(value) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }
  function collectTextNodes(nodes = figma.currentPage.selection) {
    const found = /* @__PURE__ */ new Map();
    const visit = (node) => {
      if (!includeHiddenLayers && !node.visible) return;
      if (node.type === "TEXT") found.set(node.id, node);
      if ("children" in node) {
        for (const child of node.children) visit(child);
      }
    };
    for (const node of nodes) {
      if (includeHiddenLayers || isVisibleInTree(node)) visit(node);
    }
    return [...found.values()].filter((node) => node.characters.trim().length > 0);
  }
  function isVisibleInTree(node) {
    let current = node;
    while (current != null && current.type !== "PAGE" && current.type !== "DOCUMENT") {
      if ("visible" in current && !current.visible) return false;
      current = current.parent;
    }
    return true;
  }
  function resolveDirection(language, direction) {
    if (direction !== "Auto") return direction;
    return LANGUAGE_PROFILES[language].rtl ? "RTL" : "LTR";
  }
  function detectDirection(nodes) {
    var _a;
    let rtl = 0;
    let ltr = 0;
    for (const node of collectTextNodes(nodes)) {
      for (const character of node.characters) {
        const code = (_a = character.codePointAt(0)) != null ? _a : 0;
        if (code >= 1424 && code <= 2303 || code >= 64285 && code <= 65023 || code >= 65136 && code <= 65279) rtl += 1;
        else if (code >= 65 && code <= 90 || code >= 97 && code <= 122 || code >= 192 && code <= 687 || code >= 1024 && code <= 1327 || code >= 2304 && code <= 3711 || code >= 12352 && code <= 12543 || code >= 13312 && code <= 40959 || code >= 44032 && code <= 55215) ltr += 1;
      }
    }
    return rtl > ltr ? "RTL" : "LTR";
  }
  function swapMinMax(value) {
    if (value === "MIN") return "MAX";
    if (value === "MAX") return "MIN";
    return value;
  }
  function setTextDirection(node, shouldMirror) {
    if (node.textAlignHorizontal === "CENTER" || node.textAlignHorizontal === "JUSTIFIED") return false;
    if (!shouldMirror) return false;
    const next = node.textAlignHorizontal === "LEFT" ? "RIGHT" : "LEFT";
    node.textAlignHorizontal = next;
    return true;
  }
  function containsText(node) {
    if (!("children" in node)) return false;
    return node.findOne((child) => child.type === "TEXT") != null;
  }
  function hasVisualFill(node) {
    if (!("fills" in node) || !Array.isArray(node.fills)) return false;
    return node.fills.some((fill) => fill.type === "IMAGE" || fill.type === "VIDEO");
  }
  function isProtectedVisual(node) {
    const name = node.name.toLowerCase().replace(/[_/\\.-]+/g, " ");
    const protectedMeaning = /\b(logo|wordmark|logomark|photo|photograph|avatar|flag|illustration|artwork|brandmark)\b/.test(name);
    const collectionMeaning = /\b(gallery|list|grid|section|container|row|column|collection)\b/.test(name);
    if (protectedMeaning && !collectionMeaning) return true;
    const directionalMeaning = /\b(arrow|chevron|caret|angle|back|forward|next|previous|prev|directional)\b/.test(name);
    if (directionalMeaning) return false;
    if (hasVisualFill(node)) return true;
    if (!("children" in node) || containsText(node) || collectionMeaning) return false;
    const vectorParts = node.findAll((child) => child.type === "VECTOR" || child.type === "BOOLEAN_OPERATION");
    if (node.width <= 64 && node.height <= 64 && vectorParts.length > 0) return true;
    const genericName = /^(group|frame|component|instance|icon|vector|path|shape)( \d+)?$/.test(name);
    if (genericName) return false;
    return vectorParts.length >= 3;
  }
  function isDirectionalIcon(node) {
    const supported = node.type === "VECTOR" || node.type === "BOOLEAN_OPERATION" || node.type === "LINE" || node.type === "POLYGON" || node.type === "STAR" || node.type === "ELLIPSE" || node.type === "GROUP" || node.type === "FRAME" || node.type === "COMPONENT";
    if (!supported) return false;
    if (containsText(node)) return false;
    const name = node.name.toLowerCase().replace(/[_/\\.-]+/g, " ");
    const navigationMeaning = /\b(back|forward|next|previous|prev|directional)\b/.test(name);
    const directionalShape = /\b(arrow|chevron|caret|angle)\b/.test(name);
    const horizontalMeaning = /\b(left|right|start|end|back|forward|next|previous|prev)\b/.test(name);
    if (!(navigationMeaning || directionalShape && horizontalMeaning)) return false;
    if (node.type === "GROUP" || node.type === "FRAME" || node.type === "COMPONENT") {
      return /\b(icon|glyph|arrow|chevron|caret|angle)\b/.test(name);
    }
    return true;
  }
  function mirrorDirectionalIcon(node) {
    const transform = node.relativeTransform;
    const width = node.width;
    node.relativeTransform = [
      [-transform[0][0], transform[0][1], transform[0][0] * width + transform[0][2]],
      [-transform[1][0], transform[1][1], transform[1][0] * width + transform[1][2]]
    ];
  }
  function reverseChildren(container, children) {
    const automatic = children.filter((child) => (includeHiddenLayers || child.visible) && (!("layoutPositioning" in child) || child.layoutPositioning !== "ABSOLUTE")).reverse();
    let index = 0;
    const reordered = children.map((child) => {
      if (!includeHiddenLayers && !child.visible) return child;
      if ("layoutPositioning" in child && child.layoutPositioning === "ABSOLUTE") return child;
      const replacement = automatic[index];
      index += 1;
      return replacement != null ? replacement : child;
    });
    reordered.forEach((child, childIndex) => container.insertChild(childIndex, child));
  }
  function mirrorFreeformChildren(container, children) {
    const width = container.width;
    let leftAnchor = null;
    let rightAnchor = null;
    if (container.type === "GROUP") {
      leftAnchor = figma.createRectangle();
      rightAnchor = figma.createRectangle();
      leftAnchor.resize(0.01, 0.01);
      rightAnchor.resize(0.01, 0.01);
      leftAnchor.opacity = 0;
      rightAnchor.opacity = 0;
      container.appendChild(leftAnchor);
      container.appendChild(rightAnchor);
      leftAnchor.x = 0;
      leftAnchor.y = 0;
      rightAnchor.x = Math.max(0, width - 0.01);
      rightAnchor.y = Math.max(0, container.height - 0.01);
    }
    const positions = children.map((child) => ({ child, x: width - child.x - child.width }));
    for (const position of positions) position.child.x = position.x;
    leftAnchor == null ? void 0 : leftAnchor.remove();
    rightAnchor == null ? void 0 : rightAnchor.remove();
  }
  function layoutReportKeys(node, depth) {
    const keys = [];
    if ("layoutMode" in node && node.layoutMode !== "NONE") keys.push("Auto Layout");
    if (node.type === "FRAME") keys.push("Frames");
    if (node.type === "GROUP") keys.push("Groups");
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") keys.push("Components");
    if (depth > 0 && "children" in node) keys.push("Nested layouts");
    return keys;
  }
  function adaptLayout(node, direction, shouldMirror, report, depth = 0) {
    if (!includeHiddenLayers && !node.visible) return;
    if (isProtectedVisual(node)) {
      report.entries["Protected visuals"].changed += 1;
      if (report.entries["Protected visuals"].notes.length === 0) report.entries["Protected visuals"].notes.push("Position may change; visual orientation preserved");
      return;
    }
    if (node.type === "TEXT") {
      try {
        if (setTextDirection(node, shouldMirror)) report.entries["Text alignment"].changed += 1;
      } catch (cause) {
        recordFailure(report, ["Text alignment"], node, cause);
      }
      return;
    }
    if (shouldMirror && isDirectionalIcon(node)) {
      try {
        mirrorDirectionalIcon(node);
        report.entries["Directional icons"].changed += 1;
      } catch (cause) {
        recordFailure(report, ["Directional icons"], node, cause);
      }
      return;
    }
    if (!("children" in node)) return;
    const allChildren = [...node.children];
    const children = allChildren.filter((child) => includeHiddenLayers || child.visible);
    const keys = layoutReportKeys(node, depth);
    if (shouldMirror && children.length > 0) {
      try {
        if ("layoutMode" in node) {
          const left = node.paddingLeft;
          node.paddingLeft = node.paddingRight;
          node.paddingRight = left;
          if (node.layoutMode === "HORIZONTAL") {
            reverseChildren(node, allChildren);
            if (node.primaryAxisAlignItems === "MIN" || node.primaryAxisAlignItems === "MAX" || node.primaryAxisAlignItems === "CENTER") {
              node.primaryAxisAlignItems = swapMinMax(node.primaryAxisAlignItems);
            }
            const absoluteChildren = children.filter((child) => "layoutPositioning" in child && child.layoutPositioning === "ABSOLUTE");
            mirrorFreeformChildren(node, absoluteChildren);
          } else if (node.layoutMode === "VERTICAL") {
            if (node.counterAxisAlignItems !== "BASELINE") node.counterAxisAlignItems = swapMinMax(node.counterAxisAlignItems);
            const absoluteChildren = children.filter((child) => "layoutPositioning" in child && child.layoutPositioning === "ABSOLUTE");
            mirrorFreeformChildren(node, absoluteChildren);
          } else if (node.layoutMode === "GRID") {
            if (!includeHiddenLayers && allChildren.some((child) => !child.visible)) {
              throw new Error("Grid column reversal skipped to preserve excluded hidden layers. Enable Include hidden layers to convert the entire grid.");
            }
            for (let insertionIndex = node.gridColumnCount; insertionIndex > 1; insertionIndex -= 1) {
              node.reorderColumns({ fromIndices: [0], insertionIndex });
            }
          } else {
            mirrorFreeformChildren(node, children);
          }
        } else {
          mirrorFreeformChildren(node, children);
        }
        for (const key of keys) report.entries[key].changed += 1;
      } catch (cause) {
        recordFailure(report, keys.length > 0 ? keys : ["Nested layouts"], node, cause);
      }
    }
    for (const child of children) adaptLayout(child, direction, shouldMirror, report, depth + 1);
  }
  function detachInstancesDeep(node, report) {
    if (!includeHiddenLayers && !node.visible) return node;
    let editable = node;
    if (editable.type === "INSTANCE") {
      try {
        editable = editable.detachInstance();
        report.entries.Instances.changed += 1;
      } catch (cause) {
        recordFailure(report, ["Instances"], editable, cause);
        return editable;
      }
    }
    if ("children" in editable) {
      for (const child of [...editable.children]) detachInstancesDeep(child, report);
    }
    return editable;
  }
  async function createPreviewCopies(direction, language) {
    const selection = topLevelSelection().filter((node) => includeHiddenLayers || isVisibleInTree(node));
    const sourceDirection = detectDirection(selection);
    const report = createReport(sourceDirection !== direction);
    const bounds = selection.map((node) => node.absoluteBoundingBox).filter((box) => box != null);
    const left = bounds.length > 0 ? Math.min(...bounds.map((box) => box.x)) : 0;
    const right = bounds.length > 0 ? Math.max(...bounds.map((box) => box.x + box.width)) : left;
    const offsetX = right - left + 80;
    const copies = selection.map((node) => {
      const box = node.absoluteBoundingBox;
      const cloned = node.clone();
      figma.currentPage.appendChild(cloned);
      const copy = detachInstancesDeep(cloned, report);
      copy.name = `${node.name} - ${direction} - ${language}`;
      if (box != null) {
        copy.x = box.x + offsetX;
        copy.y = box.y;
      } else {
        copy.x += offsetX;
      }
      adaptLayout(copy, direction, sourceDirection !== direction, report);
      copy.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
      return copy;
    });
    figma.currentPage.selection = copies;
    if (copies.length > 0) figma.viewport.scrollAndZoomIntoView(copies);
    return { copies, report };
  }
  function fontSupportsLanguage(family, language) {
    const name = family.toLowerCase();
    const script = LANGUAGE_PROFILES[language].script;
    if (script === "Latin") return true;
    if (script === "Cyrillic") return /cyrillic/.test(name) || ["roboto", "inter", "noto sans", "arial", "tahoma", "times new roman", "open sans"].includes(name);
    if (script === "Hebrew") return /hebrew|david|frank ruehl/.test(name) || name === "arial" || name === "tahoma";
    if (script === "Arabic") return /arabic|naskh|kufi|amiri|cairo|tajawal|almarai|scheherazade|geeza|damascus|al bayan|urdu|persian|nastaliq/.test(name) || name === "arial" || name === "tahoma";
    if (script === "Devanagari") return /devanagari|hindi|mangal|nirmala|aparajita|kokila|utsaah|sanskrit/.test(name);
    if (script === "Bengali") return /bengali|bangla|vrinda|shonar/.test(name);
    if (script === "Tamil") return /tamil|latha|vijaya/.test(name);
    if (script === "Telugu") return /telugu|gautami|vani/.test(name);
    if (script === "Simplified Chinese") return /simplified|hans|source han sans sc|noto sans (cjk )?sc|noto serif sc|pingfang sc|microsoft yahei|simhei|simsun|heiti sc/.test(name);
    if (script === "Traditional Chinese") return /traditional|hant|source han sans tc|noto sans (cjk )?tc|noto serif tc|pingfang tc|microsoft jhenghei/.test(name);
    if (script === "Japanese") return /japanese|noto sans (cjk )?jp|source han sans jp|hiragino|meiryo|yu gothic|ipa gothic/.test(name);
    if (script === "Korean") return /korean|noto sans (cjk )?kr|source han sans kr|malgun|nanum|apple sd gothic/.test(name);
    return /thai|leelawadee|sarabun|angsana|cordia|tahoma/.test(name);
  }
  function notoFamilies(language) {
    return LANGUAGE_PROFILES[language].fonts;
  }
  function mappedStyle(font) {
    const family = font.family.toLowerCase();
    const style = font.style.toLowerCase().replace(/[\s-]+/g, "");
    if (family === "roboto") {
      if (style === "regular") return "Regular";
      if (style === "medium") return "Medium";
      if (style === "bold") return "Bold";
    }
    if (family.startsWith("pp right grotesk")) {
      if (style === "widemedium" || family.includes("wide medium") && style === "medium") return "ExtraBold";
      if (style === "wideblack" || family.includes("wide black") && style === "black") return "Black";
    }
    return null;
  }
  async function automaticFont(original, language, nodeName) {
    const configuredStyle = mappedStyle(original);
    const requestedStyle = configuredStyle != null ? configuredStyle : "Regular";
    if (cachedFonts == null) cachedFonts = await figma.listAvailableFontsAsync();
    const normalize = (value) => value.toLowerCase().replace(/[\s-]+/g, "");
    const families = notoFamilies(language);
    const exact = cachedFonts.find((font) => families.includes(font.fontName.family) && normalize(font.fontName.style) === normalize(requestedStyle));
    if (exact != null) {
      if (configuredStyle == null) fontMappingNotes.push({ area: nodeName, changed: 1, failed: 0, note: `${original.family} ${original.style} has no configured mapping; used ${exact.fontName.family} Regular.` });
      return exact.fontName;
    }
    const regular = cachedFonts.find((font) => families.includes(font.fontName.family) && normalize(font.fontName.style) === "regular");
    if (regular == null) throw new Error(`${nodeName}: ${families.join(" / ")} Regular is unavailable. Text left unchanged; enable or install the required Noto font.`);
    fontMappingNotes.push({ area: nodeName, changed: 1, failed: 0, note: `${original.family} ${original.style} → ${regular.fontName.family} Regular: mapped ${requestedStyle} unavailable.` });
    return regular.fontName;
  }
  async function startTranslation(language, direction) {
    fontMappingNotes = [];
    const preview = await createPreviewCopies(direction, language);
    activeReport = preview.report;
    const nodes = collectTextNodes(preview.copies);
    const items = nodes.map((node) => ({ id: node.id, text: node.characters }));
    showLoadingOverlays(preview.copies);
    figma.ui.postMessage({ type: "translate-items", language, targetLanguageCode: LANGUAGE_PROFILES[language].code, direction, items });
  }
  async function replaceTextPreservingTypography(node, text, language) {
    const currentFonts = node.characters.length > 0 ? node.getRangeAllFontNames(0, node.characters.length) : [];
    await Promise.all(currentFonts.map((font) => figma.loadFontAsync(font)));
    const originalLength = node.characters.length;
    const segments = node.getStyledTextSegments(["fontName"]);
    const plans = [];
    for (const segment of segments) {
      const replacement = !fontSupportsLanguage(segment.fontName.family, language);
      const font = replacement ? await automaticFont(segment.fontName, language, node.name) : segment.fontName;
      await figma.loadFontAsync(font);
      plans.push({ segment, font, replacement });
    }
    if (text.includes("\n")) {
      node.characters = text;
      for (let i = 0; i < plans.length; i++) {
        const plan = plans[i];
        if (!plan.replacement) continue;
        const start = Math.round(plan.segment.start / originalLength * text.length);
        const end = i === plans.length - 1 ? text.length : Math.round(plan.segment.end / originalLength * text.length);
        if (start < end) node.setRangeFontName(start, Math.min(end, text.length), plan.font);
      }
      return plans.some((p) => p.replacement);
    }
    for (let index = plans.length - 1; index >= 0; index -= 1) {
      const plan = plans[index];
      if (plan == null) continue;
      const start = Math.round(plan.segment.start / originalLength * text.length);
      const end = index === plans.length - 1 ? text.length : Math.round(plan.segment.end / originalLength * text.length);
      const piece = text.slice(start, end);
      if (piece.length > 0) node.insertCharacters(plan.segment.start, piece, "AFTER");
      node.deleteCharacters(plan.segment.start + piece.length, plan.segment.end + piece.length);
      if (piece.length > 0 && plan.replacement) node.setRangeFontName(plan.segment.start, plan.segment.start + piece.length, plan.font);
    }
    return plans.some((plan) => plan.replacement);
  }
  async function applyTranslations(language, direction, results) {
    let updated = 0;
    let skipped = 0;
    const translationNotes = [];
    for (const result of results) {
      if (result.error != null || result.text.length === 0) {
        skipped += 1;
        if (result.error != null && translationNotes.length < 3) translationNotes.push(result.error);
        continue;
      }
      const node = await figma.getNodeByIdAsync(result.id);
      if (node == null || node.type !== "TEXT" || node.removed) {
        skipped += 1;
        continue;
      }
      try {
        const fallbackApplied = result.preserved ? false : await replaceTextPreservingTypography(node, result.text, language);
        if (fallbackApplied) activeReport.entries.Typography.changed += 1;
        await Promise.all(node.getRangeAllFontNames(0, node.characters.length).map((font) => figma.loadFontAsync(font)));
        setTextDirection(node, activeReport.mirrored);
        node.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
        updated += 1;
      } catch (cause) {
        skipped += 1;
        recordFailure(activeReport, ["Typography"], node, cause);
        if (translationNotes.length < 3) translationNotes.push(cause instanceof Error ? cause.message : String(cause));
      }
    }
    hideLoadingOverlays();
    if (updated === 0) {
      figma.notify("No text could be translated", { error: true });
    } else {
      const detail = skipped > 0 ? `; ${skipped} skipped` : "";
      figma.notify(`Created ${direction} preview with ${updated} translated text layer${updated === 1 ? "" : "s"}${detail}`);
    }
    figma.ui.postMessage({
      type: "complete",
      updated,
      skipped,
      fallbackApplied: activeReport.entries.Typography.changed > 0,
      fallbackFont: "automatic Noto mappings",
      direction,
      summary: [...reportRows(activeReport, updated, skipped, translationNotes).filter((row) => row.failed > 0), ...fontMappingNotes]
    });
  }
  var initialParams = readParams();
  var html = `<!doctype html>
<html>
<head>
  <script>
    try { window.localStorage.getItem('x') } catch (e) {
      const store = new Map()
      Object.defineProperty(window, 'localStorage', { value: {
        getItem: (k) => store.has(k) ? store.get(k) : null,
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear(),
        key: (i) => Array.from(store.keys())[i] ?? null,
        get length() { return store.size }
      }, configurable: true })
    }
  <\/script>
  <style>
    :root {
      color-scheme: dark;
      --panel: var(--figma-color-bg, #2c2c2c);
      --control: var(--figma-color-bg-secondary, #2c2c2c);
      --border: var(--figma-color-border, #484848);
      --text: var(--figma-color-text, #f5f5f5);
      --secondary: var(--figma-color-text-secondary, #b8b8b8);
      --accent: var(--figma-color-bg-brand, #0c8ce9);
      --danger: var(--figma-color-text-danger, #ff6b6b);
      font: 13px/1.4 Inter, "Helvetica Neue", Arial, sans-serif;
      color: var(--text);
      background: var(--panel);
    }
    * { box-sizing: border-box; }
    html, body { width: 100%; min-width: 320px; margin: 0; padding: 0; background: var(--panel); color: var(--text); }
    body { overflow-x: hidden; }
    button, input, select { font: inherit; }
    #plugin-root { display: flex; flex-direction: column; width: 100%; min-height: 260px; }
    .plugin-content { padding: 16px 16px 12px; }
    .plugin-header { display: flex; align-items: center; gap: 10px; margin: 0 0 12px; }
    .plugin-icon { display: block; width: 32px; height: 32px; flex: 0 0 32px; object-fit: contain; border-radius: 6px; }
    .section-title { margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; letter-spacing: .01em; }
    .field-list { display: grid; gap: 8px; }
    .field-row { display: grid; grid-template-columns: minmax(108px, 1fr) minmax(0, 1.9fr); align-items: center; gap: 12px; min-width: 0; }
    .field-row label { color: var(--secondary); font-size: 12px; }
    .select-wrap { position: relative; min-width: 0; }
    .select-wrap::after { position: absolute; top: 15px; right: 14px; width: 7px; height: 7px; border-right: 2px solid var(--text); border-bottom: 2px solid var(--text); content: ""; pointer-events: none; transform: rotate(45deg); }
    select {
      display: block; width: 100%; height: 40px; padding: 0 36px 0 12px;
      appearance: none; color: var(--text); background: var(--control);
      border: 1px solid var(--border); border-radius: 7px; outline: none;
    }
    select:hover { border-color: color-mix(in srgb, var(--border), var(--text) 25%); }
    select:focus-visible, input:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    #message, #preview-note, #automatic-font-note, #font-status { color: var(--secondary); font-size: 11px; line-height: 16px; }
    #message { min-height: 16px; margin: 0 0 8px; }
    .checkbox-row { display: flex; align-items: center; gap: 8px; margin-top: 12px; color: var(--secondary); font-size: 11px; line-height: 18px; cursor: pointer; }
    .checkbox-row input { width: 16px; height: 16px; flex: 0 0 16px; margin: 0; accent-color: var(--accent); }
    #preview-note { margin: 0 0 4px; }
    #automatic-font-note { margin: 0 0 16px; }
    #error { display: none; margin-top: 8px; color: var(--danger); font-size: 11px; line-height: 16px; }
    #font-status { display: none; margin-top: 8px; }
    #summary { display: none; margin-top: 12px; }
    #summary-title { margin-bottom: 6px; font-size: 11px; line-height: 16px; font-weight: 600; }
    .summary-scroll { max-height: 180px; overflow: auto; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10px; line-height: 14px; }
    th, td { padding: 6px; border: 1px solid var(--border); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
    th { color: var(--secondary); font-weight: 600; }
    th:nth-child(1), td:nth-child(1) { width: 24%; }
    th:nth-child(2), td:nth-child(2) { width: 13%; text-align: center; }
    .plugin-footer { position: sticky; bottom: 0; display: flex; flex-direction: column; padding: 12px; border-top: 1px solid var(--border); background: var(--panel); }
    #translate { display: inline-flex; align-self: flex-end; align-items: center; justify-content: center; gap: 8px; min-height: 40px; max-width: 100%; padding: 0 14px; border: 0; border-radius: 7px; color: #fff; background: var(--accent); font-weight: 500; cursor: pointer; }
    #translate:hover:not(:disabled) { filter: brightness(1.08); }
    #translate:disabled { color: var(--secondary); background: var(--figma-color-bg-disabled, #444); cursor: default; }
    #translate[data-busy="true"]::before { width: 13px; height: 13px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; content: ""; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 360px) {
      .plugin-content { padding-right: 12px; padding-left: 12px; }
      .field-row { grid-template-columns: minmax(90px, .8fr) minmax(0, 1.2fr); gap: 8px; }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; } }
  </style>
</head>
<body>
  <div id="plugin-root">
    <main class="plugin-content">
      <header class="plugin-header">
        <img class="plugin-icon" src="data:image/png;base64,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" alt="" aria-hidden="true">
        <h1 class="section-title">RTL &amp; Localization</h1>
      </header>
      <div id="preview-note">Localize Figma designs across languages, switch layout direction, and handle RTL adaptations</div>
      <div id="automatic-font-note">Unsupported fonts are replaced automatically using language-specific Noto families and configured weights.</div>
      <div class="field-list">
        <div class="field-row">
          <label for="language">Translate to</label>
          <div class="select-wrap">
            <select id="language" value="Arabic" aria-label="Translate to">
              <optgroup label="LTR · Latin">
                <option value="English">English</option><option value="French">French</option>
                <option value="German">German</option><option value="Spanish">Spanish</option>
              </optgroup>
              <optgroup label="RTL">
                <option value="Arabic" selected>Arabic</option><option value="Hebrew">Hebrew</option>
                <option value="Persian">Persian</option><option value="Urdu">Urdu</option>
              </optgroup>
              <optgroup label="LTR · Cyrillic">
                <option value="Russian">Russian</option><option value="Ukrainian">Ukrainian</option><option value="Bulgarian">Bulgarian</option>
              </optgroup>
              <optgroup label="LTR · Indic">
                <option value="Hindi">Hindi</option><option value="Bengali">Bengali</option>
                <option value="Tamil">Tamil</option><option value="Telugu">Telugu</option>
              </optgroup>
              <optgroup label="LTR · CJK">
                <option value="Chinese Simplified">Chinese Simplified</option><option value="Chinese Traditional">Chinese Traditional</option>
                <option value="Japanese">Japanese</option><option value="Korean">Korean</option>
              </optgroup>
              <optgroup label="LTR · Other"><option value="Thai">Thai</option></optgroup>
            </select>
          </div>
        </div>
        <div class="field-row">
          <label for="direction">Layout direction</label>
          <div class="select-wrap">
            <select id="direction" value="Auto" aria-label="Layout direction">
              <option value="Auto" selected>Auto from language</option>
              <option value="RTL">Right to left</option>
              <option value="LTR">Left to right</option>
            </select>
          </div>
        </div>
      </div>
      <label class="checkbox-row" for="include-hidden">
        <input id="include-hidden" type="checkbox"><span>Include hidden layers</span>
      </label>
      <div id="error" role="alert"></div>
      <div id="font-status" aria-live="polite"></div>
      <section id="summary" aria-live="polite">
        <div id="summary-title">Conversion issues &amp; exceptions</div>
        <div class="summary-scroll">
          <table>
            <thead><tr><th>Area / text</th><th>Issues</th><th>What didn’t work</th></tr></thead>
            <tbody id="summary-body"></tbody>
          </table>
        </div>
      </section>
    </main>
    <footer class="plugin-footer">
      <div id="message" aria-live="polite">Select text layers or a container with text.</div>
      <button id="translate" type="button" disabled>Create translated preview</button>
    </footer>
  </div>
  <script>
    const button = document.getElementById('translate')
    const language = document.getElementById('language')
    const direction = document.getElementById('direction')
    const includeHidden = document.getElementById('include-hidden')
    const message = document.getElementById('message')
    const error = document.getElementById('error')
    const fontStatus = document.getElementById('font-status')
    const summary = document.getElementById('summary')
    const summaryBody = document.getElementById('summary-body')
    language.value = language.getAttribute('value') || language.value
    direction.value = direction.getAttribute('value') || direction.value
    const ISO_CURRENCY_CODES = new Set('AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BOV BRL BSD BTN BWP BYN BZD CAD CDF CHE CHF CHW CLF CLP CNY COP COU CRC CUC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MXV MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD USN UYI UYU UYW UZS VED VES VND VUV WST XAF XAG XAU XBA XBB XBC XBD XCD XCG XDR XOF XPD XPF XPT XSU XTS XUA XXX YER ZAR ZMW ZWL'.split(' '))

    function isStandaloneCurrencyCode(text) {
      const value = String(text).trim()
      return /^[A-Z]{3}$/.test(value) && ISO_CURRENCY_CODES.has(value)
    }

    function post(payload) {
      parent.postMessage({ pluginMessage: payload }, '*')
    }

    function setBusy(busy) {
      includeHidden.disabled = busy
      button.dataset.busy = String(busy)
      if (busy) button.setAttribute('disabled', '')
      else button.removeAttribute('disabled')
      button.textContent = busy ? 'Creating preview…' : 'Create translated preview'
    }

    function chunks(text, maxLength) {
      const output = []
      let remaining = text
      while (remaining.length > maxLength) {
        let cut = remaining.lastIndexOf(' ', maxLength)
        if (cut < maxLength * 0.6) cut = maxLength
        output.push(remaining.slice(0, cut))
        remaining = remaining.slice(cut)
      }
      if (remaining) output.push(remaining)
      return output
    }

    async function translateText(text, target) {
      // Normalize all line break variants then split
      const normalized = text.replace(/\\r\\n|\\r|\\u2028|\\u2029/g, '\\n')
      const lines = normalized.split('\\n')
      const translatedLines = []

      for (const line of lines) {
        // Skip empty lines but preserve them in output
        if (line.trim() === '') {
          translatedLines.push('')
          continue
        }

        const translated = []
        for (const part of chunks(line, 4000)) {
          const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
            encodeURIComponent(target) + '&dt=t&q=' + encodeURIComponent(part)
          const response = await fetch(url)
          if (!response.ok) throw new Error('Translation service returned ' + response.status)
          const data = await response.json()
          const value = Array.isArray(data[0]) ? data[0].map((segment) => segment[0] || '').join('') : ''
          if (!value) throw new Error('No translation returned')
          translated.push(value)
        }
        translatedLines.push(translated.join(''))
      }

      return translatedLines.join('\\n')
    }

    button.addEventListener('click', () => {
      error.style.display = 'none'
      fontStatus.style.display = 'none'
      summary.style.display = 'none'
      summaryBody.replaceChildren()
      setBusy(true)
      post({ type: 'translate', language: String(language.value), direction: String(direction.value), includeHidden: includeHidden.checked })
    })

    includeHidden.addEventListener('change', () => post({ type: 'include-hidden', includeHidden: includeHidden.checked }))

    window.onmessage = async (event) => {
      const msg = event.data && event.data.pluginMessage
      if (!msg) return
      if (msg.type === 'selection-state') {
        const count = Number(msg.count) || 0
        message.textContent = count > 0 ? count + ' text layer' + (count === 1 ? '' : 's') + ' selected' : 'Select text layers or a container with text.'
        if (count > 0) button.removeAttribute('disabled')
        else button.setAttribute('disabled', '')
        return
      }
      if (msg.type === 'translate-items') {
        const target = msg.targetLanguageCode
        const results = []
        for (const item of msg.items) {
          if (isStandaloneCurrencyCode(item.text)) {
            results.push({ id: item.id, text: item.text, preserved: true })
            continue
          }
          try {
            results.push({ id: item.id, text: await translateText(item.text, target) })
          } catch (cause) {
            results.push({ id: item.id, text: '', error: cause instanceof Error ? cause.message : String(cause) })
          }
        }
        post({ type: 'translation-results', language: msg.language, direction: msg.direction, results })
        return
      }
      if (msg.type === 'complete') {
        setBusy(false)
        if (Array.isArray(msg.summary) && msg.summary.length > 0) {
          for (const row of msg.summary) {
            const tr = document.createElement('tr')
            for (const value of [row.area, row.failed || row.changed, row.note]) {
              const td = document.createElement('td')
              td.textContent = String(value)
              tr.appendChild(td)
            }
            summaryBody.appendChild(tr)
          }
          summary.style.display = 'block'
        }
        if (msg.updated === 0) {
          error.textContent = 'Translation failed. Check your connection and try again.'
          error.style.display = 'block'
        } else if (!Array.isArray(msg.summary) || msg.summary.length === 0) {
          fontStatus.textContent = 'No conversion issues reported.'
          fontStatus.style.display = 'block'
        }
      }
    }

    const root = document.getElementById('plugin-root')
    if (root && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => post({ type: 'resize', height: Math.ceil(root.getBoundingClientRect().height) })).observe(root)
    }
  <\/script>
</body>
</html>
`;
  html = html.replace(/(id="language"[^>]*\bvalue=")[^"]*(")/, "$1" + escapeAttribute(initialParams.language) + "$2");
  html = html.replace(/(id="direction"[^>]*\bvalue=")[^"]*(")/, "$1" + escapeAttribute(initialParams.direction) + "$2");
  figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
  figma.showUI(html, { width: 420, height: 520, title: "RTL & Localization" });
  function sendSelectionState() {
    const count = collectTextNodes().length;
    figma.ui.postMessage({ type: "selection-state", count });
  }
  sendSelectionState();
  figma.on("selectionchange", sendSelectionState);
  figma.ui.onmessage = async (message) => {
    if (message.type === "include-hidden") {
      includeHiddenLayers = message.includeHidden === true;
      sendSelectionState();
      return;
    }
    if (message.type === "resize") {
      figma.ui.resize(420, Math.max(260, Math.min(760, Math.round(message.height))));
      return;
    }
    if (message.type === "translate") {
      includeHiddenLayers = message.includeHidden === true;
      const params = normalizeParams({ language: message.language, direction: message.direction });
      const direction = resolveDirection(params.language, params.direction);
      writeParams(params);
      const sourceNodes = collectTextNodes();
      if (sourceNodes.length === 0) {
        figma.notify("Select text layers or a container with text", { error: true });
        figma.ui.postMessage({ type: "complete", updated: 0, skipped: 0, fallbackApplied: false, fallbackFont: null, direction, summary: [] });
        return;
      }
      await startTranslation(params.language, direction);
      return;
    }
    if (message.type === "translation-results") {
      await applyTranslations(message.language, message.direction, message.results);
    }
  };
})();
