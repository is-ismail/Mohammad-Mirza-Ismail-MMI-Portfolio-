/* =========================================
   MMI PORTFOLIO — CONTACT FORM
   SUPABASE + NETLIFY + RESEND
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("contact-form");
    const status = document.getElementById("contact-status");

    if (!form || !status) return;

    const button = form.querySelector('button[type="submit"]');

    if (!button) return;

    const originalText = button.textContent;

    let isSubmitting = false;

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (isSubmitting) return;

        /* =====================================
           COLLECT FORM DATA
        ===================================== */

        const formData = new FormData(form);

        const payload = {
            name: String(formData.get("name") || "").trim(),
            email: String(formData.get("email") || "").trim(),
            subject: String(formData.get("subject") || "").trim(),
            message: String(formData.get("message") || "").trim()
        };

        /* =====================================
           VALIDATE INPUT
        ===================================== */

        if (!payload.name || !payload.email || !payload.message) {

            status.textContent =
                "Please fill all required fields.";

            status.style.color = "#ff6b6b";

            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(payload.email)) {

            status.textContent =
                "Please enter a valid email address.";

            status.style.color = "#ff6b6b";

            return;
        }

        /* =====================================
           LOADING STATE
        ===================================== */

        isSubmitting = true;

        button.disabled = true;
        button.textContent = "Sending...";
        button.style.opacity = "0.7";
        button.style.cursor = "not-allowed";

        status.textContent = "Sending your message...";
        status.style.color = "#a3a3a3";

        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");

        try {

            /* =================================
               CALL NETLIFY BACKEND
            ================================= */

            const response = await fetch(
                "/.netlify/functions/contact",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(payload)
                }
            );

            /* =================================
               SAFELY PARSE RESPONSE
            ================================= */

            const responseText = await response.text();

            let result;

            try {

                result = JSON.parse(responseText);

            } catch {

                console.error(
                    "Invalid backend response:",
                    responseText
                );

                throw new Error(
                    "Server returned an invalid response. Please try again."
                );

            }

            console.log("Contact API response:", result);

            /* =================================
               CHECK BACKEND SUCCESS
            ================================= */

            if (!response.ok || !result.success) {

                throw new Error(
                    result.error ||
                    "Failed to send message."
                );

            }

            /* =================================
               CHECK DATABASE STATUS
            ================================= */

            if (result.messageSaved === true) {

                console.log(
                    "Message successfully saved to Supabase."
                );

            }

            /* =================================
               CHECK EMAIL NOTIFICATION
            ================================= */

            if (result.emailSent === true) {

                console.log(
                    "Email notification accepted by Resend."
                );

            } else {

                console.warn(
                    "Message saved, but email notification was not confirmed."
                );

            }

            /* =================================
               SUCCESS MESSAGE
            ================================= */

            status.textContent =
                "Message sent successfully! Thank you for reaching out.";

            status.style.color = "#c4f56a";

            form.reset();

        } catch (error) {

            /* =================================
               ERROR HANDLING
            ================================= */

            console.error("Contact form error:", error);

            status.textContent =
                error.message ||
                "Unable to send your message. Please try again.";

            status.style.color = "#ff6b6b";

        } finally {

            /* =================================
               RESTORE BUTTON
            ================================= */

            isSubmitting = false;

            button.disabled = false;
            button.textContent = originalText;
            button.style.opacity = "";
            button.style.cursor = "";

        }

    });

});