import { cp, mkdir, readFile, unlink, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("../dist/", import.meta.url);
const staticFiles = [
  "index.html",
  "about.html",
  "contact.html",
  "project.html",
  "projects.json",
  "site-content.json",
];

try {
  await unlink(new URL("site-settings.json", output));
} catch (error) {
  if (error.code !== "ENOENT") {
    throw error;
  }
}

await mkdir(output, { recursive: true });
await Promise.all(
  ["assets/css/", "assets/images/", "assets/js/", "uploads/"].map((directory) =>
    mkdir(new URL(directory, output), { recursive: true }),
  ),
);

for (const file of staticFiles) {
  const source = new URL(file, root);
  const destination = new URL(file, output);
  let contents = await readFile(source, "utf8");

  if (file === "projects.json") {
    const projects = JSON.parse(contents);
    contents = `${JSON.stringify(
      projects.filter((project) => project.archived !== true),
      null,
      2,
    )}\n`;
  }

  if (file.endsWith(".html")) {
    contents = contents
      .replace('<meta name="site-base" content="/" />', '<meta name="site-base" content="/5S.MOTION/" />')
      .replaceAll('href="/assets/', 'href="/5S.MOTION/assets/')
      .replaceAll('src="/assets/', 'src="/5S.MOTION/assets/');
  }

  await writeFile(destination, contents);
}

await cp(new URL("assets/css/styles.css", root), new URL("assets/css/styles.css", output));
await cp(new URL("assets/js/script.js", root), new URL("assets/js/script.js", output));
await cp(new URL("assets/js/cursor-echo.js", root), new URL("assets/js/cursor-echo.js", output));
await cp(new URL("assets/images/", root), new URL("assets/images/", output), { recursive: true });
await cp(new URL("uploads/", root), new URL("uploads/", output), { recursive: true });

console.log("Built GitHub Pages site in dist/.");
