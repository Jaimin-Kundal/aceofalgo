/**
 * Build-time syntax highlighting with Shiki, using two themes cut from the
 * site palette. Output carries both colours as CSS variables; styles pick
 * one with light-dark().
 */
import { createHighlighter, type Highlighter, type ThemeRegistration } from "shiki";

const night: ThemeRegistration = {
  name: "aoa-night",
  type: "dark",
  colors: { "editor.background": "#240b11", "editor.foreground": "#fff3dc" },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#b8968a", fontStyle: "italic" } },
    { scope: ["keyword", "storage", "keyword.control", "keyword.operator.logical"], settings: { foreground: "#ff9c93" } },
    { scope: ["string", "string.quoted"], settings: { foreground: "#93d9b4" } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: "#f0c565" } },
    { scope: ["entity.name.function", "support.function", "meta.function-call.generic"], settings: { foreground: "#fff3dc", fontStyle: "bold" } },
    { scope: ["entity.name.class", "support.class"], settings: { foreground: "#f0c565" } },
    { scope: ["variable.parameter", "variable.language.special.self", "variable.language"], settings: { foreground: "#e6cbbd", fontStyle: "italic" } },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#d3b3a6" } },
  ],
};

const day: ThemeRegistration = {
  name: "aoa-day",
  type: "light",
  colors: { "editor.background": "#f4e7cf", "editor.foreground": "#2b0a10" },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#75524a", fontStyle: "italic" } },
    { scope: ["keyword", "storage", "keyword.control", "keyword.operator.logical"], settings: { foreground: "#a01028" } },
    { scope: ["string", "string.quoted"], settings: { foreground: "#0b6643" } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: "#7d4a00" } },
    { scope: ["entity.name.function", "support.function", "meta.function-call.generic"], settings: { foreground: "#2b0a10", fontStyle: "bold" } },
    { scope: ["entity.name.class", "support.class"], settings: { foreground: "#7d4a00" } },
    { scope: ["variable.parameter", "variable.language.special.self", "variable.language"], settings: { foreground: "#5a2f33", fontStyle: "italic" } },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: "#6d4740" } },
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
