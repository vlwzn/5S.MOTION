const echoCount = 3;
const echoSpacingMs = 34;
const trailDurationMs = echoCount * echoSpacingMs + 100;
const cursorAssetBasePath =
  document.querySelector('meta[name="site-base"]')?.content.replace(/\/$/, "") ?? "";
const cursorImage = `${cursorAssetBasePath}/assets/images/logo-cursor.svg`;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const supportsHoverPointer = window.matchMedia("(hover: hover) and (pointer: fine)");

if (!prefersReducedMotion.matches && supportsHoverPointer.matches) {
  const layer = document.createElement("div");
  layer.className = "cursor-echo-layer";
  layer.setAttribute("aria-hidden", "true");

  const echoes = Array.from({ length: echoCount }, (_, index) => {
    const echo = document.createElement("img");
    echo.className = "cursor-echo";
    echo.src = cursorImage;
    echo.alt = "";
    layer.append(echo);
    return echo;
  });

  document.body.append(layer);

  const samples = [];
  let lastMovedAt = 0;
  let animationFrame = 0;

  function getPositionAt(time) {
      if (!samples.length || time < samples[0].time) {
        return null;
      }

      for (let index = 1; index < samples.length; index += 1) {
        const previous = samples[index - 1];
        const current = samples[index];
        if (current.time >= time) {
          const elapsed = current.time - previous.time;
          const progress = elapsed === 0 ? 1 : (time - previous.time) / elapsed;
          return {
            x: previous.x + (current.x - previous.x) * progress,
            y: previous.y + (current.y - previous.y) * progress,
          };
      }
    }

      return samples[samples.length - 1];
  }

  function renderTrail(now) {
    if (now - lastMovedAt > trailDurationMs) {
      echoes.forEach((echo) => {
        echo.style.opacity = "0";
      });
      samples.length = 0;
      animationFrame = 0;
      return;
    }

    echoes.forEach((echo, index) => {
      const position = getPositionAt(now - (index + 1) * echoSpacingMs);
      if (!position) {
        echo.style.opacity = "0";
        return;
      }

      echo.style.transform = `translate3d(${position.x - 12.5}px, ${position.y - 12.5}px, 0)`;
      echo.style.opacity = String(0.32 * (1 - index / (echoCount + 1)));
    });

    animationFrame = requestAnimationFrame(renderTrail);
  }

  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") {
      return;
    }

    const now = performance.now();
    samples.push({ x: event.clientX, y: event.clientY, time: now });
    while (samples.length > 1 && samples[1].time < now - trailDurationMs) {
      samples.shift();
    }
    lastMovedAt = now;

    if (!animationFrame) {
      animationFrame = requestAnimationFrame(renderTrail);
    }
  });

  window.addEventListener("blur", () => {
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
    samples.length = 0;
    echoes.forEach((echo) => {
      echo.style.opacity = "0";
    });
  });
}
