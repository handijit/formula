import typescript from "@rollup/plugin-typescript";
import { dts } from "rollup-plugin-dts";

const input = "./lib/index.ts";

// The peers stay imports: a program installs one copy of each, shared by every package.
const external = [/^@handijitcom\//];

// TypeScript alone downlevels to the tsconfig target; no Babel anywhere.
const ts = () =>
  typescript({ tsconfig: "./tsconfig.json", noEmitOnError: true });

export default [
  {
    input,
    output: [
      { file: "./build/index.mjs", format: "es", sourcemap: true },
      {
        file: "./build/index.cjs",
        format: "cjs",
        exports: "named",
        sourcemap: true,
      },
    ],
    external,
    plugins: [ts()],
  },
  {
    // One bundled declaration, written twice: TypeScript reads the format of a declaration file
    // from its extension, so the ESM entry needs a .d.mts next to the CommonJS .d.ts.
    input,
    output: [
      { file: "./build/index.d.ts", format: "es" },
      { file: "./build/index.d.mts", format: "es" },
    ],
    external,
    plugins: [dts({ tsconfig: "./tsconfig.json" })],
  },
];
