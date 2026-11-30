(function () {
  "use strict";
  const enabled = new URLSearchParams(location.search).get("portfolio") === "1" && window.parent !== window;
  const channel = "wahlkneipe:portfolio:v1";
  const keys = { ja: "q", neutral: "d", nein: "Enter", back: "z", important: "s", info: "i", help: "p" };
  let parentOrigin = null;
  let held = null;
  let releaseTimer = null;
  let gameReady = false;
  let loadError = null;

  function allowedOrigin(origin) {
    if (!/^https?:\/\//.test(origin)) return false;
    const url = new URL(origin);
    return origin === "https://cheriseba.github.io" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  }

  function send(type, payload = {}) {
    if (parentOrigin) window.parent.postMessage({ channel, type, ...payload }, parentOrigin);
  }

  function release() {
    clearTimeout(releaseTimer);
    if (!held) return;
    const key = keys[held];
    held = null;
    document.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true }));
  }

  if (enabled) {
    document.body.classList.add("portfolio-embedded");
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent || event.data?.channel !== channel || !allowedOrigin(event.origin)) return;
      const message = event.data;
      if (message.type === "connect") {
        release();
        parentOrigin = event.origin;
        if (loadError) send("error", { message: loadError });
        else if (gameReady) send("ready");
      } else if (event.origin === parentOrigin && message.type === "release") {
        release();
      } else if (event.origin === parentOrigin && gameReady && message.type === "input" &&
        Object.hasOwn(keys, message.command) && ["down", "up"].includes(message.phase)) {
        if (message.phase === "up") {
          if (held === message.command) release();
        } else if (held !== message.command) {
          // Nur eine Taste gleichzeitig: System-/Admin-Tastenkombinationen bleiben lokal.
          release();
          held = message.command;
          document.dispatchEvent(new KeyboardEvent("keydown", {
            key: keys[held], bubbles: true, cancelable: true,
          }));
          releaseTimer = setTimeout(release, 10000);
        }
      }
    });
    window.addEventListener("blur", release);
    window.addEventListener("pagehide", release);
    document.addEventListener("visibilitychange", () => { if (document.hidden) release(); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && parentOrigin) {
        event.preventDefault();
        release();
        send("close");
      }
    });
  }

  function printRules(rules) {
    return [...rules].map((rule) => {
      if (rule instanceof CSSMediaRule && rule.conditionText === "print") return printRules(rule.cssRules);
      return rule.cssText;
    }).join("\n");
  }

  function receiptFontRules() {
    return [...document.styleSheets]
      .filter((sheet) => sheet.href && new URL(sheet.href).origin === location.origin)
      .flatMap((sheet) => [...sheet.cssRules]
        .filter((rule) => rule instanceof CSSFontFaceRule)
        .map((rule) => rule.cssText.replace(/url\((["']?)(.*?)\1\)/g,
          (_, quote, url) => `url("${new URL(url, sheet.href).href}")`)))
      .join("\n");
  }

  async function previewSection(section) {
    const cssUrl = new URL(section.cssFile, document.baseURI);
    if (cssUrl.origin !== location.origin || !cssUrl.pathname.includes("/Data/versionen/") ||
      !cssUrl.pathname.endsWith(".css")) throw new Error("Ungültige Bon-Gestaltung.");
    const response = await fetch(cssUrl);
    if (!response.ok) throw new Error("Bon-Gestaltung konnte nicht geladen werden: " + response.status);
    const stylesheet = new CSSStyleSheet();
    stylesheet.replaceSync(await response.text());
    const css = receiptFontRules() + "\n" + printRules(stylesheet.cssRules);
    const base = document.baseURI.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const classes = (section.className || "receipt").replace(/[^a-zA-Z0-9_ -]/g, "");
    const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><base href="${base}"><style>${css}</style></head><body><div class="container"><div id="results-container" class="evaluation"><div id="cocktail-recipe" class="${classes}">${section.html}</div></div></div></body></html>`;
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-same-origin");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:80mm;height:1px;border:0;pointer-events:none";
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Bon-Vorschau konnte nicht geladen werden.")), 10000);
        frame.onload = () => { clearTimeout(timer); resolve(); };
        frame.srcdoc = html;
        document.body.append(frame);
      });
      const preview = frame.contentDocument;
      let mediaTimer;
      try {
        await Promise.race([
          Promise.all([
            preview.fonts.ready,
            ...[...preview.images].map((image) => {
              const error = new Error("Ein Bon-Bild konnte nicht geladen werden.");
              if (image.complete) return image.naturalWidth > 0 ? Promise.resolve() : Promise.reject(error);
              return new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = () => reject(error);
              });
            }),
          ]),
          new Promise((_, reject) => {
            mediaTimer = setTimeout(() => reject(new Error("Bon-Medien konnten nicht geladen werden.")), 10000);
          }),
        ]);
      } finally {
        clearTimeout(mediaTimer);
      }
      return { html, height: Math.ceil(Math.max(preview.body.scrollHeight, preview.documentElement.scrollHeight)) };
    } finally {
      frame.remove();
    }
  }

  window.portfolioBridge = Object.freeze({
    get active() { return enabled && parentOrigin !== null && gameReady; },
    answerAccepted() {
      if (this.active) send("answer");
    },
    markReady() {
      gameReady = true;
      loadError = null;
      send("ready");
    },
    reportError(message) {
      release();
      loadError = message;
      send("error", { message });
    },
    async showReceipts(sections) {
      if (!this.active) throw new Error("Keine aktive Portfolio-Verbindung.");
      release();
      try {
        const receipts = [];
        for (const section of sections) receipts.push(await previewSection(section));
        send("receipts", { receipts });
      } catch (error) {
        console.error("Digitaler Bon konnte nicht erstellt werden:", error);
        send("error", { message: "Der digitale Bon konnte nicht erstellt werden. Bitte versuche es erneut." });
        throw error;
      }
    },
  });
})();
