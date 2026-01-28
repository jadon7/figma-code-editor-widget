/**
 * Generate an HTML file containing the rollup build
 */

const fs = require("fs");

const inlineScript = fs.readFileSync("html.js");

console.log(`
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <style>
        html, body {
          height: 100%;
          margin: 0;
          padding: 0;
          overflow: hidden;
        }
        body {
          display: flex;
          flex-direction: column;
        }
        .cm-editor {
          flex: 1;
          overflow: auto;
        }
      </style>
    </head>
    <body>
      <script>
        ${inlineScript};
      </script>
    </body>
  </html>
`);
