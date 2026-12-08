import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://pbtrkr.app",
  "https://www.pbtrkr.app",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
]);

function corsHeaders(origin: string | null) {
  const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://pbtrkr.app";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function respond(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8" }
  });
}

function clientIpFromRequest(req: Request): string | null {
  // Only trust headers supplied by the hosting/proxy layer. Never accept an IP from JSON.
  const forwarded = req.headers.get("x-forwarded-for");
  const candidates = [
    req.headers.get("cf-connecting-ip"),
    req.headers.get("x-real-ip"),
    forwarded ? forwarded.split(",")[0].trim() : null
  ];
  for (const raw of candidates) {
    const ip = raw?.trim();
    if (!ip || ip.length > 64 || /^(unknown|127\.0\.0\.1|::1)$/i.test(ip)) continue;
    // Reject values that are not plausible IPv4/IPv6 address strings.
    if (/^[0-9a-f:.]+$/i.test(ip) && ip.includes(".") || ip.includes(":")) return ip;
  }
  return null;
}

async function enrichIp(ip: string | null) {
  if (!ip) return { city: null, region: null, org: null };
  try {
    const response = await fetch("https://ipapi.co/" + encodeURIComponent(ip) + "/json/", {
      headers: { "Accept": "application/json", "User-Agent": "PBTRKR-VisitorAnalytics/1.0" },
      signal: AbortSignal.timeout(4000)
    });
    if (!response.ok) throw new Error("Geolocation provider returned HTTP " + response.status);
    const result = await response.json();
    if (result.error) throw new Error(result.reason || "Geolocation lookup failed");
    return {
      city: typeof result.city === "string" ? result.city.slice(0, 120) : null,
      region: typeof result.region === "string" ? result.region.slice(0, 120) : null,
      org: typeof result.org === "string" ? result.org.slice(0, 200) : null
    };
  } catch (error) {
    console.warn("IP enrichment failed; saving visit without location:", error);
    return { city: null, region: null, org: null };
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return respond({ ok: false, error: "Method not allowed." }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond({ ok: false, error: "Origin not allowed." }, 403, origin);

  try {
    const body = await req.json();
    const articleId = typeof body.news_article_id === "string" ? body.news_article_id : "";
    const deviceId = typeof body.device_id === "string" ? body.device_id.trim() : "";
    const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    if (!isUuid(articleId)) return respond({ ok: false, error: "A valid article ID is required." }, 400, origin);
    if (!isUuid(deviceId)) return respond({ ok: false, error: "A valid device ID is required." }, 400, origin);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase server configuration.");

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    // Only count visits to published News articles.
    const { data: article, error: articleError } = await admin
      .from("news_articles")
      .select("id")
      .eq("id", articleId)
      .eq("status", "published")
      .maybeSingle();
    if (articleError) throw articleError;
    if (!article) return respond({ ok: false, error: "Published article not found." }, 404, origin);

    const ip = clientIpFromRequest(req);
    const geo = await enrichIp(ip);
    const page = typeof body.page === "string" ? body.page.slice(0, 500) : "/news/article.html";
    const fullUrl = typeof body.full_url === "string" ? body.full_url.slice(0, 2000) : null;
    const query = typeof body.query === "string" ? body.query.slice(0, 1000) : null;
    const mode = typeof body.mode === "string" ? body.mode.slice(0, 80) : null;
    const userAgent = req.headers.get("user-agent")?.slice(0, 1000) ||
      (typeof body.userAgent === "string" ? body.userAgent.slice(0, 1000) : null);

    const { error: insertError } = await admin.from("visitors").insert([{
      device_id: deviceId,
      ip,
      city: geo.city,
      region: geo.region,
      org: geo.org,
      page,
      full_url: fullUrl,
      query,
      mode,
      time: new Date().toISOString(),
      userAgent,
      news_article_id: articleId
    }]);
    if (insertError) throw insertError;

    return respond({
      ok: true,
      ipCaptured: Boolean(ip),
      locationAvailable: Boolean(geo.city || geo.region || geo.org)
    }, 200, origin);
  } catch (error) {
    console.error("PBTRKR News visitor tracking error:", error);
    return respond({ ok: false, error: error instanceof Error ? error.message : "Visitor tracking failed." }, 500, origin);
  }
});