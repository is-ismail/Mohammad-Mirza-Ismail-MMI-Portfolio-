import { createClient } from "@supabase/supabase-js";

import {
    setupCertificationAdmin
} from "./certifications-admin.js";

/* =========================================
   CONFIGURATION
========================================= */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

const supabaseKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY;

const ADMIN_UID = "1ab84ddb-13e0-42bc-8f69-8207d409ad73";

const $ = (id) => document.getElementById(id);

const loginScreen = $("loginScreen");
const dashboard = $("dashboard");
const loginForm = $("loginForm");
const loginButton = $("loginButton");
const loginStatus = $("loginStatus");

let messages = [];
let analyticsEvents = [];
let charts = {};

let sessionVersion = 0;
let analyticsRequest = 0;
let messageRequest = 0;
let adminActive = false;

const chartColors = [
    "#c5f36b",
    "#79a84b",
    "#60a5fa",
    "#fbbf24",
    "#a78bfa",
    "#f472b6",
    "#2dd4bf",
    "#fb923c"
];

const analyticsMetricIds = [
    "analyticsUniqueVisitors",
    "analyticsPageViews",
    "analyticsSessions",
    "analyticsTodayVisitors",
    "analyticsResumeDownloads",
    "analyticsAIOpens",
    "analyticsContactSubmissions",
    "analyticsProjectClicks",
    "engagementResume",
    "engagementProjects",
    "engagementCertificates",
    "engagementSocial",
    "engagementAI",
    "engagementContact"
];

const breakdownIds = [
    "deviceBreakdown",
    "browserBreakdown",
    "countryBreakdown",
    "osBreakdown",
    "trafficSources",
    "popularSections"
];

/* =========================================
   HELPERS
========================================= */

function setStatus(element, message, type = "") {

    element.textContent = message;
    element.className = `status ${type}`;

}

function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = String(text);
    }

    return element;

}

function formatDate(value) {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Unknown date";
    }

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });

}

function setMetric(id, value) {

    $(id).textContent =
        typeof value === "number"
            ? value.toLocaleString("en-IN")
            : value;

}

if (!supabaseUrl || !supabaseKey) {

    setStatus(
        loginStatus,
        "Missing Supabase frontend environment variables.",
        "error"
    );

    loginButton.disabled = true;

    throw new Error("Supabase configuration is incomplete.");

}

const supabase = createClient(
    supabaseUrl,
    supabaseKey
);

const certificationAdmin = setupCertificationAdmin(
    supabase,
    () => adminActive
);

/* =========================================
   AUTHENTICATION
========================================= */

function showLogin() {

    sessionVersion++;
    analyticsRequest++;
    messageRequest++;

    adminActive = false;

    messages = [];
    analyticsEvents = [];

    dashboard.classList.add("hidden");
    loginScreen.classList.remove("hidden");

    $("messageList").replaceChildren();
    $("recentMessages").replaceChildren();

    setMetric("totalMessages", "—");
    setMetric("unreadMessages", "—");
    setMetric("readMessages", "—");

    $("adminEmail").textContent = "—";

    setStatus($("dashboardStatus"), "");

    // RESET ANALYTICS

    resetAnalytics();

    // RESET CERTIFICATIONS

    certificationAdmin.reset();

    openSection("overview");

}

function showDashboard(user) {

    if (!user || user.id !== ADMIN_UID) {
        showLogin();
        return;
    }

    sessionVersion++;
    adminActive = true;

    loginScreen.classList.add("hidden");
    dashboard.classList.remove("hidden");

    $("adminEmail").textContent = user.email || "";

    openSection("overview");

}

async function initialize() {

    loginButton.disabled = true;

    try {

        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {

            showLogin();
            return;

        }

        if (data.user.id !== ADMIN_UID) {

            await supabase.auth.signOut();

            showLogin();

            return;

        }

        showDashboard(data.user);

        await loadMessages();

    } catch (error) {

        console.error("Initialization failed:", error);

        showLogin();

    } finally {

        loginButton.disabled = false;

    }

}

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = $("email").value.trim();
    const password = $("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";

    setStatus(loginStatus, "");

    try {

        const { data, error } =
            await supabase.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            throw error;
        }

        if (!data.user || data.user.id !== ADMIN_UID) {

            await supabase.auth.signOut();

            throw new Error(
                "Access denied. Administrator only."
            );

        }

        loginForm.reset();

        showDashboard(data.user);

        await loadMessages();

    } catch (error) {

        setStatus(
            loginStatus,
            error.message,
            "error"
        );

    } finally {

        loginButton.disabled = false;
        loginButton.textContent = "Sign In ↗";

    }

});

$("logoutButton").addEventListener("click", async () => {

    const { error } = await supabase.auth.signOut();

    if (error) {

        setStatus(
            $("dashboardStatus"),
            error.message,
            "error"
        );

        return;

    }

    showLogin();

    setStatus(
        loginStatus,
        "Signed out successfully.",
        "success"
    );

});

supabase.auth.onAuthStateChange((event) => {

    if (event === "SIGNED_OUT") {
        showLogin();
    }

});

/* =========================================
   NAVIGATION
========================================= */
/* =========================================
   NAVIGATION
========================================= */

function openSection(sectionId) {

    const section = $(sectionId);

    if (!section) return;

    document.querySelectorAll(".page-section")
        .forEach((item) => {
            item.classList.add("hidden");
        });

    document.querySelectorAll(".nav-item")
        .forEach((button) => {

            button.classList.toggle(
                "active",
                button.dataset.section === sectionId
            );

        });

    section.classList.remove("hidden");

    const titles = {

        overview: "Overview",
        messages: "Messages",
        analytics: "Visitor Analytics",
        certifications: "Certifications",
        ai: "Smallest.ai",
        settings: "Settings"

    };

    $("pageTitle").textContent = titles[sectionId];

    // LOAD VISITOR ANALYTICS

    if (sectionId === "analytics" && adminActive) {

        loadAnalytics();

    }

    // LOAD CERTIFICATIONS

    if (sectionId === "certifications" && adminActive) {

        certificationAdmin.load();

    }

}

/* =========================================
   SIDEBAR NAVIGATION LISTENERS
========================================= */

document.querySelectorAll(".nav-item")
    .forEach((button) => {

        button.addEventListener("click", () => {

            if (!adminActive) return;

            openSection(button.dataset.section);

        });

    });

/* =========================================
   VIEW ALL MESSAGES
========================================= */

$("viewAllMessages").addEventListener("click", () => {

    if (adminActive) {

        openSection("messages");

    }

});
/* =========================================
   LOAD CONTACT MESSAGES
========================================= */

async function loadMessages() {

    if (!adminActive) return;

    const version = sessionVersion;
    const request = ++messageRequest;

    const isCurrent = () =>
        adminActive &&
        version === sessionVersion &&
        request === messageRequest;

    setStatus(
        $("dashboardStatus"),
        "Loading messages..."
    );

    try {

        const allMessages = [];

        const pageSize = 500;

        let start = 0;

        while (true) {

            const { data, error } = await supabase
                .from("contact_messages")
                .select("*")
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(start, start + pageSize - 1);

            if (!isCurrent()) return;

            if (error) throw error;

            allMessages.push(...(data || []));

            if (!data || data.length < pageSize) break;

            start += pageSize;

        }

        messages = allMessages;

        updateStats();
        renderRecentMessages();
        renderMessages();

        setStatus($("dashboardStatus"), "");

    } catch (error) {

        if (!isCurrent()) return;

        console.error("Message loading failed:", error);

        setStatus(
            $("dashboardStatus"),
            "Unable to load messages: " + error.message,
            "error"
        );

    }

}

/* =========================================
   MESSAGE STATISTICS
========================================= */

function updateStats() {

    setMetric("totalMessages", messages.length);

    setMetric(
        "unreadMessages",
        messages.filter(
            message => message.status === "unread"
        ).length
    );

    setMetric(
        "readMessages",
        messages.filter(
            message => message.status === "read"
        ).length
    );

}

/* =========================================
   MESSAGE CARDS
========================================= */

function createMessageCard(message) {

    const isUnread = message.status === "unread";

    const card = createElement(
        "article",
        `message-card ${isUnread ? "unread" : ""}`
    );

    const top = createElement("div", "message-top");

    const sender = createElement("div");

    sender.append(

        createElement(
            "h3",
            "",
            message.name || "Unknown sender"
        ),

        createElement(
            "p",
            "message-email",
            message.email || ""
        ),

        createElement(
            "p",
            "message-date",
            formatDate(message.created_at)
        )

    );

    const badge = createElement(
        "span",
        `message-badge ${isUnread ? "unread" : ""}`,
        message.status || "unknown"
    );

    top.append(sender, badge);

    const subject = createElement(
        "p",
        "message-subject",
        message.subject || "No subject"
    );

    const body = createElement(
        "p",
        "message-body",
        message.message || ""
    );

    const actions = createElement(
        "div",
        "message-actions"
    );

    /* MARK READ / UNREAD */

    const readButton = createElement(
        "button",
        "action-btn",
        isUnread ? "Mark as Read" : "Mark as Unread"
    );

    readButton.addEventListener("click", async () => {

        readButton.disabled = true;

        try {

            await updateMessageStatus(
                message.id,
                isUnread ? "read" : "unread"
            );

        } finally {

            readButton.disabled = false;

        }

    });

    /* REPLY */

    const replyButton = createElement(
        "button",
        "action-btn",
        "Reply ↗"
    );

    replyButton.addEventListener("click", () => {

        if (!adminActive) return;

        const email = String(message.email || "");

        if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {

            alert("Invalid sender email.");
            return;

        }

        const replySubject = encodeURIComponent(
            "Re: " + (message.subject || "Portfolio enquiry")
        );

        const replyBody = encodeURIComponent(
            `Hi ${message.name || "there"},\n\n` +
            "Thank you for reaching out.\n\n" +
            "Regards,\nMirza Ismail"
        );

        window.location.href =
            `mailto:${encodeURIComponent(email)}` +
            `?subject=${replySubject}&body=${replyBody}`;

    });

    /* DELETE */

    const deleteButton = createElement(
        "button",
        "action-btn danger",
        "Delete"
    );

    deleteButton.addEventListener("click", async () => {

        deleteButton.disabled = true;

        try {

            await deleteMessage(message.id);

        } finally {

            deleteButton.disabled = false;

        }

    });

    actions.append(
        readButton,
        replyButton,
        deleteButton
    );

    card.append(
        top,
        subject,
        body,
        actions
    );

    return card;

}

/* =========================================
   RENDER MESSAGES
========================================= */

function renderList(container, items) {

    container.replaceChildren();

    if (!items.length) {

        container.append(
            createElement(
                "p",
                "empty-state",
                "No messages found."
            )
        );

        return;

    }

    items.forEach((message) => {

        container.append(
            createMessageCard(message)
        );

    });

}

function renderRecentMessages() {

    renderList(
        $("recentMessages"),
        messages.slice(0, 3)
    );

}

function renderMessages() {

    const search = $("searchMessages")
        .value.trim().toLowerCase();

    const filter = $("filterMessages").value;

    const filtered = messages.filter((message) => {

        const searchable = [
            message.name,
            message.email,
            message.subject,
            message.message
        ].join(" ").toLowerCase();

        const matchesSearch =
            searchable.includes(search);

        const matchesFilter =
            filter === "all" ||
            message.status === filter;

        return matchesSearch && matchesFilter;

    });

    renderList(
        $("messageList"),
        filtered
    );

}

/* =========================================
   UPDATE MESSAGE STATUS
========================================= */

async function updateMessageStatus(id, status) {

    if (!adminActive) return;

    try {

        const { error } = await supabase
            .from("contact_messages")
            .update({ status })
            .eq("id", id)
            .select("id")
            .single();

        if (error) throw error;

        await loadMessages();

    } catch (error) {

        alert(
            "Unable to update message: " +
            error.message
        );

    }

}

/* =========================================
   DELETE MESSAGE
========================================= */

async function deleteMessage(id) {

    if (!adminActive) return;

    const confirmed = window.confirm(
        "Permanently delete this message? " +
        "This cannot be undone."
    );

    if (!confirmed) return;

    try {

        const { error } = await supabase
            .from("contact_messages")
            .delete()
            .eq("id", id)
            .select("id")
            .single();

        if (error) throw error;

        await loadMessages();

    } catch (error) {

        alert(
            "Unable to delete message: " +
            error.message
        );

    }

}

/* =========================================
   ANALYTICS DATE HELPERS
========================================= */

function getDateKey(value) {

    const date = new Date(value);

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}

function getRangeStart(range) {

    if (range === "all") return null;

    const days = Number(range);

    const date = new Date();

    date.setHours(0, 0, 0, 0);

    date.setDate(
        date.getDate() - days + 1
    );

    return date;

}

function getEventLabel(event) {

    const label =
        event.metadata?.label ||
        event.metadata?.section ||
        event.page_path ||
        "Unknown";

    return String(label).slice(0, 250);

}

/* =========================================
   ANALYTICS CONNECTION STATUS
========================================= */

function setConnection(message, state = "") {

    $("analyticsConnectionStatus")
        .textContent = message;

    $("analyticsConnectionDot")
        .className = `connection-dot ${state}`;

}

function destroyCharts() {

    Object.values(charts).forEach((chart) => {

        chart.destroy();

    });

    charts = {};

}

function resetAnalytics() {

    destroyCharts();

    analyticsEvents = [];

    analyticsMetricIds.forEach(id => {

        setMetric(id, "—");

    });

    breakdownIds.forEach(id => {

        $(id).replaceChildren();

    });

    const activityBody = $("analyticsActivityBody");

    activityBody.replaceChildren();

    const row = createElement("tr");

    const cell = createElement(
        "td",
        "",
        "No activity loaded."
    );

    cell.colSpan = 6;

    row.append(cell);

    activityBody.append(row);

    $("exportAnalytics").disabled = true;

    $("refreshAnalytics").disabled = false;

    $("analyticsLastUpdated").textContent =
        "Not updated yet";

    setConnection("Awaiting connection");

    setStatus($("analyticsStatus"), "");

}

/* =========================================
   LOAD ANALYTICS FROM SUPABASE
========================================= */

async function loadAnalytics() {

    if (!adminActive) return;

    const version = sessionVersion;

    const request = ++analyticsRequest;

    const isCurrent = () =>
        adminActive &&
        sessionVersion === version &&
        analyticsRequest === request;

    const refreshButton = $("refreshAnalytics");

    const range = $("analyticsDateRange").value;

    const rangeStart = getRangeStart(range);

    const snapshot = new Date().toISOString();

    resetAnalytics();

    refreshButton.disabled = true;

    refreshButton.textContent = "Loading...";

    setConnection("Connecting to Supabase...");

    setStatus(
        $("analyticsStatus"),
        "Loading portfolio analytics..."
    );

    try {

        const allEvents = [];

        const pageSize = 500;

        const maxEvents = 20000;

        let start = 0;

        while (start < maxEvents) {

            let query = supabase
                .from("analytics_events")
                .select(`
                    id,
                    visitor_id,
                    session_id,
                    event_type,
                    page_path,
                    page_title,
                    referrer,
                    device_type,
                    browser,
                    operating_system,
                    country,
                    metadata,
                    created_at
                `)
                .lte("created_at", snapshot)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false });

            if (rangeStart) {

                query = query.gte(
                    "created_at",
                    rangeStart.toISOString()
                );

            }

            const { data, error } = await query
                .range(start, start + pageSize - 1);

            if (!isCurrent()) return;

            if (error) throw error;

            allEvents.push(...(data || []));

            if (!data || data.length < pageSize) break;

            start += pageSize;

        }

        analyticsEvents = allEvents;

        renderAnalytics(
            analyticsEvents,
            range
        );

        setConnection(
            "Supabase connected",
            "connected"
        );

        $("analyticsLastUpdated").textContent =
            "Updated: " + formatDate(new Date());

        $("exportAnalytics").disabled =
            analyticsEvents.length === 0;

        if (analyticsEvents.length >= maxEvents) {

            setStatus(
                $("analyticsStatus"),
                "Showing up to the latest 20,000 events. " +
                "Use a shorter date range for complete results."
            );

        } else if (!analyticsEvents.length) {

            setStatus(
                $("analyticsStatus"),
                "No analytics events in this date range. " +
                "Visit your portfolio to generate activity."
            );

        } else if (!window.Chart) {

            setStatus(
                $("analyticsStatus"),
                "Analytics loaded, but Chart.js could not load. " +
                "Your statistics and tables are still available."
            );

        } else {

            setStatus(
                $("analyticsStatus"),
                ""
            );

        }

    } catch (error) {

        if (!isCurrent()) return;

        console.error("Analytics error:", error);

        resetAnalytics();

        setConnection(
            "Analytics connection failed",
            "error"
        );

        setStatus(
            $("analyticsStatus"),
            "Unable to load analytics: " +
            error.message,
            "error"
        );

    } finally {

        if (isCurrent()) {

            refreshButton.disabled = false;

            refreshButton.textContent = "Refresh ↻";

        }

    }

}

/* =========================================
   ANALYTICS CALCULATIONS
========================================= */

function countEvents(events, eventType) {

    return events.filter(
        event => event.event_type === eventType
    ).length;

}

function countUnique(events, field) {

    return new Set(
        events
            .map(event => event[field])
            .filter(Boolean)
    ).size;

}

function groupBy(events, getValue) {

    const counts = new Map();

    events.forEach((event) => {

        const value = String(
            getValue(event) || "Unknown"
        );

        counts.set(
            value,
            (counts.get(value) || 0) + 1
        );

    });

    return [...counts.entries()]
        .map(([label, count]) => ({
            label,
            count
        }))
        .sort((a, b) => b.count - a.count);

}

/* =========================================
   RENDER ANALYTICS
========================================= */

function renderAnalytics(events, range) {

    const pageViews = events.filter(
        event => event.event_type === "page_view"
    );

    const today = getDateKey(new Date());

    const todayViews = pageViews.filter(
        event => getDateKey(event.created_at) === today
    );

    const uniqueVisitors = countUnique(
        pageViews,
        "visitor_id"
    );

    const sessions = countUnique(
        events,
        "session_id"
    );

    const todayVisitors = countUnique(
        todayViews,
        "visitor_id"
    );

    const resumeDownloads = countEvents(
        events,
        "resume_download"
    );

    const aiOpens = countEvents(
        events,
        "ai_open"
    );

    const contactSubmissions = countEvents(
        events,
        "contact_submit"
    );

    const projectClicks = countEvents(
        events,
        "project_click"
    );

    const certificateClicks = countEvents(
        events,
        "certificate_click"
    );

    const socialClicks = countEvents(
        events,
        "social_click"
    );

    /* KEY METRICS */

    setMetric(
        "analyticsUniqueVisitors",
        uniqueVisitors
    );

    setMetric(
        "analyticsPageViews",
        pageViews.length
    );

    setMetric(
        "analyticsSessions",
        sessions
    );

    setMetric(
        "analyticsTodayVisitors",
        todayVisitors
    );

    setMetric(
        "analyticsResumeDownloads",
        resumeDownloads
    );

    setMetric(
        "analyticsAIOpens",
        aiOpens
    );

    setMetric(
        "analyticsContactSubmissions",
        contactSubmissions
    );

    setMetric(
        "analyticsProjectClicks",
        projectClicks
    );

    /* ENGAGEMENT METRICS */

    setMetric("engagementResume", resumeDownloads);

    setMetric("engagementProjects", projectClicks);

    setMetric("engagementCertificates", certificateClicks);

    setMetric("engagementSocial", socialClicks);

    setMetric("engagementAI", aiOpens);

    setMetric("engagementContact", contactSubmissions);

    /* DEVICE & BROWSER DATA */

    const devices = groupBy(
        pageViews,
        event => event.device_type
    );

    const browsers = groupBy(
        pageViews,
        event => event.browser
    );

    const countries = groupBy(
        pageViews,
        event => event.country
    );

    const operatingSystems = groupBy(
        pageViews,
        event => event.operating_system
    );

    const sources = groupBy(
        pageViews,
        event => getTrafficSource(event.referrer)
    );

    const sectionEvents = events.filter(
        event => event.event_type === "section_view"
    );

    const sections = groupBy(
        sectionEvents,
        event => getEventLabel(event)
    );

    /* BREAKDOWNS */

    renderBreakdown("deviceBreakdown", devices);

    renderBreakdown("browserBreakdown", browsers);

    renderBreakdown("countryBreakdown", countries);

    renderBreakdown("osBreakdown", operatingSystems);

    renderBreakdown("trafficSources", sources);

    renderBreakdown("popularSections", sections);

    /* CHARTS */

    if (window.Chart) {

        renderTrafficChart(pageViews, range);

        renderDoughnutChart(
            "deviceChart",
            devices
        );

        renderDoughnutChart(
            "browserChart",
            browsers
        );

        renderEngagementChart([

            resumeDownloads,
            projectClicks,
            certificateClicks,
            socialClicks,
            aiOpens,
            contactSubmissions

        ]);

    }

    /* RECENT ACTIVITY */

    renderActivityTable(
        events.slice(0, 50)
    );

}

/* =========================================
   TRAFFIC SOURCE CLASSIFICATION
========================================= */

function getTrafficSource(referrer) {

    if (!referrer) {

        return "Direct / Unknown";

    }

    try {

        const url = new URL(referrer);

        if (url.origin === window.location.origin) {

            return "Internal";

        }

        const hostname = url.hostname
            .toLowerCase()
            .replace(/^www\./, "");

        if (
            hostname === "google.com" ||
            hostname === "google.co.in"
        ) {
            return "Google";
        }

        if (
            hostname === "linkedin.com" ||
            hostname.endsWith(".linkedin.com")
        ) {
            return "LinkedIn";
        }

        if (
            hostname === "github.com" ||
            hostname.endsWith(".github.com")
        ) {
            return "GitHub";
        }

        if (
            hostname === "instagram.com" ||
            hostname.endsWith(".instagram.com")
        ) {
            return "Instagram";
        }

        if (
            hostname === "facebook.com" ||
            hostname.endsWith(".facebook.com")
        ) {
            return "Facebook";
        }

        if (
            hostname === "twitter.com" ||
            hostname === "x.com" ||
            hostname === "t.co"
        ) {
            return "X / Twitter";
        }

        return hostname;

    } catch {

        return "Unknown";

    }

}

/* =========================================
   BREAKDOWN COMPONENTS
========================================= */

function renderBreakdown(id, items) {

    const container = $(id);

    container.replaceChildren();

    if (!items.length) {

        container.append(
            createElement(
                "p",
                "empty-state",
                "No data available."
            )
        );

        return;

    }

    const total = items.reduce(
        (sum, item) => sum + item.count,
        0
    );

    items.slice(0, 10).forEach((item) => {

        const percentage = total
            ? (item.count / total) * 100
            : 0;

        const row = createElement(
            "div",
            "breakdown-row"
        );

        const label = createElement(
            "div",
            "breakdown-label"
        );

        label.append(

            createElement(
                "span",
                "",
                item.label
            ),

            createElement(
                "span",
                "",
                `${item.count.toLocaleString("en-IN")} ` +
                `(${percentage.toFixed(1)}%)`
            )

        );

        const track = createElement(
            "div",
            "breakdown-track"
        );

        const fill = createElement(
            "div",
            "breakdown-fill"
        );

        fill.style.width = `${percentage}%`;

        track.append(fill);

        row.append(label, track);

        container.append(row);

    });

}

/* =========================================
   CHART CONFIGURATION
========================================= */

function createChart(id, configuration) {

    if (!window.Chart) return;

    const canvas = $(id);

    if (!canvas) return;

    if (charts[id]) {

        charts[id].destroy();

    }

    charts[id] = new window.Chart(
        canvas,
        configuration
    );

}

function getCartesianOptions() {

    return {

        responsive: true,

        maintainAspectRatio: false,

        animation: window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
            ? false
            : { duration: 400 },

        plugins: {

            legend: {

                labels: {

                    color: "#b6c0b1",

                    usePointStyle: true,

                    padding: 16,

                    font: {
                        family: "DM Sans",
                        size: 11
                    }

                }

            },

            tooltip: {

                backgroundColor: "#1c231a",

                titleColor: "#f2f5ef",

                bodyColor: "#f2f5ef",

                borderColor: "#414b35",

                borderWidth: 1,

                padding: 12,

                displayColors: true

            }

        },

        scales: {

            x: {

                grid: {
                    display: false
                },

                border: {
                    color: "#2b3428"
                },

                ticks: {

                    color: "#929b8d",

                    maxRotation: 0,

                    autoSkip: true,

                    maxTicksLimit: 10,

                    font: {
                        size: 10
                    }

                }

            },

            y: {

                beginAtZero: true,

                grid: {
                    color: "#2b3428"
                },

                border: {
                    display: false
                },

                ticks: {

                    color: "#929b8d",

                    precision: 0,

                    font: {
                        size: 10
                    }

                }

            }

        }

    };

}

/* =========================================
   DAILY TRAFFIC LINE CHART
========================================= */

function renderTrafficChart(pageViews, range) {

    /*
        The daily chart displays a maximum of
        90 days. All-time statistics still use
        the full fetched dataset.
    */

    const days = range === "all"
        ? 90
        : Number(range);

    const start = getRangeStart(String(days));

    const labels = [];
    const grouped = new Map();

    const subtitle = $("trafficChart")
        .closest(".analytics-panel")
        .querySelector(".analytics-subtitle");

    subtitle.textContent = range === "all"
        ? "Daily visitors and page views · Last 90 days"
        : "Daily visitors and page views";

    for (let i = 0; i < days; i++) {

        const date = new Date(start);

        date.setDate(start.getDate() + i);

        const key = getDateKey(date);

        labels.push(
            date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short"
            })
        );

        grouped.set(key, {
            views: 0,
            visitors: new Set()
        });

    }

    pageViews.forEach((event) => {

        const key = getDateKey(event.created_at);

        const day = grouped.get(key);

        if (!day) return;

        day.views++;

        if (event.visitor_id) {

            day.visitors.add(event.visitor_id);

        }

    });

    const chartData = [...grouped.values()];

    const options = getCartesianOptions();

    options.interaction = {

        mode: "index",

        intersect: false

    };

    createChart("trafficChart", {

        type: "line",

        data: {

            labels,

            datasets: [

                {

                    label: "Page Views",

                    data: chartData.map(day => day.views),

                    borderColor: "#c5f36b",

                    backgroundColor: "rgba(197, 243, 107, 0.10)",

                    fill: true,

                    tension: 0.35,

                    borderWidth: 2,

                    pointRadius: days <= 7 ? 3 : 0,

                    pointHoverRadius: 5

                },

                {

                    label: "Unique Visitors",

                    data: chartData.map(
                        day => day.visitors.size
                    ),

                    borderColor: "#60a5fa",

                    backgroundColor: "#60a5fa",

                    tension: 0.35,

                    borderWidth: 2,

                    pointRadius: days <= 7 ? 3 : 0,

                    pointHoverRadius: 5

                }

            ]

        },

        options

    });

}

/* =========================================
   DEVICE & BROWSER DOUGHNUT CHARTS
========================================= */

function renderDoughnutChart(id, items) {

    const chartItems = items.slice(0, 7);

    const remaining = items.slice(7).reduce(
        (sum, item) => sum + item.count,
        0
    );

    if (remaining) {

        chartItems.push({

            label: "Other",

            count: remaining

        });

    }

    createChart(id, {

        type: "doughnut",

        data: {

            labels: chartItems.map(
                item => item.label
            ),

            datasets: [

                {

                    data: chartItems.map(
                        item => item.count
                    ),

                    backgroundColor: chartColors,

                    borderColor: "#151a14",

                    borderWidth: 3,

                    hoverOffset: 5

                }

            ]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            cutout: "72%",

            animation: window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches
                ? false
                : { duration: 400 },

            plugins: {

                legend: {

                    position: "bottom",

                    labels: {

                        color: "#b6c0b1",

                        usePointStyle: true,

                        boxWidth: 8,

                        padding: 15,

                        font: {
                            size: 11
                        }

                    }

                },

                tooltip: {

                    backgroundColor: "#1c231a",

                    padding: 12,

                    callbacks: {

                        label(context) {

                            const total = context.dataset.data
                                .reduce((a, b) => a + b, 0);

                            const percentage = total
                                ? (context.raw / total) * 100
                                : 0;

                            return `${context.label}: ` +
                                `${context.raw} ` +
                                `(${percentage.toFixed(1)}%)`;

                        }

                    }

                }

            }

        }

    });

}

/* =========================================
   ENGAGEMENT BAR CHART
========================================= */

function renderEngagementChart(values) {

    const options = getCartesianOptions();

    options.plugins.legend.display = false;

    options.scales.x.ticks.autoSkip = false;

    createChart("engagementChart", {

        type: "bar",

        data: {

            labels: [

                "Resume",
                "Projects",
                "Certificates",
                "Social",
                "Voice AI",
                "Contact"

            ],

            datasets: [

                {

                    label: "Interactions",

                    data: values,

                    backgroundColor: [

                        "#c5f36b",
                        "#79a84b",
                        "#60a5fa",
                        "#a78bfa",
                        "#2dd4bf",
                        "#fbbf24"

                    ],

                    borderRadius: 6,

                    maxBarThickness: 42

                }

            ]

        },

        options

    });

}

/* =========================================
   RECENT VISITOR ACTIVITY
========================================= */

const eventNames = {

    page_view: "Page View",

    session_start: "Session Started",

    resume_download: "Resume Download",

    ai_open: "Voice AI Opened",

    ai_close: "Voice AI Closed",

    project_click: "Project Click",

    certificate_click: "Certificate Click",

    contact_submit: "Contact Submitted",

    social_click: "Social Link Click",

    section_view: "Section Viewed"

};

function renderActivityTable(events) {

    const tbody = $("analyticsActivityBody");

    tbody.replaceChildren();

    if (!events.length) {

        const row = createElement("tr");

        const cell = createElement(
            "td",
            "",
            "No visitor activity available."
        );

        cell.colSpan = 6;

        row.append(cell);

        tbody.append(row);

        return;

    }

    events.forEach((event) => {

        const row = createElement("tr");

        const values = [

            eventNames[event.event_type] ||
                event.event_type,

            getEventLabel(event),

            event.device_type || "Unknown",

            event.browser || "Unknown",

            event.country || "Unknown",

            formatDate(event.created_at)

        ];

        values.forEach((value) => {

            row.append(
                createElement("td", "", value)
            );

        });

        tbody.append(row);

    });

}

/* =========================================
   EXPORT ANALYTICS AS CSV
========================================= */

function escapeCSV(value) {

    let text = String(value ?? "");

    /*
        Prevent spreadsheet formula execution
        when opening exported visitor data.
    */

    if (/^[\s\uFEFF]*[=+\-@]/.test(text) ||
        /^[\t\r\n]/.test(text)) {

        text = "'" + text;

    }

    return `"${text.replace(/"/g, '""')}"`;

}

function exportAnalytics() {

    if (!adminActive || !analyticsEvents.length) {

        return;

    }

    const headers = [

        "Event",
        "Details",
        "Page",
        "Device",
        "Browser",
        "Operating System",
        "Country",
        "Created At"

    ];

    const rows = analyticsEvents.map((event) => [

        event.event_type,

        getEventLabel(event),

        event.page_path || "",

        event.device_type || "",

        event.browser || "",

        event.operating_system || "",

        event.country || "",

        event.created_at || ""

    ]);

    const csv = [

        headers.map(escapeCSV).join(","),

        ...rows.map(row =>
            row.map(escapeCSV).join(",")
        )

    ].join("\r\n");

    const blob = new Blob(

        ["\uFEFF", csv],

        {
            type: "text/csv;charset=utf-8;"
        }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        `MMI-Analytics-${getDateKey(new Date())}.csv`;

    document.body.append(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);

}

/* =========================================
   EVENT LISTENERS
========================================= */

$("searchMessages").addEventListener(
    "input",
    renderMessages
);

$("filterMessages").addEventListener(
    "change",
    renderMessages
);

$("refreshMessages").addEventListener(
    "click",
    loadMessages
);

$("refreshAnalytics").addEventListener(
    "click",
    loadAnalytics
);

$("analyticsDateRange").addEventListener(
    "change",
    loadAnalytics
);

$("exportAnalytics").addEventListener(
    "click",
    exportAnalytics
);

/* =========================================
   START APPLICATION
========================================= */

initialize();