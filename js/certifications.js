import { supabase } from "./supabase.js";


/* =========================================
   CREATE HTML ELEMENT
========================================= */

function createElement(tag, className, content) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (content !== undefined && content !== null) {
        element.textContent = content;
    }

    return element;
}


/* =========================================
   VALIDATE CREDENTIAL LINKS
========================================= */

function getSafeUrl(value) {

    if (!value) return null;

    try {

        const url = new URL(value, window.location.href);

        if (url.protocol === "https:") {
            return url.href;
        }

        if (
            url.protocol === "http:" &&
            url.origin === window.location.origin
        ) {
            return url.href;
        }

    } catch {
        return null;
    }

    return null;
}


/* =========================================
   CREATE CERTIFICATION CARD
========================================= */

function createCertificationCard(cert) {

    const card = createElement(
        "article",
        "cert-card"
    );


    // TOP SECTION

    const top = createElement(
        "div",
        "cert-top"
    );

    const logo = createElement(
        "div",
        `cert-logo ${cert.logo_class || ""}`,
        cert.logo_text || "C"
    );

    logo.setAttribute("aria-hidden", "true");


    // STATUS

    const status = createElement(
        "span",
        cert.status === "Completed"
            ? "cert-status"
            : "cert-status ongoing",
        cert.status
    );

    top.append(logo, status);

    card.appendChild(top);


    // CATEGORY

    if (cert.category) {

        card.appendChild(
            createElement(
                "p",
                "cert-category",
                cert.category
            )
        );
    }


    // CERTIFICATION TITLE

    card.appendChild(
        createElement(
            "h3",
            "",
            cert.title
        )
    );


    // ORGANIZATION

    card.appendChild(
        createElement(
            "p",
            "cert-issuer",
            cert.organization
        )
    );


    // DATE AND CREDENTIAL ID

    if (cert.date_label) {

        card.appendChild(
            createElement(
                "p",
                "cert-date",
                cert.date_label
            )
        );
    }


    // SKILL TAGS

    if (Array.isArray(cert.tags) && cert.tags.length) {

        const tags = createElement(
            "div",
            "cert-tags"
        );

        cert.tags.forEach(tag => {

            tags.appendChild(
                createElement("span", "", tag)
            );

        });

        card.appendChild(tags);
    }


    // CREDENTIAL OR COURSE LINK

    const safeUrl = getSafeUrl(cert.credential_url);

    if (safeUrl) {

        const link = createElement(
            "a",
            "cert-link",
            `${cert.link_label || "View Credential"} ↗`
        );

        link.href = safeUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        card.appendChild(link);

    } else if (cert.status === "In Progress") {

        card.appendChild(
            createElement(
                "span",
                "cert-link pursuing",
                "Currently Pursuing"
            )
        );

    } else if (cert.status === "Planned") {

        card.appendChild(
            createElement(
                "span",
                "cert-link pursuing",
                "Upcoming Certification"
            )
        );

    }

    return card;
}


/* =========================================
   RENDER CERTIFICATION GROUP
========================================= */

function renderGroup(records, containerId, countId) {

    const container = document.getElementById(
        containerId
    );

    const count = document.getElementById(
        countId
    );

    if (!container) return;

    container.replaceChildren();

    if (count) {

        count.textContent = String(
            records.length
        ).padStart(2, "0");

    }

    if (!records.length) {

        container.appendChild(
            createElement(
                "p",
                "",
                "No certifications available."
            )
        );

        return;
    }

    records.forEach(cert => {

        container.appendChild(
            createCertificationCard(cert)
        );

    });
}


/* =========================================
   LOAD CERTIFICATIONS FROM SUPABASE
========================================= */

async function loadCertifications() {

    const { data, error } = await supabase
        .from("certifications")
        .select("*")
        .order("display_order", {
            ascending: true
        })
        .order("title", {
            ascending: true
        });


    if (error) {

        console.error(
            "Certification loading failed:",
            error.message
        );

        [
            "completed-certifications",
            "ongoing-certifications"
        ].forEach(id => {

            const container = document.getElementById(id);

            if (container) {

                container.textContent =
                    "Unable to load certifications.";

            }

        });

        return;
    }


    // FILTER BY STATUS

    const completed = data.filter(
        cert => cert.status === "Completed"
    );

    const ongoing = data.filter(
        cert => cert.status === "In Progress"
    );

    const planned = data.filter(
        cert => cert.status === "Planned"
    );


    // RENDER COMPLETED

    renderGroup(
        completed,
        "completed-certifications",
        "completed-count"
    );


    // RENDER ONGOING

    renderGroup(
        ongoing,
        "ongoing-certifications",
        "ongoing-count"
    );


    // RENDER PLANNED

    const plannedSection = document.getElementById(
        "planned-certifications-section"
    );

    if (plannedSection) {

        plannedSection.hidden = planned.length === 0;

        if (planned.length) {

            renderGroup(
                planned,
                "planned-certifications",
                "planned-count"
            );

        }

    }


    console.log("Certifications loaded successfully");

    console.log("Total:", data.length);
    console.log("Completed:", completed.length);
    console.log("In Progress:", ongoing.length);
    console.log("Planned:", planned.length);

}


/* =========================================
   INITIALIZE
========================================= */

loadCertifications();