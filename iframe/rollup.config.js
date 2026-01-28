import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import execute from "rollup-plugin-execute";
import typescript from "@rollup/plugin-typescript";
import { terser } from "rollup-plugin-terser";

export default {
  input: "src/ui.ts",
  output: {
    file: "html.js",
    format: "iife",
    globals: "__html__",
    inlineDynamicImports: true,
  },
  // Generate HTML from the compiled output bundle and output the UI
  plugins: [
    typescript(),
    resolve(),
    commonjs(), // Add CommonJS plugin to handle @babel/runtime
    terser(),
    execute("node generate.js > ../ui.html"),
  ],
};
