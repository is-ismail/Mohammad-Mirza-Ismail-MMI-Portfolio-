
/* =====================================================
   MMI PORTFOLIO
   ADVANCED VISITOR ANALYTICS ENGINE
===================================================== */

(() => {

    "use strict";

    /* Prevent duplicate initialization */

    if (window.MMIAnalytics) return;

    /* Exclude admin dashboard */

    if (/\/admin(?:\.html)?\/?$/i.test(location.pathname)) {
        return;
    }

    /* Respect browser privacy preferences */

    if (
        navigator.doNotTrack === "1" ||
        window.doNotTrack === "1" ||
        navigator.globalPrivacyControl === true
    ) {
        return;
    }

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const ENDPOINT = "/.netlify/functions/analytics";

    const VISITOR_KEY = "mmi_visitor_id";
    const SESSION_KEY = "mmi_session_id";
    const SESSION_TIME = "mmi_session_time";

    const SESSION_TIMEOUT = 30 * 60 * 1000;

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

    let visitorId;
    let sessionId;
    let newSession = false;

    /* =====================================================
       VISITOR AND SESSION IDENTIFICATION
    ===================================================== */

    try {

        visitorId = localStorage.getItem(VISITOR_KEY);

        if (!visitorId) {

            visitorId = crypto.randomUUID();

            localStorage.setItem(
                VISITOR_KEY,
                visitorId
            );

        }

        sessionId = sessionStorage.getItem(SESSION_KEY);

        const lastActivity = Number(
            sessionStorage.getItem(SESSION_TIME) || 0
        );

        if (
            !sessionId ||
            Date.now() - lastActivity > SESSION_TIMEOUT
        ) {

            sessionId = crypto.randomUUID();

            sessionStorage.setItem(
                SESSION_KEY,
                sessionId
            );

            newSession = true;

        }

        sessionStorage.setItem(
            SESSION_TIME,
            String(Date.now())
        );

    } catch (error) {

        console.warn(
            "MMI Analytics: Browser storage unavailable.",
            error.message
        );

        return;

    }

    /* =====================================================
       REFERRER DETECTION
    ===================================================== */

    function getReferrer() {

        try {

            return document.referrer
                ? new URL(document.referrer).origin
                : "Direct";

        } catch {

            return "Unknown";

        }

    }

    /* =====================================================
       CREATE ANALYTICS PAYLOAD
    ===================================================== */

    function createPayload(eventType, metadata = {}) {

        return {

            visitor_id: visitorId,

            session_id: sessionId,

            event_type: eventType,

            page_path: window.location.pathname,

            page_title: document.title,

            referrer: getReferrer(),

            screen_width: window.screen.width,

            screen_height: window.screen.height,

            metadata: {

                label: String(
                    metadata.label || ""
                ).slice(0, 150)

            }

        };

    }

    /* =====================================================
       SEND EVENT TO NETLIFY BACKEND
    ===================================================== */

    async function sendEvent(payload) {

        try {

            const response = await fetch(ENDPOINT, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload),

                keepalive: true

            });

            if (!response.ok) {

                console.warn(
                    "MMI Analytics: Event failed",
                    payload.event_type,
                    response.status
                );

                return false;

            }

            const result = await response.json();

            if (!result.success) {

                console.warn(
                    "MMI Analytics: Event not recorded",
                    payload.event_type
                );

                return false;

            }

            console.log(
                "MMI Analytics:",
                payload.event_type
            );

            return true;

        } catch (error) {

            console.warn(
                "MMI Analytics unavailable:",
                error.message
            );

            return false;

        }

    }

    /* =====================================================
       MAIN TRACKING FUNCTION
    ===================================================== */

    async function track(eventType, metadata = {}) {

        if (!ALLOWED_EVENTS.has(eventType)) {

            console.warn(
                "MMI Analytics: Invalid event type",
                eventType
            );

            return false;

        }

        try {

            const lastActivity = Number(
                sessionStorage.getItem(SESSION_TIME) || 0
            );

            const expired =
                Date.now() - lastActivity > SESSION_TIMEOUT;

            if (expired) {

                sessionId = crypto.randomUUID();

                sessionStorage.setItem(
                    SESSION_KEY,
                    sessionId
                );

            }

            sessionStorage.setItem(
                SESSION_TIME,
                String(Date.now())
            );

            if (expired && eventType !== "session_start") {

                await sendEvent(
                    createPayload("session_start")
                );

            }

            return await sendEvent(
                createPayload(eventType, metadata)
            );

        } catch (error) {

            console.warn(
                "MMI Analytics tracking error:",
                error.message
            );

            return false;

        }

    }

    /* =====================================================
       AUTOMATIC CLICK TRACKING
    ===================================================== */

    function setupClickTracking() {

        document.addEventListener("click", (event) => {

            if (!(event.target instanceof Element)) {
                return;
            }

            const target = event.target.closest(
                "[data-analytics], a"
            );

            if (!target) return;

            const label =
                target.dataset.analyticsLabel ||
                target.textContent.trim().slice(0, 100) ||
                "Unknown";

            const customEvent =
                target.dataset.analytics;

            const href =
                target.getAttribute("href") || "";

            /* Custom analytics events */

            if (
                customEvent &&
                ALLOWED_EVENTS.has(customEvent)
            ) {

                track(customEvent, {
                    label
                });

                return;

            }

            /* Resume download clicks */

            if (
                (
                    /resume|curriculum-vitae/i.test(href) ||
                    /resume|download cv/i.test(label)
                ) &&
                /\.pdf(?:$|[?#])/i.test(href)
            ) {

                track("resume_download", {

                    label: "Resume PDF"

                });

                return;

            }

            /* Social media and external profile clicks */

            if (
                /github\.com|linkedin\.com|instagram\.com|leetcode\.com|codechef\.com/i.test(href)
            ) {

                let platform = "Social Link";

                try {

                    const hostname = new URL(
                        href,
                        window.location.origin
                    ).hostname.toLowerCase();

                    if (hostname.includes("github.com")) {
                        platform = "GitHub";
                    }

                    else if (hostname.includes("linkedin.com")) {
                        platform = "LinkedIn";
                    }

                    else if (hostname.includes("instagram.com")) {
                        platform = "Instagram";
                    }

                    else if (hostname.includes("leetcode.com")) {
                        platform = "LeetCode";
                    }

                    else if (hostname.includes("codechef.com")) {
                        platform = "CodeChef";
                    }

                } catch {

                    platform = "Social Link";

                }

                track("social_click", {

                    label: platform

                });

            }

        });

    }

    /* =====================================================
       WEBSITE SECTION TRACKING
    ===================================================== */

    function setupSectionTracking() {

        if (!("IntersectionObserver" in window)) {
            return;
        }

        const viewedSections = new Set();

        const observer = new IntersectionObserver(

            (entries) => {

                entries.forEach((entry) => {

                    if (!entry.isIntersecting) return;

                    const section = entry.target;

                    const sectionName = section.id;

                    if (
                        !sectionName ||
                        viewedSections.has(sectionName)
                    ) {
                        return;
                    }

                    viewedSections.add(sectionName);

                    track("section_view", {

                        label: sectionName

                    });

                    observer.unobserve(section);

                });

            },

            {
                threshold: 0.25
            }

        );

        document.querySelectorAll("section[id]")
            .forEach((section) => {

                observer.observe(section);

            });

    }

    /* =====================================================
       PUBLIC ANALYTICS METHODS
    ===================================================== */

    window.MMIAnalytics = {

        track,

        getVisitorId: () => visitorId,

        getSessionId: () => sessionId,

        trackResumeDownload: () => {

            return track("resume_download", {

                label: "Resume Download"

            });

        },

        trackProject: (projectName) => {

            return track("project_click", {

                label: projectName || "Project"

            });

        },

        trackCertificate: (certificateName) => {

            return track("certificate_click", {

                label: certificateName || "Certificate"

            });

        },

        trackContact: () => {

            return track("contact_submit", {

                label: "Contact Form"

            });

        },

        trackAIOpen: () => {

            return track("ai_open", {

                label: "MMI Voice AI"

            });

        },

        trackAIClose: () => {

            return track("ai_close", {

                label: "MMI Voice AI"

            });

        },

        trackSocial: (platform) => {

            return track("social_click", {

                label: platform || "Social Link"

            });

        }

    };

    /* =====================================================
       INITIALIZE ANALYTICS
    ===================================================== */

    async function initializeAnalytics() {

        console.log(
            "MMI Analytics Engine initialized."
        );

        setupClickTracking();

        setupSectionTracking();

        if (newSession) {

            await track("session_start");

        }

        await track("page_view");

    }

    /* =====================================================
       START ANALYTICS
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(

            "DOMContentLoaded",

            initializeAnalytics,

            { once: true }

        );

    } else {

        initializeAnalytics();

    }

})();
