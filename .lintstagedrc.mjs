import path from "node:path";

const webDir = path.resolve(process.cwd(), "apps/web");

const config = {
  "apps/web/**/*.{ts,tsx,js,jsx,mjs}": (files) => {
    const relativeFiles = files.map((file) =>
      path.relative(webDir, file).split(path.sep).join("/"),
    );
    const quoted = relativeFiles.map((f) => `"${f}"`).join(" ");
    return [
      `pnpm --filter @fluxora/web exec eslint --fix ${quoted}`,
      `prettier --write ${files.map((f) => `"${f}"`).join(" ")}`,
    ];
  },
  "**/*.{json,css,yml,yaml}": ["prettier --write"],
};

export default config;
