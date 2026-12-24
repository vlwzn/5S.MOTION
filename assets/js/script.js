const projectPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const siteBasePath =
  document.querySelector('meta[name="site-base"]')?.content.replace(/\/$/, "") ?? "";
const touchPreviewQuery = window.matchMedia("(hover: none) and (pointer: coarse)");

function sitePath(path) {
  if (!siteBasePath || !path.startsWith("/") || path.startsWith(`${siteBasePath}/`)) {
    return path;
  }
  return `${siteBasePath}${path}`;
}

function projectPath(slug) {
  return siteBasePath
    ? `${sitePath("/project.html")}?slug=${encodeURIComponent(slug)}`
    : `/project/${slug}`;
}

function getElement(selector) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Required page element is missing: ${selector}`);
  }
  return element;
}

async function loadSiteContent(page) {
  const response = await fetch(sitePath("/site-content.json"));
  if (!response.ok) {
    throw new Error(`Unable to load site content (${response.status})`);
  }
  const siteContent = await response.json();
  const content = siteContent?.[page];
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    throw new Error(`Site content for ${page} is missing.`);
  }

  document.querySelectorAll("[data-content-field]").forEach((element) => {
    const field = element.dataset.contentField;
    if (typeof content[field] !== "string") {
      throw new Error(`Site content field is missing: ${field}`);
    }
    element.textContent =
      field === "footerCta" ? `${content[field]} ↗` : content[field];
  });

  if (page === "contact") {
    const email = content.email;
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Contact page email is invalid.");
    }
    const emailLink = getElement("[data-content-email]");
    emailLink.href = `mailto:${email}`;
    emailLink.textContent = `${email} ↗`;
  }
}

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

async function loadProjects() {
  const response = await fetch(sitePath("/projects.json"));
  if (!response.ok) {
    throw new Error(`Unable to load projects (${response.status})`);
  }

  const projects = await response.json();
  if (
    !Array.isArray(projects) ||
    projects.some(
      (project) =>
        !project ||
        typeof project.slug !== "string" ||
        !projectPattern.test(project.slug) ||
        typeof project.title !== "string" ||
        typeof project.year !== "string" ||
        typeof project.description !== "string" ||
        typeof project.image !== "string" ||
        typeof project.imageAlt !== "string" ||
        typeof project.client !== "string" ||
        typeof project.studio !== "string" ||
        !Array.isArray(project.gallery) ||
        project.gallery.some(
          (item) =>
            !item ||
            typeof (item.src ?? item.image) !== "string" ||
            typeof item.alt !== "string",
        ),
    )
  ) {
    throw new Error("Project data is empty or has an invalid format.");
  }

  return projects.filter((project) => project.archived !== true);
}

function setActiveProject(project, index, projects) {
  const art = getElement("[data-art]");
  const homeCopy = getElement("[data-home-copy]");
  const activePreview = document.querySelector(
    `[data-project-preview="${CSS.escape(project.slug)}"]`,
  );

  document.querySelectorAll("[data-project-link]").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.projectLink === project.slug);
  });
  document.querySelectorAll("[data-project-preview]").forEach((preview) => {
    const isActive = preview.dataset.projectPreview === project.slug;
    preview.classList.toggle("is-active", isActive);
    preview.setAttribute("aria-hidden", String(!isActive));
    if (preview instanceof HTMLVideoElement) {
      if (isActive) {
        preview.play().catch((error) => {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            console.error("Unable to play homepage preview.", error);
          }
        });
      } else {
        preview.pause();
      }
    }
  });

  getElement("[data-project-title]").textContent = project.title;
  getElement(".project-info").hidden = false;
  getElement("[data-work-label]").hidden = false;
  homeCopy.hidden = true;
  art.dataset.projectActive = "true";
  art.removeAttribute("aria-labelledby");
  getElement(".work").setAttribute("aria-labelledby", "project-title");
  const projectView = getElement("[data-project-view]");
  projectView.href = projectPath(project.slug);
  projectView.setAttribute("aria-label", `View ${project.title}`);
  projectView.hidden = false;
  getElement("[data-work-index]").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`;
  getElement("[data-footer-project]").textContent = `${project.title} — ${project.year}`;
  getElement("[data-art-caption]").textContent = `5S.MOTION — ${project.year}`;
  art.setAttribute("aria-label", project.imageAlt || project.title);
  const studioPreview = getElement("[data-studio-preview]");
  studioPreview.classList.remove("is-active");
  studioPreview.setAttribute("aria-pressed", "false");
  if (activePreview instanceof HTMLImageElement && activePreview.complete) {
    resizeArtwork(activePreview.naturalWidth, activePreview.naturalHeight);
  } else if (activePreview instanceof HTMLVideoElement && activePreview.readyState >= 1) {
    resizeArtwork(activePreview.videoWidth, activePreview.videoHeight);
  }
}

function setStudioPreview(projects) {
  const art = getElement("[data-art]");
  document.querySelectorAll("[data-project-preview]").forEach((preview) => {
    preview.classList.remove("is-active");
    preview.setAttribute("aria-hidden", "true");
    if (preview instanceof HTMLVideoElement) {
      preview.pause();
    }
  });
  document.querySelectorAll("[data-project-link]").forEach((link) => {
    link.classList.remove("is-active");
  });

  getElement("[data-home-copy]").hidden = false;
  getElement(".project-info").hidden = true;
  getElement("[data-work-label]").hidden = true;
  getElement("[data-project-view]").hidden = true;
  getElement("[data-work-index]").textContent =
    `00 / ${String(projects.length).padStart(2, "0")}`;
  getElement("[data-footer-project]").textContent = "";
  getElement("[data-art-caption]").textContent = "";
  art.dataset.projectActive = "false";
  art.removeAttribute("aria-label");
  art.setAttribute("aria-labelledby", "home-title");
  getElement(".work").setAttribute("aria-labelledby", "home-title");

  const studioPreview = getElement("[data-studio-preview]");
  studioPreview.classList.add("is-active");
  studioPreview.setAttribute("aria-pressed", "true");
}

function getProjectPreview(project) {
  const fallbackMedia = project.gallery.find((item) => item.src || item.image);
  const source = sitePath(project.image || (fallbackMedia?.src ?? fallbackMedia?.image ?? ""));
  return {
    source,
    alt: project.imageAlt || fallbackMedia?.alt || project.title,
  };
}

function resizeArtwork(mediaWidth, mediaHeight) {
  if (!mediaWidth || !mediaHeight) {
    return;
  }

  const art = getElement("[data-art]");
  const maxWidth = getElement(".work-display").clientWidth;
  const viewportHeight = window.innerHeight;
  const maxHeight =
    window.innerWidth <= 760
      ? Math.min(viewportHeight * 0.44, Math.max(0, (viewportHeight - 220) * 0.68))
      : Math.min(viewportHeight * 0.54, viewportHeight - 200, 620);
  const scale = Math.min(maxWidth / mediaWidth, maxHeight / mediaHeight);
  art.style.width = `${Math.max(1, Math.round(mediaWidth * scale))}px`;
  art.style.height = `${Math.max(1, Math.round(mediaHeight * scale))}px`;
}

function createProjectPreview(project) {
  const { source, alt } = getProjectPreview(project);
  if (!source) {
    return null;
  }

  const isVideo =
    /\.(?:mp4|webm|mov)$/i.test(source) ||
    project.gallery.some(
      (item) => (item.src ?? item.image) === source && item.type === "video",
    );
  const preview = isVideo ? document.createElement("video") : document.createElement("img");
  preview.className = "project-artwork";
  preview.src = source;
  preview.dataset.projectPreview = project.slug;
  preview.setAttribute("aria-hidden", "true");

  if (preview instanceof HTMLVideoElement) {
    preview.muted = false;
    preview.loop = true;
    preview.playsInline = true;
    preview.preload = "metadata";
    preview.addEventListener("loadedmetadata", () => {
      if (preview.classList.contains("is-active")) {
        resizeArtwork(preview.videoWidth, preview.videoHeight);
      }
    });
  } else {
    preview.alt = alt;
    preview.draggable = false;
    preview.addEventListener("load", () => {
      if (preview.classList.contains("is-active")) {
        resizeArtwork(preview.naturalWidth, preview.naturalHeight);
      }
    });
  }
  return preview;
}

function createProjectLink(project, index, projects) {
  const link = document.createElement("a");
  link.className = "work-link";
  link.href = projectPath(project.slug);
  link.dataset.projectLink = project.slug;

  link.append(
    createTextElement("span", "work-link-number", String(index + 1).padStart(2, "0")),
    createTextElement("span", "work-link-title", project.title),
  );
  const arrow = createTextElement("span", "work-link-arrow", "↗");
  arrow.setAttribute("aria-hidden", "true");
  link.append(arrow);

  link.addEventListener("pointerenter", () => setActiveProject(project, index, projects));
  link.addEventListener("focus", () => setActiveProject(project, index, projects));
  link.addEventListener("click", (event) => {
    if (touchPreviewQuery.matches) {
      event.preventDefault();
      setActiveProject(project, index, projects);
    }
  });
  return link;
}

function initializeHome(projects) {
  const art = getElement("[data-art]");
  const workList = getElement("[data-work-list]");
  const studioPreview = getElement("[data-studio-preview]");
  const note = workList.querySelector(".work-list-note");

  if (projects.length === 0) {
    getElement("[data-project-view]").hidden = true;
    getElement("[data-work-index]").textContent = "00 / 00";
    getElement("[data-footer-project]").textContent = "";
  }

  projects.forEach((project, index) => {
    const preview = createProjectPreview(project);
    if (preview) {
      art.insertBefore(preview, art.querySelector(".art-caption"));
    }
    workList.insertBefore(createProjectLink(project, index, projects), note);
  });
  setStudioPreview(projects);
  studioPreview.addEventListener("pointerenter", () => setStudioPreview(projects));
  studioPreview.addEventListener("focus", () => setStudioPreview(projects));
  studioPreview.addEventListener("click", () => setStudioPreview(projects));
  window.addEventListener("resize", () => {
    const activePreview = document.querySelector("[data-project-preview].is-active");
    if (activePreview instanceof HTMLImageElement && activePreview.complete) {
      resizeArtwork(activePreview.naturalWidth, activePreview.naturalHeight);
    } else if (activePreview instanceof HTMLVideoElement && activePreview.readyState >= 1) {
      resizeArtwork(activePreview.videoWidth, activePreview.videoHeight);
    }
  });

  const xValue = getElement("[data-x]");
  const yValue = getElement("[data-y]");

  art.addEventListener("pointermove", (event) => {
    const bounds = art.getBoundingClientRect();
    const x = Math.round(((event.clientX - bounds.left) / bounds.width) * 100);
    const y = Math.round(((event.clientY - bounds.top) / bounds.height) * 100);
    art.style.setProperty("--pointer-x", `${x}%`);
    art.style.setProperty("--pointer-y", `${y}%`);
    art.style.setProperty("--shift-x", `${(50 - x) * 0.08}px`);
    art.style.setProperty("--shift-y", `${(50 - y) * 0.08}px`);
    xValue.textContent = String(x).padStart(2, "0");
    yValue.textContent = String(y).padStart(2, "0");
  });

  art.addEventListener("pointerleave", () => {
    art.style.setProperty("--pointer-x", "50%");
    art.style.setProperty("--pointer-y", "50%");
    art.style.setProperty("--shift-x", "0px");
    art.style.setProperty("--shift-y", "0px");
    xValue.textContent = "00";
    yValue.textContent = "00";
  });
}

function createGalleryItem(item) {
  const figure = document.createElement("figure");
  figure.className = `detail-gallery-item${item.detail ? " detail-gallery-item--detail" : ""}`;

  const source = sitePath(item.src || item.image);
  const isVideo = item.type === "video" || /\.(?:mp4|webm|mov)$/i.test(source);
  if (isVideo) {
    const video = document.createElement("video");
    video.src = source;
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.setAttribute("aria-label", item.alt);
    figure.append(video);
  } else {
    const image = document.createElement("img");
    image.src = source;
    image.alt = item.alt;
    image.loading = "lazy";
    figure.append(image);
  }
  return figure;
}

function initializeProjectPage(projects) {
  const slug =
    new URLSearchParams(window.location.search).get("slug") ||
    window.location.pathname.split("/").filter(Boolean).at(-1);
  const projectIndex = projects.findIndex((project) => project.slug === slug);
  const project = projects[projectIndex];

  if (!project) {
    const message = getElement("[data-detail-message]");
    message.textContent = "Project not found.";
    message.hidden = false;
    return;
  }

  getElement("[data-detail-page]").hidden = false;
  document.title = `${project.title} — 5S.MOTION`;
  const description = `${project.title} — ${project.description}. Selected work by 5S.MOTION.`;
  const canonicalUrl = `https://fivesecond.site/project/${project.slug}/`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonicalUrl);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", `${project.title} — 5S.MOTION`);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", `${project.title} — 5S.MOTION`);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
  getElement("[data-detail-period]").textContent = `${project.title} / ${project.year}`;
  getElement("[data-detail-title]").textContent = project.title;
  getElement("[data-detail-description]").textContent = project.description;

  const gallery = getElement("[data-detail-gallery]");
  project.gallery.forEach((item) => gallery.append(createGalleryItem(item)));

  const credits = getElement("[data-detail-credits]");
  [
    ["Client", project.client],
    ["Studio", project.studio],
    ["Year", project.year],
  ].forEach(([label, value]) => {
    credits.append(
      createTextElement("dt", "", label),
      createTextElement("dd", "", value),
    );
  });

  const nextProject = projects[(projectIndex + 1) % projects.length];
  const nextLink = getElement("[data-next-project]");
  nextLink.href = projectPath(nextProject.slug);
  getElement("[data-next-title]").textContent = nextProject.title;
}

async function initialize() {
  try {
    document.querySelectorAll("[data-site-home]").forEach((link) => {
      link.setAttribute("href", sitePath("/"));
    });
    document.querySelectorAll("[data-page-link]").forEach((link) => {
      const page = link.dataset.pageLink;
      link.setAttribute("href", sitePath(`/${page}.html`));
    });
    if (["about", "contact"].includes(document.body.dataset.page)) {
      await loadSiteContent(document.body.dataset.page);
      return;
    }

    if (document.body.dataset.page === "home") {
      await loadSiteContent("home");
    }

    const projects = await loadProjects();
    if (document.body.dataset.page === "project") {
      initializeProjectPage(projects);
      return;
    }

    initializeHome(projects);
  } catch (error) {
    console.error(error);
    const page = document.body.dataset.page;
    const errorElement = document.querySelector(
      ["about", "contact"].includes(page)
        ? "[data-site-content-error]"
        : page === "project"
          ? "[data-detail-message]"
          : "[data-load-error]",
    );
    if (errorElement instanceof HTMLElement) {
      errorElement.textContent = ["about", "contact"].includes(page)
        ? "Konten halaman gagal dimuat. Coba muat ulang halaman."
        : "Projects could not be loaded. Please try again later.";
      errorElement.hidden = false;
    }
  }
}

initialize();
