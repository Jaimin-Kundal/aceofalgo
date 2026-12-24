/**
 * Build-time syntax highlighting with Shiki, using two themes cut from the
 * site palette. Output carries both colours as CSS variables; styles pick
 * one with light-dark().
 */
import { createHighlighter, type Highlighter, type ThemeRegistration } from "shiki";

const night: ThemeRegistration = {
  name: "aoa-night",
  type: "dark",
  colors: { "editor.background": "#2a1c3a", "editor.foreground": "#fff6e4" },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#a996c2", fontStyle: "italic" } },
    { scope: ["keyword", "storage", "keyword.control", "keyword.operator.logical"], settings: { foreground: "#ff9db1" } },
    { scope: ["string", "string.quoted"], settings: { foreground: "#7fe3b6" } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: "#ffc93d" } },
    { scope: ["entity.name.function", "support.function", "meta.function-call.generic"], settings: { foreground: "#fff6e4", fontStyle: "bold" } },
    { scope: ["entity.name.class", "support.class"], settings: { foreground: "#ffc93d" } },
    { scope: ["variable.parameter", "variable.language.special.self", "variable.language"], settings: { foreground: "#a9d6ff", fontStyle: "italic" } },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#cdbbe2" } },
  ],
};

const day: ThemeRegistration = {
  name: "aoa-day",
  type: "light",
  colors: { "editor.background": "#f1e8ff", "editor.foreground": "#1f1230" },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#67547f", fontStyle: "italic" } },
    { scope: ["keyword", "storage", "keyword.control", "keyword.operator.logical"], settings: { foreground: "#bb1540" } },
    { scope: ["string", "string.quoted"], settings: { foreground: "#08694a" } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: "#7a4b00" } },
    { scope: ["entity.name.function", "support.function", "meta.function-call.generic"], settings: { foreground: "#1f1230", fontStyle: "bold" } },
    { scope: ["entity.name.class", "support.class"], settings: { foreground: "#7a4b00" } },
    { scope: ["variable.parameter", "variable.language.special.self", "variable.language"], settings: { foreground: "#1c5a96", fontStyle: "italic" } },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#5b4872" } },
  ],
};

let highlighter: Promise<Highlighter> | null = null;

function get(): Promise<Highlighter> {
  highlighter ??= createHighlighter({ themes: [night, day], langs: ["python", "bash", "text"] });
  return highlighter;
}

export async function highlight(code: string, lang = "python"): Promise<string> {
  const h = await get();
  return h.codeToHtml(code.trimEnd(), {
    lang: ["python", "bash", "text"].includes(lang) ? lang : "text",
    themes: { light: "aoa-day", dark: "aoa-night" },
    defaultColor: false,
  });
}
