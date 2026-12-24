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
  "llms.txt",
  "robots.txt",
  "sitemap.xml",
  "404.html",
  "CNAME",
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
      .replaceAll('href="/assets/', 'href="/assets/')
      .replaceAll('src="/assets/', 'src="/assets/');
  }

  await writeFile(destination, contents);
}

const projects = JSON.parse(await readFile(new URL("projects.json", root), "utf8"))
  .filter((project) => project.archived !== true);
const projectTemplate = await readFile(new URL("project.html", root), "utf8");
const sitemapUrls = [
  "https://fivesecond.site/",
  "https://fivesecond.site/about/",
  "https://fivesecond.site/contact/",
  ...projects.map((project) => `https://fivesecond.site/project/${project.slug}/`),
];

await writeFile(
  new URL("sitemap.xml", output),
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapUrls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n") +
    "\n</urlset>\n",
);

for (const page of ["about", "contact"]) {
  const pageDirectory = new URL(`${page}/`, output);
  await mkdir(pageDirectory, { recursive: true });
  await writeFile(
    new URL("index.html", pageDirectory),
    await readFile(new URL(`${page}.html`, output), "utf8"),
  );
}

for (const project of projects) {
  const canonicalUrl = `https://fivesecond.site/project/${project.slug}/`;
  const description = `${project.title} — ${project.description}. Selected work by 5S.MOTION.`;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description,
    url: canonicalUrl,
    creator: {
      "@type": "Organization",
      name: "5S.MOTION",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Makassar",
        addressCountry: "ID",
      },
    },
  });
  const breadcrumbJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://fivesecond.site/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Works",
        item: "https://fivesecond.site/",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: project.title,
        item: canonicalUrl,
      },
    ],
  });
  let projectHtml = projectTemplate
    .replace("<title>Project — 5S.MOTION</title>", `<title>${project.title} — 5S.MOTION</title>`)
    .replace(
      'content="Selected project by 5S.MOTION, an independent motion and design studio."',
      `content="${description.replaceAll('"', "&quot;")}"`,
    )
    .replace('href="https://fivesecond.site/project/"', `href="${canonicalUrl}"`)
    .replace('<meta property="og:title" content="Project — 5S.MOTION" />', `<meta property="og:title" content="${project.title} — 5S.MOTION" />`)
    .replace('<meta property="og:description" content="Selected project by 5S.MOTION, an independent motion and design studio." />', `<meta property="og:description" content="${description.replaceAll('"', "&quot;")}" />`)
    .replace('<meta property="og:url" content="https://fivesecond.site/project/" />', `<meta property="og:url" content="${canonicalUrl}" />`)
    .replace('<meta name="twitter:title" content="Project — 5S.MOTION" />', `<meta name="twitter:title" content="${project.title} — 5S.MOTION" />`)
    .replace('<meta name="twitter:description" content="Selected project by 5S.MOTION, an independent motion and design studio." />', `<meta name="twitter:description" content="${description.replaceAll('"', "&quot;")}" />`)
    .replace(
      'content="Selected project by 5S.MOTION, an independent motion and design studio."',
      `content="${description.replaceAll('"', "&quot;")}"`,
    )
    .replace('<main class="detail-page" data-detail-page hidden>', '<main class="detail-page" data-detail-page>')
    .replace('data-detail-title></h1>', `data-detail-title>${project.title}</h1>`)
    .replace('data-detail-description></p>', `data-detail-description>${project.description}</p>`);
  projectHtml = projectHtml.replace(
    "</head>",
    `    <script type="application/ld+json">${jsonLd}</script>\n` +
      `    <script type="application/ld+json">${breadcrumbJsonLd}</script>\n  </head>`,
  );

  const projectDirectory = new URL(`project/${project.slug}/`, output);
  await mkdir(projectDirectory, { recursive: true });
  await writeFile(new URL("index.html", projectDirectory), projectHtml);
}

await cp(new URL("assets/css/styles.css", root), new URL("assets/css/styles.css", output));
await cp(new URL("assets/js/script.js", root), new URL("assets/js/script.js", output));
await cp(new URL("assets/js/cursor-echo.js", root), new URL("assets/js/cursor-echo.js", output));
await cp(new URL("assets/images/", root), new URL("assets/images/", output), { recursive: true });
await cp(new URL("uploads/", root), new URL("uploads/", output), { recursive: true });

console.log("Built GitHub Pages site in dist/.");
