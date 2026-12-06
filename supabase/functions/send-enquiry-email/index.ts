import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapePlainText(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").trim();
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  // Supabase exposes legacy service-role env vars and, on newer projects,
  // a JSON map of secret API keys. The secret key is used only in this server function.
  let secretKeyMap: Record<string, string> = {};
  try {
    secretKeyMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  } catch {
    secretKeyMap = {};
  }
  const serviceRoleKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || secretKeyMap.default;
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const recipient = Deno.env.get("ENQUIRY_TO_EMAIL");
  const sender = Deno.env.get("ENQUIRY_FROM_EMAIL");

  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !recipient || !sender) {
    return jsonResponse({ error: "Email notifications are not configured on the server yet." }, 503);
  }

  let body: { enquiryId?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }

  const enquiryId = typeof body.enquiryId === "string" ? body.enquiryId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(enquiryId)) {
    return jsonResponse({ error: "Invalid enquiry reference." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: enquiry, error: enquiryError } = await admin
    .from("enquiries")
    .select("id, name, email, service, budget, details, created_at")
    .eq("id", enquiryId)
    .maybeSingle();

  if (enquiryError || !enquiry) {
    return jsonResponse({ error: "Enquiry not found." }, 404);
  }

  // Re-check critical fields server-side instead of trusting browser validation.
  if (
    typeof enquiry.email !== "string" ||
    enquiry.email.length > 254 ||
    !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(enquiry.email) ||
    typeof enquiry.name !== "string" ||
    typeof enquiry.service !== "string" ||
    typeof enquiry.details !== "string" ||
    enquiry.details.length > 5000
  ) {
    return jsonResponse({ error: "The enquiry contains invalid contact details." }, 400);
  }

  const { data: prior } = await admin
    .from("enquiry_email_notifications")
    .select("status")
    .eq("enquiry_id", enquiryId)
    .maybeSingle();

  if (prior?.status === "sent") {
    return jsonResponse({ ok: true, alreadySent: true });
  }

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || forwardedFor
    || "unknown";
  const ipHash = await sha256(clientIp);
  const emailHash = await sha256(enquiry.email.trim().toLowerCase());

  const { data: withinLimit, error: limitError } = await admin.rpc(
    "claim_enquiry_email_rate_limit",
    { p_ip_hash: ipHash, p_email_hash: emailHash },
  );

  if (limitError) {
    console.error("Rate-limit check failed:", limitError.message);
    return jsonResponse({ error: "Could not process this enquiry notification safely." }, 500);
  }

  if (!withinLimit) {
    return jsonResponse({ error: "Email notification limit reached. The enquiry is saved; please contact the studio directly." }, 429);
  }

  const { data: claimed, error: claimError } = await admin.rpc(
    "claim_enquiry_email_delivery",
    { p_enquiry_id: enquiryId },
  );

  if (claimError) {
    console.error("Notification claim failed:", claimError.message);
    return jsonResponse({ error: "Could not claim this notification." }, 500);
  }

  if (!claimed) {
    return jsonResponse({ ok: true, alreadyProcessing: true });
  }

  const safeName = escapePlainText(enquiry.name);
  const safeEmail = escapePlainText(enquiry.email);
  const safeService = escapePlainText(enquiry.service);
  const safeBudget = escapePlainText(enquiry.budget || "Not specified");
  const text = [
    "New Nexora Studios project enquiry",
    "",
    "Name: " + safeName,
    "Email: " + safeEmail,
    "Service: " + safeService,
    "Budget: " + safeBudget,
    "",
    "Project details:",
    enquiry.details,
    "",
    "Enquiry reference: " + enquiry.id,
  ].join("\n");

  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + resendApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: safeEmail,
        subject: "New Nexora Studios enquiry: " + safeService,
        text,
      }),
    });
  } catch (error) {
    await admin.from("enquiry_email_notifications").update({
      status: "failed",
      last_error: "Email provider connection failed.",
      updated_at: new Date().toISOString(),
    }).eq("enquiry_id", enquiryId);
    console.error("Email provider request failed:", error);
    return jsonResponse({ error: "The enquiry was saved, but the email provider could not be reached." }, 502);
  }

  const providerBody = await providerResponse.json().catch(() => ({}));

  if (!providerResponse.ok) {
    await admin.from("enquiry_email_notifications").update({
      status: "failed",
      last_error: "Email provider returned HTTP " + providerResponse.status,
      updated_at: new Date().toISOString(),
    }).eq("enquiry_id", enquiryId);
    console.error("Resend rejected the notification:", providerBody);
    return jsonResponse({ error: "The enquiry was saved, but email delivery was rejected by the provider." }, 502);
  }

  await admin.from("enquiry_email_notifications").update({
    status: "sent",
    provider_message_id: typeof providerBody.id === "string" ? providerBody.id : null,
    sent_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    last_error: null,
  }).eq("enquiry_id", enquiryId);

  return jsonResponse({ ok: true });
});
