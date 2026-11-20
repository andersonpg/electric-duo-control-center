"use strict";

const fs = require("fs");
const crypto = require("crypto");
const puppeteer = require("puppeteer");
const db = require("./db");
const mediaKit = require("./media-kit");

function findSystemChromePath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

class RenderQueue {
  constructor() {
    this.queue = [];
    this.running = false;
  }

  enqueue(fn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this.processNext();
    });
  }

  async processNext() {
    if (this.running || this.queue.length === 0) return;
    this.running = true;
    const { fn, resolve, reject } = this.queue.shift();
    try {
      const res = await fn();
      resolve(res);
    } catch (err) {
      reject(err);
    } finally {
      this.running = false;
      this.processNext();
    }
  }
}

const renderQueue = new RenderQueue();

function createEphemeralSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 2 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    expires
  );
  return token;
}

function destroyEphemeralSession(token) {
  if (!token) return;
  try {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  } catch (err) {
    console.error("Failed to delete ephemeral session:", err);
  }
}

function slugify(text) {
  return String(text || "")
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Render Route 66 Analytics Report PDF via Puppeteer
 * @param {Object} options
 * @param {number} options.userId
 * @param {"long"|"shorts"} options.type
 * @param {string} [options.sponsor]
 * @returns {Promise<{ pdf: Buffer, filename: string }>}
 */
async function generateRoute66Pdf({ userId, type = "long", sponsor = "" }) {
  return renderQueue.enqueue(async () => {
    let token = null;
    let browser = null;

    try {
      token = createEphemeralSession(userId);
      const manual = mediaKit.getManualData();
      const contactEmail = manual?.contact_details?.email || "partnerships@theelectricduo.com";

      const port = process.env.PORT || 3000;
      const params = new URLSearchParams();
      params.set("type", type === "shorts" ? "shorts" : "long");
      params.set("theme", "light");
      if (sponsor && sponsor.trim()) {
        params.set("sponsor", sponsor.trim());
      }

      const targetUrl = `http://127.0.0.1:${port}/route66-reports/print?${params.toString()}`;

      const launchOpts = {
        headless: "new",
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--font-render-hinting=none",
        ],
        timeout: 30000,
      };
      const sysChrome = findSystemChromePath();
      if (sysChrome) {
        launchOpts.executablePath = sysChrome;
      }

      try {
        browser = await puppeteer.launch(launchOpts);
      } catch (launchErr) {
        const msg = String(launchErr?.message || "");
        if (msg.includes("cannot open shared object file") || msg.includes("Code: 127") || msg.includes("libatk")) {
          const wrapped = new Error(
            "Server Chromium is missing OS shared libraries (e.g. libatk-1.0.so.0). Using browser Print-to-PDF fallback."
          );
          wrapped.code = "MISSING_CHROME_DEPS";
          throw wrapped;
        }
        throw launchErr;
      }

      const page = await browser.newPage();
      await page.setViewport({ width: 900, height: 1100, deviceScaleFactor: 2 });

      await page.setCookie({
        name: "sid",
        value: token,
        domain: "127.0.0.1",
        path: "/",
        httpOnly: true,
      });

      await page.emulateMediaType("screen");

      await page.goto(targetUrl, {
        waitUntil: "networkidle0",
        timeout: 45000,
      });

      // Wait for report data to finish loading in React
      await page.waitForSelector("[data-route66-print-ready='true']", { timeout: 30000 });

      await page.evaluate(async () => {
        if (document.fonts) {
          await document.fonts.ready;
        }
        await Promise.all(
          Array.from(document.images)
            .filter((i) => !i.complete)
            .map((i) => i.decode().catch(() => null))
        );
      });

      const seriesLabel = type === "shorts" ? "Route 66 Recharged Shorts" : "Route 66 Recharged Long-Form";
      const footerHtml = `
        <div style="font-size: 8pt; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #4A5A68; width: 100%; padding: 0 0.45in; display: flex; justify-content: space-between; align-items: center; box-sizing: border-box;">
          <span>The Electric Duo &middot; ${seriesLabel} &middot; ${contactEmail}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `;

      const pdf = await page.pdf({
        format: "letter",
        printBackground: true,
        margin: {
          top: "0.5in",
          bottom: "0.55in",
          left: "0.45in",
          right: "0.45in",
        },
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate: footerHtml,
      });

      const dateStr = new Date().toISOString().split("T")[0];
      const typeSlug = type === "shorts" ? "Shorts" : "Long-Form";
      const sponsorPart = sponsor && sponsor.trim() ? `-${slugify(sponsor)}` : "";
      const filename = `Electric-Duo-Route66-${typeSlug}-Report${sponsorPart}-${dateStr}.pdf`;

      return { pdf, filename };
    } finally {
      if (browser) {
        try {
          await browser.close();
        } catch (closeErr) {
          console.error("Failed to close Puppeteer browser:", closeErr);
        }
      }
      if (token) {
        destroyEphemeralSession(token);
      }
    }
  });
}

module.exports = {
  generateRoute66Pdf,
};
