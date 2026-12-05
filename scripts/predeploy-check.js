/**
 * predeploy-check.js — Empire Build Standards compliance check for flipmycase.com
 * Validates: ads.txt, robots.txt, llms.txt, legal pages, navigation, security headers
 * Exit code 1 on failure, 0 on pass.
 */

import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

let failures = 0;

function pass(msg) {
  console.log(`  ✅ ${msg}`);
}

function fail(msg) {
  console.error(`  ❌ ${msg}`);
  failures++;
}

function check(label, fn) {
  console.log(`\n🔍 ${label}`);
  fn();
}

// ---------------------------------------------------------------------------
// 1. ads.txt
// ---------------------------------------------------------------------------
check("ads.txt", () => {
  const p = resolve(ROOT, "public/ads.txt");
  if (!existsSync(p)) return fail("public/ads.txt missing");
  const content = readFileSync(p, "utf-8");
  if (content.includes("pub-7171402107622932")) {
    pass("Publisher ID present");
  } else {
    fail("Publisher ID pub-7171402107622932 not found in ads.txt");
  }
  if (/OWNERDOMAIN/i.test(content)) {
    pass("OWNERDOMAIN directive present");
  } else {
    fail("OWNERDOMAIN directive missing from ads.txt");
  }
  if (/^OWNERDOMAIN=flipmycase\.com\s*$/im.test(content)) {
    pass("OWNERDOMAIN identifies the site owner");
  } else {
    fail("OWNERDOMAIN must be flipmycase.com");
  }
  if (/^MANAGERDOMAIN=/im.test(content)) {
    fail("MANAGERDOMAIN must be omitted unless an external monetization manager is verified");
  } else {
    pass("No unverified MANAGERDOMAIN directive");
  }
});

// ---------------------------------------------------------------------------
// 2. robots.txt — AI crawlers, Meta allowed, no Bingbot crawl-delay
// ---------------------------------------------------------------------------
check("robots.txt", () => {
  const p = resolve(ROOT, "public/robots.txt");
  if (!existsSync(p)) return fail("public/robots.txt missing");
  const content = readFileSync(p, "utf-8");

  const requiredCrawlers = [
    "OAI-SearchBot",
    "ChatGPT-User",
    "Claude-SearchBot",
    "PerplexityBot",
    "Applebot-Extended",
    "DuckAssistBot",
    "Amazonbot",
    "Meta-WebIndexer",
  ];
  for (const crawler of requiredCrawlers) {
    if (content.includes(crawler)) {
      pass(`${crawler} rule present`);
    } else {
      fail(`${crawler} rule missing from robots.txt`);
    }
  }

  const blockedCrawlers = ["Bytespider"];
  for (const crawler of blockedCrawlers) {
    if (content.includes(crawler)) {
      pass(`${crawler} blocked`);
    } else {
      fail(`${crawler} not blocked in robots.txt`);
    }
  }

  // Meta-ExternalAgent allowed per the Dec 5, 2026 crawler ruling (mirrors MindCheck WS1, Dec 3, 2026).
  if (/User-agent:\s*Meta-ExternalAgent\s*\n\s*Allow:\s*\//.test(content)) {
    pass("Meta-ExternalAgent allowed");
  } else {
    fail("Meta-ExternalAgent not allowed in robots.txt");
  }

  // Crawl-delay removed per the Dec 5, 2026 crawler ruling: the Bing delay throttles discovery.
  if (/Crawl-delay/i.test(content)) {
    fail("Crawl-delay present in robots.txt (removed per Dec 5, 2026 crawler ruling)");
  } else {
    pass("No Crawl-delay (removed per Dec 5, 2026 crawler ruling)");
  }

  if (content.includes("sitemap.xml")) {
    pass("Sitemap reference present");
  } else {
    fail("Sitemap reference missing from robots.txt");
  }
});

// ---------------------------------------------------------------------------
// 3. llms.txt
// ---------------------------------------------------------------------------
check("llms.txt", () => {
  const p = resolve(ROOT, "public/llms.txt");
  if (!existsSync(p)) return fail("public/llms.txt missing");
  const content = readFileSync(p, "utf-8");
  if (content.length > 100) {
    pass("llms.txt present and has content");
  } else {
    fail("llms.txt exists but appears empty or too short");
  }
});

// ---------------------------------------------------------------------------
// 4. Legal and trust pages
// ---------------------------------------------------------------------------
check("Legal and trust pages", () => {
  const pages = ["privacy", "privacy-and-testing", "terms"];
  for (const page of pages) {
    const tsx = resolve(ROOT, `app/${page}/page.tsx`);
    const jsx = resolve(ROOT, `app/${page}/page.jsx`);
    if (existsSync(tsx) || existsSync(jsx)) {
      pass(`/${page} page exists`);
    } else {
      fail(`/${page} page missing (no app/${page}/page.tsx)`);
    }
  }
});

// ---------------------------------------------------------------------------
// 5. Navigation integrity
// ---------------------------------------------------------------------------
check("Navigation integrity", () => {
  const footerPath = resolve(ROOT, "components/layout/footer.tsx");
  if (!existsSync(footerPath)) return fail("components/layout/footer.tsx not found");
  const footer = readFileSync(footerPath, "utf-8");
  if (/https?:\/\//i.test(footer)) {
    fail("Footer must not contain a reciprocal portfolio-wide external link scheme");
  } else {
    pass("Footer contains only first-party navigation");
  }
  for (const route of ["/tools", "/about", "/contact", "/privacy", "/privacy-and-testing", "/terms", "/cookies", "/accessibility"]) {
    if (footer.includes(`href=\"${route}\"`)) {
      pass(`Footer links to ${route}`);
    } else {
      fail(`Footer is missing ${route}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 6. Security headers
// ---------------------------------------------------------------------------
check("Security headers", () => {
  // Check next.config.mjs or next.config.js
  let configContent = "";
  for (const name of ["next.config.mjs", "next.config.js", "next.config.ts"]) {
    const p = resolve(ROOT, name);
    if (existsSync(p)) {
      configContent = readFileSync(p, "utf-8");
      break;
    }
  }
  if (!configContent) return fail("No next.config file found");

  const requiredHeaders = [
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Content-Security-Policy",
  ];
  for (const header of requiredHeaders) {
    if (configContent.includes(header)) {
      pass(`${header} configured`);
    } else {
      fail(`${header} missing from next.config`);
    }
  }
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("\n" + "=".repeat(50));
if (failures > 0) {
  console.error(`\n💥 ${failures} check(s) FAILED — fix before deploying.\n`);
  process.exit(1);
} else {
  console.log("\n🎉 All predeploy checks passed.\n");
  process.exit(0);
}
