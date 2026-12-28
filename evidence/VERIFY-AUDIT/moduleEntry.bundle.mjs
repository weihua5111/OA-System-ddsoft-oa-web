// ddsoft-oa-web/src/views/_business/ai-native-shell/contract.ts
var DANGEROUS_PATTERN = /(<script|javascript:|onerror\s*=|onload\s*=|data:text\/html|vbscript:|<iframe|https?:\/\/)/i;

// ddsoft-oa-web/src/views/_business/ai-native-shell/moduleEntry.ts
function resolveModuleIntent(input, intents) {
  const text = input.trim().replace(/\s+/g, " ").toLowerCase();
  if (!text) return null;
  let best = null;
  for (const intent of intents) {
    const candidates = [intent.label, intent.utterance, ...intent.keywords];
    for (const candidate of candidates) {
      const value = candidate.toLowerCase();
      if (value) {
        let score = 0;
        if (value === text) score = 3;
        else if (text.includes(value)) score = 2;
        else if (value.includes(text)) score = 1;
        if (score > 0 && (!best || score > best.score || score === best.score && value.length > best.length)) {
          best = { intent, score, length: value.length };
        }
      }
    }
  }
  return best ? best.intent : null;
}
function safeCell(value) {
  let text;
  if (value === null || value === void 0) text = "";
  else if (typeof value === "object") {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  } else {
    text = String(value);
  }
  text = text.replace(/<[^>]*>/g, " ").replace(/https?:\/\/\S+/gi, "[\u94FE\u63A5]");
  if (DANGEROUS_PATTERN.test(text)) {
    text = text.replace(/javascript:/gi, "").replace(/\bon[a-z]+\s*=/gi, "");
  }
  if (DANGEROUS_PATTERN.test(text)) text = "[\u5DF2\u8FC7\u6EE4]";
  return text.length > 200 ? `${text.slice(0, 200)}\u2026` : text;
}
function deriveKeys(rows) {
  for (const row of rows) {
    if (row && typeof row === "object" && !Array.isArray(row)) {
      return Object.keys(row).slice(0, 8);
    }
  }
  return [];
}
function pickResultItems(mapResult) {
  if (Array.isArray(mapResult.items)) return mapResult.items;
  if (Array.isArray(mapResult.todos)) return mapResult.todos;
  if (mapResult.item && typeof mapResult.item === "object") return [mapResult.item];
  if (mapResult.instance && typeof mapResult.instance === "object" && !Array.isArray(mapResult.instance)) {
    return [mapResult.instance];
  }
  if (mapResult.data && typeof mapResult.data === "object") {
    return Array.isArray(mapResult.data) ? mapResult.data : [mapResult.data];
  }
  if (typeof mapResult.digestText === "string" && mapResult.digestText.trim()) {
    return [
      {
        digestText: mapResult.digestText,
        generatedAt: mapResult.generatedAt,
        modelUsed: mapResult.modelUsed
      }
    ];
  }
  if (Array.isArray(mapResult.sessions)) return mapResult.sessions;
  return [];
}
function extractRows(result, hint, columns) {
  if (!result || typeof result !== "object") return { columns: [], rows: [], count: 0 };
  const mapResult = result;
  if (hint === "queryResult" && mapResult.item && typeof mapResult.item === "object") {
    const item = mapResult.item;
    const rawCols = Array.isArray(item.resultColumns) ? item.resultColumns : [];
    const colNames = rawCols.map((c) => safeCell(c?.name ?? ""));
    const rawRows = Array.isArray(item.rows) ? item.rows : [];
    const rows2 = rawRows.map((r) => {
      const arr = Array.isArray(r) ? r : [];
      const row = {};
      colNames.forEach((name, idx) => {
        row[name || `\u5217${idx + 1}`] = safeCell(arr[idx]);
      });
      return row;
    });
    return {
      columns: colNames.length ? colNames : deriveKeys(rows2),
      rows: rows2,
      count: typeof item.resultCount === "number" ? item.resultCount : rows2.length
    };
  }
  const items = pickResultItems(mapResult);
  const flattened = items.map((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const record = item;
      if (record.objective && typeof record.objective === "object" && !Array.isArray(record.objective)) {
        return { ...record.objective };
      }
    }
    return item;
  });
  const fallbackCols = deriveKeys(flattened);
  const chosenCols = columns && columns.length ? columns : fallbackCols;
  const rows = flattened.map((item) => {
    const record = item && typeof item === "object" && !Array.isArray(item) ? item : { value: item };
    const row = {};
    for (const col of chosenCols) row[col] = safeCell(record[col]);
    return row;
  });
  const count = typeof mapResult.count === "number" ? mapResult.count : rows.length;
  return { columns: chosenCols, rows, count };
}
function coerceInputValue(input, text) {
  if (!text) {
    if (!input.required) return { error: "", applied: false };
    if (input.allowEmpty) return { error: "", applied: true, value: "" };
    return { error: `\u8BF7\u586B\u5199\u300C${input.label}\u300D`, applied: false };
  }
  if (input.boolean) {
    const normalized = text.toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "\u662F") {
      return { error: "", applied: true, value: true };
    }
    if (normalized === "false" || normalized === "0" || normalized === "\u5426") {
      return { error: "", applied: true, value: false };
    }
    return { error: `\u300C${input.label}\u300D\u5FC5\u987B\u4E3A true \u6216 false`, applied: false };
  }
  if (input.options && input.options.length) {
    if (!input.options.some((opt) => opt.value === text)) {
      return { error: `\u300C${input.label}\u300D\u53D6\u503C\u4E0D\u5728\u5141\u8BB8\u8303\u56F4`, applied: false };
    }
    return { error: "", applied: true, value: text };
  }
  if (input.json) {
    try {
      return { error: "", applied: true, value: JSON.parse(text) };
    } catch {
      return { error: `\u300C${input.label}\u300D\u4E0D\u662F\u5408\u6CD5 JSON`, applied: false };
    }
  }
  if (input.numeric) {
    if (!/^-?\d+$/.test(text)) return { error: `\u300C${input.label}\u300D\u5FC5\u987B\u4E3A\u6574\u6570`, applied: false };
    return { error: "", applied: true, value: Number(text) };
  }
  return { error: "", applied: true, value: text };
}
function coerceIntentArgs(intent, formValues = {}) {
  const args = { ...intent.args ?? {} };
  for (const input of intent.inputs ?? []) {
    const raw = formValues[input.name];
    const text = raw === void 0 || raw === null ? "" : String(raw).trim();
    const coerced = coerceInputValue(input, text);
    if (coerced.error) return { args, error: coerced.error };
    if (coerced.applied) args[input.name] = coerced.value;
  }
  return { args, error: "" };
}
function buildIntentSchema(config, intent) {
  const formChildren = (intent.inputs ?? []).map((input) => {
    if (input.boolean) {
      return {
        component: "select",
        name: input.name,
        label: input.label,
        options: [
          { label: "\u662F", value: "true" },
          { label: "\u5426", value: "false" }
        ]
      };
    }
    return input.options && input.options.length ? {
      component: "select",
      name: input.name,
      label: input.label,
      options: input.options.map((opt) => ({ label: opt.label, value: opt.value }))
    } : {
      component: "input",
      name: input.name,
      label: input.label,
      placeholder: input.placeholder || input.label
    };
  });
  formChildren.push({
    component: "button",
    label: `\u6267\u884C\uFF1A${intent.label}`,
    action: intent.action,
    payload: { riskLevel: intent.riskLevel, fallbackRoute: config.classicRoute }
  });
  return {
    uiSchemaId: config.uiSchemaId,
    component: "page",
    title: `${config.title} \xB7 ${intent.label}`,
    fallback: { classicRoute: config.classicRoute, component: config.classicComponent },
    children: [
      {
        component: "section",
        title: intent.label,
        children: [
          { component: "stat", label: "\u52A8\u4F5C", value: intent.action },
          { component: "text", text: intent.description }
        ]
      },
      { component: "form", title: "\u5165\u53C2", children: formChildren }
    ]
  };
}
var RESULT_TEXT_KEYS = ["digestText", "message", "query", "summary", "answer", "content", "keyword"];
var RESULT_SCALAR_SKIP_KEYS = /* @__PURE__ */ new Set([
  "success",
  "dataReady",
  "notice",
  "count",
  "sourceRefs",
  "items",
  "item",
  "data",
  "sessions",
  "totals",
  "digestText",
  "message",
  "query",
  "summary",
  "answer",
  "content",
  "keyword",
  "generatedAt",
  "modelUsed",
  "modelLive",
  "degraded",
  "model"
]);
function pushSafeText(target, value) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (!trimmed) return;
  const text = safeCell(trimmed);
  if (text && !target.includes(text)) target.push(text);
}
function readableResultTexts(result) {
  if (!result || typeof result !== "object" || Array.isArray(result)) return [];
  const map = result;
  const texts = [];
  for (const key of RESULT_TEXT_KEYS) pushSafeText(texts, map[key]);
  for (const [key, value] of Object.entries(map)) {
    const isScalar = typeof value === "string" || typeof value === "number" || typeof value === "boolean";
    if (!RESULT_SCALAR_SKIP_KEYS.has(key) && isScalar) {
      if (typeof value !== "string" || value.trim()) {
        pushSafeText(texts, `${key}\uFF1A${String(value)}`);
      }
    }
  }
  return texts;
}
function buildResultSchema(config, intent, result) {
  const info = extractRows(result, intent.resultHint, intent.resultColumns);
  const children = [
    {
      component: "section",
      title: intent.label,
      children: [
        { component: "stat", label: "\u8FD4\u56DE\u6761\u6570", value: info.count },
        { component: "text", text: intent.description }
      ]
    }
  ];
  if (info.columns.length && info.rows.length) {
    children.push({ component: "table", columns: info.columns, rows: info.rows });
  } else {
    const resultMap = result && typeof result === "object" && !Array.isArray(result) ? result : null;
    const fallbackTexts = [];
    if (resultMap && resultMap.dataReady === false && typeof resultMap.notice === "string" && resultMap.notice.trim()) {
      pushSafeText(fallbackTexts, resultMap.notice);
    }
    for (const text of readableResultTexts(result)) {
      if (!fallbackTexts.includes(text)) fallbackTexts.push(text);
    }
    if (fallbackTexts.length) {
      for (const text of fallbackTexts) children.push({ component: "text", text });
    } else {
      children.push({ component: "text", text: "\u672A\u67E5\u8BE2\u5230\u6570\u636E\uFF0C\u53EF\u524D\u5F80\u7ECF\u5178\u9875\u9762\u67E5\u770B\u66F4\u591A\u3002" });
    }
  }
  children.push({ component: "text", text: "\u4EE5\u4E0A\u4E3A AI \u53EA\u8BFB\u6458\u8981\uFF1B\u5B8C\u6574\u529E\u7406\u8BF7\u56DE\u5230\u7ECF\u5178\u9875\u9762\u3002" });
  return {
    uiSchemaId: config.uiSchemaId,
    component: "page",
    title: `${config.title} \xB7 ${intent.label}`,
    fallback: { classicRoute: config.classicRoute, component: config.classicComponent },
    children
  };
}
export {
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  resolveModuleIntent,
  safeCell
};
