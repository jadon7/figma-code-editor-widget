/// <reference path="../../declaration/types.d.ts" />
import { EditorView, ViewUpdate, keymap } from "@codemirror/view";
import { EditorState, StateEffect } from "@codemirror/state";
import { basicSetup } from "codemirror";
import { indentWithTab } from "@codemirror/commands";
import {
  defaultHighlightStyle,
  LanguageSupport,
  ensureSyntaxTree,
  syntaxHighlighting,
  HighlightStyle,
} from "@codemirror/language";
import { highlightTree, tags as t } from "@lezer/highlight";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { cpp } from "@codemirror/lang-cpp";
import { markdown } from "@codemirror/lang-markdown";
import { xml } from "@codemirror/lang-xml";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { css } from "@codemirror/lang-css";
import { python } from "@codemirror/lang-python";
import { php } from "@codemirror/lang-php";
import { json } from "@codemirror/lang-json";
import { java } from "@codemirror/lang-java";
import { monokai, monokaiDarkStyle } from "@uiw/codemirror-theme-monokai";

// Replaced by the widget to inject state
const INITIAL_DOC = "";
const INITIAL_LANGUAGE = "JavaScript";
const INITIAL_FONT_SIZE = 24;

// The mapping from languages to CodeMirror packages
const LANGUAGES = [
  {
    name: "JavaScript",
    package: () => javascript({ jsx: true, typescript: true }),
  },
  {
    name: "HTML",
    package: () => html(),
  },
  {
    name: "C++",
    package: () => cpp(),
  },
  {
    name: "Markdown",
    package: () => markdown(),
  },
  {
    name: "XML",
    package: () => xml(),
  },
  {
    name: "Rust",
    package: () => rust(),
  },
  {
    name: "SQL",
    package: () => sql(),
  },
  {
    name: "CSS",
    package: () => css(),
  },
  {
    name: "Python",
    package: () => python(),
  },
  {
    name: "PHP",
    package: () => php(),
  },
  {
    name: "JSON",
    package: () => json(),
  },
  {
    name: "Java",
    package: () => java(),
  },
];

// Initialize the language
const languageObject = LANGUAGES.filter(
  (x) => x.name === "$$$INITIAL_LANGUAGE$$$"
)[0]; // INITIAL_LANGUAGE replaced by the widget to inject state
const language = languageObject.package();
let currentLanguageName = languageObject.name;

// Create the language dropdown
const dropdown = document.createElement("select");
// Style the dropdown
dropdown.style.background = "#444444";
dropdown.style.color = "white";
dropdown.style.fontFamily = "monospace";
dropdown.style.padding = "2px";
dropdown.style.fontSize = "12px";
dropdown.style.width = "calc(100% - 80px)";
dropdown.style.border = "none";
dropdown.style.display = "inline-block";

// Populate the dropdown options with languages
for (const { name } of LANGUAGES) {
  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  dropdown.appendChild(option);
}
dropdown.value = languageObject.name;

// Create font size input
const fontSizeInput = document.createElement("input");
fontSizeInput.type = "number";
fontSizeInput.min = "8";
fontSizeInput.max = "200";
fontSizeInput.value = "$$$INITIAL_FONT_SIZE$$$";
fontSizeInput.style.background = "#444444";
fontSizeInput.style.color = "white";
fontSizeInput.style.fontFamily = "monospace";
fontSizeInput.style.padding = "2px";
fontSizeInput.style.fontSize = "12px";
fontSizeInput.style.width = "70px";
fontSizeInput.style.border = "none";
fontSizeInput.style.display = "inline-block";
fontSizeInput.style.marginLeft = "5px";
fontSizeInput.title = "Font size (px)";

// Create a container for the controls
const controlsContainer = document.createElement("div");
controlsContainer.style.display = "flex";
controlsContainer.style.gap = "5px";
controlsContainer.appendChild(dropdown);
controlsContainer.appendChild(fontSizeInput);
document.body.appendChild(controlsContainer);

// The default style for output tokens
const DEFAULT_STYLE: Style = {
  color: "",
  weight: "",
};

// Canvas for measuring text width
const measureCanvas = document.createElement("canvas");
const measureCtx = measureCanvas.getContext("2d")!;

// Global style cache
const STYLE_CACHE: { [style: string]: Style } = {};

// ============================================
// 🎨 主题颜色配置 - 在这里修改颜色！
// ============================================
const THEME_COLORS: { [key: string]: string } = {
  // 关键字 (if, else, return, function, etc.)
  "tok-keyword": "rgb(249, 38, 114)",      // 粉红色

  // 字符串
  "tok-string": "rgb(230, 219, 116)",      // 黄色

  // 数字
  "tok-number": "rgb(174, 129, 255)",      // 紫色

  // 注释
  "tok-comment": "rgb(136, 132, 111)",     // 灰色
  "tok-lineComment": "rgb(136, 132, 111)",
  "tok-blockComment": "rgb(136, 132, 111)",

  // 函数名
  "tok-function": "rgb(102, 217, 239)",    // 青色
  "tok-variableName": "rgb(102, 217, 239)",

  // 属性名
  "tok-propertyName": "rgb(102, 217, 239)",

  // 类名
  "tok-className": "rgb(166, 226, 46)",    // 绿色
  "tok-typeName": "rgb(102, 217, 239)",

  // 常量
  "tok-constant": "rgb(174, 129, 255)",
  "tok-bool": "rgb(174, 129, 255)",
  "tok-null": "rgb(174, 129, 255)",

  // 运算符
  "tok-operator": "rgb(249, 38, 114)",

  // 标点符号
  "tok-punctuation": "rgb(248, 248, 242)", // 浅灰色

  // 变量名
  "tok-name": "rgb(253, 151, 31)",         // 橙色
  "tok-definition": "rgb(253, 151, 31)",

  // HTML/XML 标签
  "tok-tagName": "rgb(249, 38, 114)",
  "tok-attributeName": "rgb(166, 226, 46)",
};

// Create custom highlight style using Monokai colors
const customHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, class: "tok-keyword" },
  { tag: t.string, class: "tok-string" },
  { tag: t.number, class: "tok-number" },
  { tag: t.comment, class: "tok-comment" },
  { tag: t.lineComment, class: "tok-lineComment" },
  { tag: t.blockComment, class: "tok-blockComment" },
  { tag: t.function(t.variableName), class: "tok-function" },
  { tag: t.variableName, class: "tok-variableName" },
  { tag: t.propertyName, class: "tok-propertyName" },
  { tag: t.className, class: "tok-className" },
  { tag: t.typeName, class: "tok-typeName" },
  { tag: t.constant(t.name), class: "tok-constant" },
  { tag: t.bool, class: "tok-bool" },
  { tag: t.null, class: "tok-null" },
  { tag: t.operator, class: "tok-operator" },
  { tag: t.punctuation, class: "tok-punctuation" },
  { tag: t.name, class: "tok-name" },
  { tag: t.definition(t.name), class: "tok-definition" },
  { tag: t.tagName, class: "tok-tagName" },
  { tag: t.attributeName, class: "tok-attributeName" },
]);

/**
 * Gets the style given a CodeMirror highlight class
 * @param className The CodeMirror class name
 * @returns A style object with theme colors
 */
function getStyle(className: string): Style {
  // Check if the style is cached
  if (STYLE_CACHE[className] != null) {
    return STYLE_CACHE[className];
  }

  // Debug: log the class name to see what we're getting
  console.log("Class name:", className);

  // Parse class names (can be multiple space-separated)
  const classes = className.split(" ");
  let color = "rgb(248, 248, 242)"; // 默认前景色
  let weight = "400";

  // Find matching color from theme
  for (const cls of classes) {
    if (THEME_COLORS[cls]) {
      color = THEME_COLORS[cls];
      console.log("Matched:", cls, "→", color);
      break;
    }
  }

  // Check for bold
  if (classes.includes("tok-strong")) {
    weight = "700";
  }

  STYLE_CACHE[className] = { color, weight };
  return STYLE_CACHE[className];
}

/**
 * Checks if a character is a full-width character (CJK, etc.)
 * @param char The character to check
 * @returns true if the character is full-width
 */
function isFullWidthChar(char: string): boolean {
  const code = char.charCodeAt(0);
  // CJK Unified Ideographs, Hiragana, Katakana, Hangul, etc.
  return (
    (code >= 0x3000 && code <= 0x9FFF) ||   // CJK symbols and punctuation, Hiragana, Katakana, CJK Ideographs
    (code >= 0xAC00 && code <= 0xD7AF) ||   // Hangul Syllables
    (code >= 0xFF00 && code <= 0xFFEF)      // Fullwidth Forms
  );
}

/**
 * Measures the actual width of a text string based on character type
 * @param text The text to measure
 * @param fontSize The font size in pixels
 * @returns The width in pixels
 */
function measureTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (isFullWidthChar(char)) {
      // Full-width characters (CJK) are approximately 1.0 * fontSize
      width += fontSize * 1.0;
    } else {
      // Half-width characters (ASCII) are approximately 0.6 * fontSize
      width += fontSize * 0.6;
    }
  }
  return width;
}

/**
 * Gets the CodeMirror editor extension configuration for the given languages
 * @param language The CodeMirror language package
 * @param languageName The name of the language package (see {@link LANGUAGES})
 * @returns CodeMirror extensions to power the editor
 */
function getExtensions(language: LanguageSupport, languageName: string) {
  return [
    // Essential setup
    [basicSetup, keymap.of([indentWithTab]), language, monokai],
    // Update function
    EditorView.updateListener.of((v: ViewUpdate) => {
      if (
        v.docChanged ||
        (v.transactions.length > 0 &&
          v.transactions.some((transaction) => transaction.reconfigured))
      ) {
        // Document changed or reconfigured
        processAndSendTokens(v.state, languageName, getStyle);
      }
    }),
  ];
}

/**
 * Processes the current document and sends tokens to the widget
 */
function processAndSendTokens(
  state: EditorState,
  languageName: string,
  getStyle: (className: string) => Style
) {
  const docContents = state.doc.toString();

  // Build up the highlighting syntax tree
  const highlighting: [number, number, string][] = [];
  highlightTree(
    ensureSyntaxTree(
      state,
      state.doc.length,
      (() => false) as unknown as number
    ),
    customHighlightStyle,
    (from, to, classes) => highlighting.push([from, to, classes])
  );

  // Populate all the tokens with x/y positions,
  // calculate width/height while processing
  const tokens: Token[] = [];
  let x = 0;
  let y = 0;
  let width = 0;

  // Get the current font size from the input
  const fontSize = parseInt(fontSizeInput.value) || 24;

  for (let i = 0; i < docContents.length; i++) {
    const text = docContents.charAt(i);
    const charWidth = text === "\n" ? 0 : measureTextWidth(text, fontSize);

    tokens.push({ i, x, y, text, style: DEFAULT_STYLE, width: charWidth });

    if (text === "\n") {
      // Line feed, advance newline
      x = 0;
      y++;
    } else {
      // Advance character by actual width
      x += charWidth;
      if (x > width) {
        // Note new max width
        width = x;
      }
    }
  }

  // Add one more line to the height
  const height = y + 1;

  // Color in tokens (no need to re-measure, width is based on character type)
  for (const highlight of highlighting) {
    for (let i = highlight[0]; i < highlight[1]; i++) {
      tokens[i].style = getStyle(highlight[2]);
    }
  }

  // Group tokens
  const newTokens: Token[] = [];
  let prevToken: Token | null = null;
  let currentRun: Token[] = [];

  const flushTokens = () => {
    if (currentRun.length > 0) {
      // Flush out current tokens
      const firstToken = currentRun[0];
      let combinedTokenText = "";
      let combinedWidth = 0;
      for (const token of currentRun) {
        combinedTokenText += token.text;
        combinedWidth += token.width;
      }
      newTokens.push({
        i: firstToken.i,
        x: firstToken.x,
        y: firstToken.y,
        style: firstToken.style,
        text: combinedTokenText,
        width: combinedWidth,
      });
      // Set current run
      currentRun = [];
    }
  };

  for (const token of tokens) {
    if (token.text === "\n") {
      // Newline token always ends the current run
      flushTokens();
    } else {
      // Check the previous token
      if (prevToken != null) {
        if (
          prevToken.style.color !== token.style.color ||
          prevToken.style.weight !== token.style.weight
        ) {
          // If the tokens don't match, flush the current run
          flushTokens();
        }
      }
      // No matter what, increment the current run
      currentRun.push(token);
    }

    // Set the previous token
    prevToken = token;
  }
  // Flush any remaining tokens
  flushTokens();

  // The message to pass back to the widget
  const message: Message = {
    type: "text",
    width,
    height,
    text: docContents,
    tokens: newTokens,
    language: languageName,
    fontSize: parseInt(fontSizeInput.value) || 24,
  };

  // Pass the message back to the widget
  parent.postMessage(
    {
      pluginMessage: message,
    },
    "*"
  );
}

// Create the CodeMirror editor
const editor = new EditorView({
  state: EditorState.create({
    doc: "$$$INITIAL_DOC$$$", // INITIAL_DOC replaced by the widget to inject state
    extensions: getExtensions(language, currentLanguageName),
  }),
  parent: document.body,
});

// Focus the editor and move cursor to the end after a short delay
// to ensure the editor is fully mounted and ready
setTimeout(() => {
  editor.focus();
  const docLength = editor.state.doc.length;
  editor.dispatch({
    selection: { anchor: docLength, head: docLength },
    scrollIntoView: true,
  });
}, 100);

// Listen to dropdown change events and update the editor with a new extension
// configuration based on the selected language
dropdown.addEventListener("change", (e) => {
  // Grab the language name and package
  const languageName = (e.target as HTMLSelectElement).value;
  currentLanguageName = languageName;
  const languagePackage = LANGUAGES.filter((x) => x.name === languageName)[0]
    .package;
  // Update the editor
  editor.dispatch({
    effects: StateEffect.reconfigure.of(
      getExtensions(languagePackage(), languageName)
    ),
  });
});

// Listen to font size input changes and trigger immediate update
fontSizeInput.addEventListener("input", () => {
  // Directly call processAndSendTokens with current editor state
  processAndSendTokens(editor.state, currentLanguageName, getStyle);
});
