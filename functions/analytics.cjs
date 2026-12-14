
require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

/* =====================================================
   MMI PORTFOLIO
   ADVANCED ANALYTICS BACKEND
   NETLIFY + SUPABASE
===================================================== */

/* =====================================================
   ALLOWED ANALYTICS EVENTS
===================================================== */

const ALLOWED_EVENTS = new Set([
    "page_view",
    "session_start",
    "resume_download",
    "ai_open",
    "ai_close",
    "project_click",
    "certificate_click",
    "contact_submit",
    "social_click",
    "section_view"
]);

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* =====================================================
   RESPONSE HELPER
===================================================== */

function respond(statusCode, data) {

    return {

        statusCode,

        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
        },

        body: JSON.stringify(data)

    };

}

/* =====================================================
   INPUT SANITIZATION
===================================================== */

function clean(value, maxLength = 200) {

    if (typeof value !== "string") {
        return "";
    }

    return value.trim().slice(0, maxLength);

}

function cleanDimension(value) {

    if (
        Number.isInteger(value) &&
        value > 0 &&
        value <= 20000
    ) {
        return value;
    }

    return null;

}

function cleanReferrer(value) {

    if (value === "Direct") {
        return "Direct";
    }

    try {

        const url = new URL(value);

        if (!["http:", "https:"].includes(url.protocol)) {
            return "Unknown";
        }

        return url.origin.slice(0, 300);

    } catch {

        return "Unknown";

    }

}

/* =====================================================
   DEVICE DETECTION
===================================================== */

function detectDevice(userAgent) {

    if (!userAgent) {
        return "Unknown";
    }

    if (
        /iPad|Tablet|PlayBook|Silk/i.test(userAgent) ||
        (
            /Android/i.test(userAgent) &&
            !/Mobile/i.test(userAgent)
        )
    ) {

        return "Tablet";

    }

    if (
        /Mobile|iPhone|iPod|Android|Windows Phone/i
            .test(userAgent)
    ) {

        return "Mobile";

    }

    return "Desktop";

}

/* =====================================================
   BROWSER DETECTION
===================================================== */

function detectBrowser(userAgent) {

    if (!userAgent) {
        return "Unknown";
    }

    if (/Edg|EdgiOS|EdgA/i.test(userAgent)) {

        return "Edge";

    }

    if (/OPR|Opera/i.test(userAgent)) {

        return "Opera";

    }

    if (/SamsungBrowser/i.test(userAgent)) {

        return "Samsung Internet";

    }

    if (/Firefox|FxiOS/i.test(userAgent)) {

        return "Firefox";

    }

    if (/Chrome|CriOS/i.test(userAgent)) {

        return "Chrome";

    }

    if (/Safari/i.test(userAgent)) {

        return "Safari";

    }

    if (/MSIE|Trident/i.test(userAgent)) {

        return "Internet Explorer";

    }

    return "Other";

}

/* =====================================================
   OPERATING SYSTEM DETECTION
===================================================== */

function detectOperatingSystem(userAgent) {

    if (!userAgent) {
        return "Unknown";
    }

    if (/Windows Phone/i.test(userAgent)) {

        return "Windows Phone";

    }

    if (/Android/i.test(userAgent)) {

        return "Android";

    }

    if (/iPhone|iPad|iPod/i.test(userAgent)) {

        return "iOS";

    }

    if (/CrOS/i.test(userAgent)) {

        return "ChromeOS";

    }

    if (/Windows/i.test(userAgent)) {

        return "Windows";

    }

    if (/Macintosh|Mac OS/i.test(userAgent)) {

        return "macOS";

    }

    if (/Linux/i.test(userAgent)) {

        return "Linux";

    }

    return "Other";

}

/* =====================================================
   COUNTRY DETECTION
===================================================== */

function detectCountry(headers) {

    try {

        const geoHeader = headers["x-nf-geo"];

        if (!geoHeader) {
            return "Unknown";
        }

        let geo;

        try {

            geo = JSON.parse(geoHeader);

        } catch {

            geo = JSON.parse(
                Buffer.from(
                    geoHeader,
                    "base64"
                ).toString("utf8")
            );

        }

        return clean(
            geo.country?.name ||
            geo.country?.code ||
            "Unknown",
            100
        ) || "Unknown";

    } catch {

        return "Unknown";

    }

}

/* =====================================================
   BASIC BOT DETECTION
===================================================== */

function isBot(userAgent) {

    return /bot|crawler|spider|slurp|headlesschrome|facebookexternalhit|bingpreview|python-requests|curl|wget/i
        .test(userAgent);

}

/* =====================================================
   MAIN NETLIFY FUNCTION
===================================================== */

exports.handler = async function (event) {

    /* Allow POST requests only */

    if (event.httpMethod !== "POST") {

        return respond(405, {

            success: false,

            error: "Method not allowed"

        });

    }

    try {

        /* =================================================
           VALIDATE REQUEST SIZE
        ================================================= */

        if ((event.body || "").length > 8192) {

            return respond(413, {

                success: false,

                error: "Request payload too large"

            });

        }

        /* =================================================
           PARSE REQUEST BODY
        ================================================= */

        let body;

        try {

            body = JSON.parse(
                event.body || "{}"
            );

        } catch {

            return respond(400, {

                success: false,

                error: "Invalid JSON request"

            });

        }

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {

            return respond(400, {

                success: false,

                error: "Invalid request body"

            });

        }

        /* =================================================
           VALIDATE ANALYTICS EVENT
        ================================================= */

        const visitorId = body.visitor_id;

        const sessionId = body.session_id;

        const eventType = body.event_type;

        if (
            typeof visitorId !== "string" ||
            !UUID_PATTERN.test(visitorId)
        ) {

            return respond(400, {

                success: false,

                error: "Invalid visitor ID"

            });

        }

        if (
            typeof sessionId !== "string" ||
            !UUID_PATTERN.test(sessionId)
        ) {

            return respond(400, {

                success: false,

                error: "Invalid session ID"

            });

        }

        if (!ALLOWED_EVENTS.has(eventType)) {

            return respond(400, {

                success: false,

                error: "Invalid analytics event type"

            });

        }

        /* =================================================
           NORMALIZE REQUEST HEADERS
        ================================================= */

        const headers = Object.fromEntries(

            Object.entries(event.headers || {})
                .map(([key, value]) => [
                    key.toLowerCase(),
                    value
                ])

        );

        const userAgent =
            headers["user-agent"] || "";

        /* =================================================
           RESPECT PRIVACY PREFERENCES
        ================================================= */

        if (
            headers["dnt"] === "1" ||
            headers["sec-gpc"] === "1"
        ) {

            return respond(200, {

                success: true,

                ignored: true,

                reason: "Privacy preference"

            });

        }

        /* =================================================
           IGNORE COMMON BOTS
        ================================================= */

        if (isBot(userAgent)) {

            return respond(200, {

                success: true,

                ignored: true,

                reason: "Bot traffic"

            });

        }

        /* =================================================
           EXCLUDE ADMIN DASHBOARD
        ================================================= */

        const pagePath =
            clean(body.page_path, 300) || "/";

        if (
            /\/admin(?:\.html)?\/?$/i.test(pagePath)
        ) {

            return respond(200, {

                success: true,

                ignored: true,

                reason: "Admin page excluded"

            });

        }

        /* =================================================
           SUPABASE ENVIRONMENT VARIABLES
        ================================================= */

        const supabaseUrl =
            process.env.SUPABASE_URL;

        const supabaseKey =
            process.env.SUPABASE_SECRET_KEY;

        if (!supabaseUrl || !supabaseKey) {

            console.error(
                "Analytics: Missing Supabase configuration"
            );

            return respond(500, {

                success: false,

                error: "Server configuration incomplete"

            });

        }

        /* =================================================
           CONNECT TO SUPABASE
        ================================================= */

        const supabase = createClient(

            supabaseUrl,

            supabaseKey,

            {

                auth: {

                    persistSession: false,

                    autoRefreshToken: false

                }

            }

        );

        /* =================================================
           DETECT VISITOR INFORMATION
        ================================================= */

        const deviceType =
            detectDevice(userAgent);

        const browser =
            detectBrowser(userAgent);

        const operatingSystem =
            detectOperatingSystem(userAgent);

        const country =
            detectCountry(headers);

        /* =================================================
           PREPARE ANALYTICS RECORD
        ================================================= */

        const analyticsRecord = {

            visitor_id: visitorId,

            session_id: sessionId,

            event_type: eventType,

            page_path: pagePath,

            page_title:
                clean(body.page_title, 200),

            referrer:
                cleanReferrer(body.referrer),

            device_type: deviceType,

            browser: browser,

            operating_system: operatingSystem,

            country: country,

            screen_width:
                cleanDimension(body.screen_width),

            screen_height:
                cleanDimension(body.screen_height),

            metadata: {

                label: clean(
                    body.metadata?.label,
                    150
                )

            },

            created_at:
                new Date().toISOString()

        };

        /* =================================================
           SAVE EVENT TO SUPABASE
        ================================================= */

        const { error } = await supabase

            .from("analytics_events")

            .insert(analyticsRecord);

        /* =================================================
           DATABASE ERROR HANDLING
        ================================================= */

        if (error) {

            console.error(
                "Analytics database error:",
                error
            );

            return respond(500, {

                success: false,

                error: "Unable to record analytics event"

            });

        }

        /* =================================================
           SUCCESS LOGS
        ================================================= */

        console.log(
            "Analytics recorded:",
            eventType
        );

        console.log(
            "Device:", deviceType,
            "| Browser:", browser,
            "| OS:", operatingSystem,
            "| Country:", country
        );

        /* =================================================
           SUCCESS RESPONSE
        ================================================= */

        return respond(200, {

            success: true,

            event: eventType,

            message: "Analytics event recorded successfully"

        });

    } catch (error) {

        /* =================================================
           GLOBAL ERROR HANDLING
        ================================================= */

        console.error(
            "Analytics function error:",
            error.message
        );

        return respond(500, {

            success: false,

            error: "Analytics request failed"

        });

    }

};
