/// <reference path="../../declaration/types.d.ts" />
// This widget will open an Iframe window with buttons to show a toast message and close the window.

const { widget } = figma;
const { useEffect, Text, Frame, AutoLayout, useSyncedState, usePropertyMenu } =
  widget;

const PLACEHOLDER = "rgb(128, 128, 128)";
const FONT_FAMILY = "Source Code Pro";
const PLACEHOLDER_TEXT = "Type code...";

interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

function placeholderTokens(
  placeholderText: string,
  language?: string,
  fontSize?: number
): Message {
  const tokens: Token[] = [];
  let x = 0;
  let y = 0;
  let width = 0;

  // Default font size for measurement
  const defaultFontSize = fontSize || 24;
  const charWidth = defaultFontSize * 0.6; // Approximate width for placeholder

  for (let i = 0; i < placeholderText.length; i++) {
    const text = placeholderText.charAt(i);

    tokens.push({
      i,
      x,
      y,
      text,
      style: {
        color: PLACEHOLDER,
        weight: "normal",
      },
      width: text === "\n" ? 0 : charWidth,
    });

    if (text === "\n") {
      x = 0;
      y++;
    } else {
      x += charWidth;
      if (x > width) {
        width = x;
      }
    }
  }

  const height = y + 1;
  return {
    type: "text",
    width,
    height,
    text: placeholderText,
    tokens,
    language: language == null ? "JavaScript" : language,
    fontSize: defaultFontSize,
  };
}

function ensureFontWeight(
  weight: string
):
  | 100
  | 200
  | 300
  | 400
  | 500
  | 600
  | 700
  | 800
  | 900
  | "thin"
  | "extra-light"
  | "light"
  | "normal"
  | "medium"
  | "semi-bold"
  | "bold"
  | "extra-bold"
  | "black" {
  if (weight.trim().length === 0) {
    return "normal";
  }
  const weightInt = parseInt(weight);
  if (weightInt % 100 === 0 && weightInt > 0 && weightInt < 1000) {
    return weightInt as 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  }

  const normalizedWeight = weight.toLowerCase().trim();

  if (normalizedWeight === "thin") return "thin";
  if (normalizedWeight === "extra-light") return "extra-light";
  if (normalizedWeight === "light") return "light";
  if (normalizedWeight === "normal") return "normal";
  if (normalizedWeight === "medium") return "medium";
  if (normalizedWeight === "semi-bold") return "semi-bold";
  if (normalizedWeight === "bold") return "bold";
  if (normalizedWeight === "extra-bold") return "extra-bold";
  if (normalizedWeight === "black") return "black";
  return "normal";
}

function getFill(style: string): Color {
  const defaultColor = {
    r: 0.97, // 浅灰色 rgb(248, 248, 242) - 适合深色背景
    g: 0.97,
    b: 0.95,
    a: 1,
  };

  try {
    if (style.startsWith("rgb")) {
      const numbers = style
        .split(/[^0-9]+/)
        .filter((x) => x.trim().length > 0)
        .map((x) => parseInt(x));
      if (numbers.length >= 3) {
        return {
          r: numbers[0] / 255,
          g: numbers[1] / 255,
          b: numbers[2] / 255,
          a: numbers.length >= 4 ? numbers[3] : 1,
        };
      }
    }
    return defaultColor;
  } catch (e) {
    return defaultColor;
  }
}

const SIZES = [10, 12, 14, 16, 18, 20, 24, 32, 36, 40, 48, 64, 96, 128];

// Module-level variable for debouncing (not persisted, resets on reload)
let lastClickTime = 0;
const DEBOUNCE_MS = 300;

function fillMode(color: Color, mode: string): Color {
  if (mode === "light") return color;
  return {
    r: 1 - color.r,
    g: 1 - color.g,
    b: 1 - color.b,
    a: color.a,
  };
}

function Widget() {
  const [tokens, setTokens] = useSyncedState(
    "text",
    placeholderTokens(PLACEHOLDER_TEXT)
  );

  const [FONT_SIZE, setFontSize] = useSyncedState("fontSize", 24);
  const [includeFrame, setIncludeFrame] = useSyncedState("includeFrame", true);
  const LETTER_HEIGHT = (FONT_SIZE / 24) * 30;
  const PADDING = (FONT_SIZE / 24) * 24;
  const CORNER_RADIUS = (FONT_SIZE / 24) * 0;
  const BACKGROUND = "#000000ff"; // Fixed dark mode

  // Calculate line number width based on total lines
  const totalLines = tokens.height;
  const lineNumberDigits = totalLines.toString().length;
  const LINE_NUMBER_WIDTH = lineNumberDigits * FONT_SIZE * 0.6 + FONT_SIZE; // digits + padding
  const LINE_NUMBER_GAP = FONT_SIZE * 0.5; // gap between line numbers and code

  usePropertyMenu(
    [
      {
        itemType: "dropdown",
        selectedOption: `${includeFrame}`,
        tooltip: "Frame code",
        propertyName: "includeFrame",
        options: [
          { label: "Framed", option: "true" },
          { label: "Unframed", option: "false" },
        ],
      },
    ],
    (e) => {
      if (e.propertyName === "includeFrame") {
        setIncludeFrame(e.propertyValue === "true");
      }
    }
  );

  useEffect(() => {
    figma.ui.onmessage = (msg: Message) => {
      if (msg.type === "text") {
        // Update font size from the message
        if (msg.fontSize) {
          setFontSize(msg.fontSize);
        }

        if (msg.text === "") {
          setTokens(placeholderTokens(PLACEHOLDER_TEXT, msg.language, msg.fontSize));
        } else {
          setTokens(msg);
        }
      }
    };
  });

  const component = (
    <Frame
      width={tokens.width + LINE_NUMBER_WIDTH + LINE_NUMBER_GAP}
      height={tokens.height * LETTER_HEIGHT}
      onClick={
        // Use async callbacks or return a promise to keep the Iframe window
        // opened. Resolving the promise, closing the Iframe window, or calling
        // "figma.closePlugin()" will terminate the code.
        () =>
          new Promise<void>((resolve) => {
            // Debounce: prevent rapid double-clicks using timestamp
            const now = Date.now();
            if (now - lastClickTime < DEBOUNCE_MS) {
              resolve(); // Resolve to prevent hanging
              return;
            }
            lastClickTime = now;

            try {
              // Close any existing UI first to ensure only one editor is open at a time
              figma.ui.close();

              const injectedHtml = __html__
                .replace(
                  /['"]\$\$\$INITIAL_DOC\$\$\$['"]/,
                  JSON.stringify(tokens.text)
                )
                .replace(
                  /['"]\$\$\$INITIAL_LANGUAGE\$\$\$['"]/,
                  JSON.stringify(tokens.language)
                )
                .replace(
                  /['"]\$\$\$INITIAL_FONT_SIZE\$\$\$['"]/,
                  FONT_SIZE.toString()
                );

              figma.showUI(injectedHtml, { width: 500, height: 300 });

              // Don't resolve - keep the promise pending to keep the UI open
              // The UI will close when the user closes it manually
            } catch (error) {
              console.error("Failed to open editor:", error);
              resolve(); // Resolve on error to prevent hanging
            }
          })
      }
    >
      {/* Render line numbers */}
      {Array.from({ length: totalLines }, (_, i) => i + 1).map((lineNum) => (
        <Text
          key={`line-${lineNum}`}
          fontFamily={FONT_FAMILY}
          fontSize={FONT_SIZE}
          x={0}
          y={(lineNum - 1) * LETTER_HEIGHT}
          width={LINE_NUMBER_WIDTH}
          horizontalAlignText="right"
          fill={{ r: 0.4, g: 0.4, b: 0.4, a: 1 }} // Gray color for line numbers
          fontWeight="normal"
        >
          {lineNum.toString()}
        </Text>
      ))}

      {/* Render code tokens with offset */}
      {tokens.tokens.map((token) => {
        return (
          <Text
            fontFamily={FONT_FAMILY}
            fontSize={FONT_SIZE}
            x={token.x + LINE_NUMBER_WIDTH + LINE_NUMBER_GAP}
            y={token.y * LETTER_HEIGHT}
            fill={getFill(token.style.color)}
            fontWeight={ensureFontWeight(token.style.weight)}
            key={token.text}
          >
            {token.text}
          </Text>
        );
      })}
    </Frame>
  );

  if (includeFrame) {
    return (
      <AutoLayout
        direction="horizontal"
        padding={PADDING}
        cornerRadius={CORNER_RADIUS}
        fill={BACKGROUND}
        effect={{
          type: "drop-shadow",
          blur: (15 / 40) * FONT_SIZE,
          offset: {
            x: 0,
            y: (3 / 40) * FONT_SIZE,
          },
          color: {
            r: 0,
            g: 0,
            b: 0,
            a: 0.13,
          },
        }}
      >
        {component}
      </AutoLayout>
    );
  } else {
    return component;
  }
}

widget.register(Widget);
