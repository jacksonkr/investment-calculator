// Updates the Google Play store listing from listing.json through the Google
// Play Developer API. Nothing goes live unless `--commit` is passed; without
// it the edit is validated against Play's rules and then discarded, so a dry
// run is safe.
//
//   PLAY_SERVICE_ACCOUNT=path/to/key.json node store/play/publish.mjs <command> [--commit]
//
// Commands:
//   status      show the live listing text and image counts
//   listing     push name, short and full description for the locale
//   graphics    replace icon, feature graphic and phone screenshots
//   all         listing + graphics
//
// PLAY_SERVICE_ACCOUNT defaults to ~/.config/google-play/service-account.json.
// Not reachable through this API, set them in Play Console by hand: category,
// tags, contact details, privacy policy URL, financial features declaration.
//
// One-time setup (owner): create a service account in Google Cloud, download
// its JSON key, then in Play Console > Users and permissions invite the
// account's email with "Manage store presence" on this app.

import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const listing = JSON.parse(readFileSync(join(HERE, "listing.json"), "utf8"));
const PKG = listing.packageName;
const LANG = listing.locale ?? "en-US";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`;
const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}`;

const [command, ...flags] = process.argv.slice(2);
const commit = flags.includes("--commit");
if (!["status", "listing", "graphics", "all"].includes(command)) {
  console.error("usage: node store/play/publish.mjs <status|listing|graphics|all> [--commit]");
  process.exit(64);
}

const keyPath = process.env.PLAY_SERVICE_ACCOUNT ?? join(homedir(), ".config", "google-play", "service-account.json");
let account;
try {
  account = JSON.parse(readFileSync(keyPath, "utf8"));
} catch {
  console.error(`No service account key at ${keyPath}. Set PLAY_SERVICE_ACCOUNT to the JSON key's path.`);
  process.exit(1);
}

// ---- Auth: service-account JWT exchanged for an access token -----------------

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const encode = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const body = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = sign("RSA-SHA256", Buffer.from(body), createPrivateKey(account.private_key)).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${signature}` }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`token: ${json.error}: ${json.error_description}`);
  return json.access_token;
}

const TOKEN = await accessToken();

async function api(method, url, body, contentType = "application/json") {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, ...(body ? { "Content-Type": contentType } : {}) },
    body: body ? (contentType === "application/json" ? JSON.stringify(body) : body) : undefined,
  });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message ?? res.statusText;
    const details = (json?.error?.details ?? []).map((d) => JSON.stringify(d)).join("\n  ");
    throw new Error(`${method} ${url.replace(API, "")} → ${res.status} ${msg}${details ? `\n  ${details}` : ""}`);
  }
  return json;
}

// ---- Edit lifecycle ---------------------------------------------------------

const edit = await api("POST", `${API}/edits`, {});
const E = `${API}/edits/${edit.id}`;
console.log(`edit ${edit.id} opened for ${PKG} (${commit ? "WILL COMMIT" : "dry run, will be discarded"})`);

try {
  if (command === "status") {
    const live = await api("GET", `${E}/listings/${LANG}`).catch((e) => ({ error: e.message }));
    console.log(JSON.stringify(live, null, 2));
    for (const type of ["icon", "featureGraphic", "phoneScreenshots"]) {
      const imgs = await api("GET", `${E}/listings/${LANG}/${type}`);
      console.log(`${type}: ${imgs?.images?.length ?? 0} image(s)`);
    }
  }

  if (command === "listing" || command === "all") {
    const body = {
      language: LANG,
      title: listing.name,
      shortDescription: listing.shortDescription,
      fullDescription: listing.fullDescription,
    };
    check(body.title.length <= 30, `title is ${body.title.length}/30 chars`);
    check(body.shortDescription.length <= 80, `shortDescription is ${body.shortDescription.length}/80 chars`);
    check(body.fullDescription.length <= 4000, `fullDescription is ${body.fullDescription.length}/4000 chars`);
    await api("PUT", `${E}/listings/${LANG}`, body);
    console.log(`listing ${LANG}: title, short (${body.shortDescription.length}) and full (${body.fullDescription.length}) description staged`);
  }

  if (command === "graphics" || command === "all") {
    const g = listing.graphics ?? {};
    const sets = [
      ["icon", [g.icon].filter(Boolean)],
      ["featureGraphic", [g.featureGraphic].filter(Boolean)],
      ["phoneScreenshots", g.phoneScreenshots ?? []],
    ];
    for (const [type, files] of sets) {
      if (!files.length) continue;
      await api("DELETE", `${E}/listings/${LANG}/${type}`);
      for (const file of files) {
        const path = join(HERE, "..", file);
        await api("POST", `${UPLOAD}/edits/${edit.id}/listings/${LANG}/${type}?uploadType=media`, readFileSync(path), "image/png");
      }
      console.log(`${type}: ${files.length} image(s) staged`);
    }
  }

  if (command !== "status") {
    await api("POST", `${E}:validate`);
    console.log("edit validated by Play");
    if (commit) {
      await api("POST", `${E}:commit`);
      console.log("edit committed: the listing is live (Play may take a few hours to show it)");
    } else {
      await api("DELETE", E);
      console.log("dry run complete, edit discarded. Re-run with --commit to apply.");
    }
  } else {
    await api("DELETE", E);
  }
} catch (e) {
  await api("DELETE", E).catch(() => {});
  console.error(e.message);
  process.exit(1);
}

function check(ok, msg) {
  if (!ok) throw new Error(msg);
}
