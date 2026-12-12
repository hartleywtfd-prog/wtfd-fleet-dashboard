// Worker adapter for the existing Cloudflare Pages Functions.
// Preserve the original API implementations while serving static files via ASSETS.
import { onRequestGet as active911 } from "../functions/api/active911.js";
import { onRequestGet as command_cad } from "../functions/api/command-cad.js";
import { onRequestGet as crewsense } from "../functions/api/crewsense.js";
import { onRequestGet as dashboard_compare } from "../functions/api/dashboard-compare.js";
import { onRequestGet as dashboard_v2 } from "../functions/api/dashboard-v2.js";
import { onRequestGet as dashboard } from "../functions/api/dashboard.js";
import { onRequestGet as readiness } from "../functions/api/readiness.js";
import { onRequestGet as sync } from "../functions/api/sync.js";

import { onRequestGet as accountability } from "../functions/api/accountability.js";

const getHandlers = {
  "/api/accountability": accountability,
  "/api/active911": active911,
  "/api/command-cad": command_cad,
  "/api/crewsense": crewsense,
  "/api/dashboard-compare": dashboard_compare,
  "/api/dashboard-v2": dashboard_v2,
  "/api/dashboard": dashboard,
  "/api/readiness": readiness,
  "/api/sync": sync
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const apiPath = url.pathname.replace(/\/+$/, "") || "/";
    if (apiPath.startsWith("/api/")) {
      const handler = getHandlers[apiPath];
      if (!handler) {
        return new Response(JSON.stringify({ error: "API route not found." }), {
          status: 404, headers: { "Content-Type": "application/json; charset=UTF-8" }
        });
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
      }
      // Existing functions expect Cloudflare Pages context-style properties.
      const response = await handler({ request, env, waitUntil: ctx.waitUntil.bind(ctx),
        passThroughOnException: () => {} });
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
    // Install metadata applies only to the live GPS entry URL; preserve other dashboard views.
    const asset = await env.ASSETS.fetch(request);
    if (request.method === "GET" && url.pathname === "/" && url.searchParams.get("liveGps") === "1" &&
        asset.ok && (asset.headers.get("Content-Type") || "").includes("text/html")) {
      const headers = new Headers(asset.headers);
      headers.set("Cache-Control", "no-store");
      headers.delete("ETag");
      headers.delete("Content-Length");
      const response = new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
      return new HTMLRewriter().on("head", {
        element(element) { element.append("<link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"/live-fleet-gps-apple-touch-icon.png\"><link rel=\"manifest\" href=\"/live-fleet-gps.webmanifest\"><meta name=\"apple-mobile-web-app-title\" content=\"Live Fleet GPS\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-status-bar-style\" content=\"default\">", { html: true }); }
      }).transform(response);
    }
    return asset;
  }
};

