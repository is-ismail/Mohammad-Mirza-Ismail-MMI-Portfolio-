require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");
const { Resend } = require("resend");

/* =========================================
   MMI PORTFOLIO — CONTACT BACKEND
   SUPABASE + RESEND
========================================= */

exports.handler = async function (event) {

    const respond = (statusCode, data) => ({
        statusCode,
        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
        },
        body: JSON.stringify(data)
    });

    /* Escape user input for email security */

    const escapeHtml = (value) =>
        String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    /* Allow POST requests only */

    if (event.httpMethod !== "POST") {
        return respond(405, {
            error: "Method not allowed"
        });
    }

    try {

        /* =====================================
           READ CONTACT FORM
        ===================================== */

        let body;

        try {
            body = JSON.parse(event.body || "{}");

            if (!body || typeof body !== "object") {
                throw new Error("Invalid body");
            }

        } catch {
            return respond(400, {
                error: "Invalid request body."
            });
        }

        const name = String(body.name || "").trim();
        const email = String(body.email || "").trim();
        const subject = String(body.subject || "").trim();
        const message = String(body.message || "").trim();

        /* =====================================
           VALIDATION
        ===================================== */

        if (!name || !email || !message) {
            return respond(400, {
                error: "Please fill all required fields."
            });
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            return respond(400, {
                error: "Invalid email address."
            });
        }

        if (
            name.length > 100 ||
            email.length > 254 ||
            subject.length > 200 ||
            message.length > 3000
        ) {
            return respond(400, {
                error: "Input exceeds allowed length."
            });
        }

        /* =====================================
           ENVIRONMENT VARIABLES
        ===================================== */

        const supabaseUrl = process.env.SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY;

        const resendKey = process.env.RESEND_API_KEY;

        const contactEmail =
            process.env.CONTACT_EMAIL ||
            "mdismail2006.s@gmail.com";

        const fromEmail =
            process.env.FROM_EMAIL ||
            "onboarding@resend.dev";

        console.log(
            "Supabase URL loaded:",
            Boolean(supabaseUrl)
        );

        console.log(
            "Supabase Key loaded:",
            Boolean(supabaseKey)
        );

        console.log(
            "Resend API Key loaded:",
            Boolean(resendKey)
        );

        if (!supabaseUrl || !supabaseKey) {

            console.error(
                "Missing Supabase environment variables"
            );

            return respond(500, {
                error: "Server configuration is incomplete."
            });
        }

        /* =====================================
           CONNECT SUPABASE
        ===================================== */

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

        const createdAt = new Date().toISOString();

        /* =====================================
           SAVE MESSAGE TO DATABASE
        ===================================== */

        const { error: databaseError } = await supabase
            .from("contact_messages")
            .insert({
                name,
                email,
                subject: subject || null,
                message,
                status: "unread",
                created_at: createdAt
            });

        if (databaseError) {

            console.error(
                "Supabase error:",
                databaseError
            );

            return respond(500, {
                error: "Unable to save your message."
            });
        }

        console.log("Message saved to Supabase.");

        /* =====================================
           RESEND EMAIL NOTIFICATION
        ===================================== */

        let emailSent = false;

        try {

            if (!resendKey) {
                throw new Error(
                    "RESEND_API_KEY is missing."
                );
            }

            const resend = new Resend(resendKey);

            const formattedDate = new Date(
                createdAt
            ).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "long",
                timeStyle: "short"
            });

            const safeName = escapeHtml(name);
            const safeEmail = escapeHtml(email);
            const safeSubject = escapeHtml(
                subject || "General Inquiry"
            );
            const safeMessage = escapeHtml(message);

            const emailSubject =
                (subject || "General Inquiry")
                    .replace(/[\r\n]+/g, " ");

            const { data, error: emailError } =
                await resend.emails.send({

                    from: `MMI Portfolio <${fromEmail}>`,

                    to: [contactEmail],

                    replyTo: email,

                    subject:
                        `MMI Portfolio | ${emailSubject}`,

                    text: `
New Portfolio Message

Name: ${name}
Email: ${email}
Subject: ${subject || "General Inquiry"}
Received: ${formattedDate}

Message:
${message}
                    `,

                    html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">
</head>

<body style="
    margin:0;
    padding:24px 12px;
    background:#090b09;
    font-family:Arial,Helvetica,sans-serif;
    color:#ffffff;
">

    <div style="
        max-width:640px;
        margin:auto;
        background:#10130f;
        border:1px solid #30392a;
        border-radius:18px;
        overflow:hidden;
    ">

        <!-- HEADER -->

        <div style="
            padding:32px;
            border-bottom:1px solid #30392a;
        ">

            <div style="
                color:#c6f568;
                font-size:36px;
                font-weight:800;
                letter-spacing:-2px;
            ">
                MMI.
            </div>

            <p style="
                color:#929b8e;
                font-size:11px;
                letter-spacing:3px;
                margin:12px 0 0;
            ">
                PORTFOLIO CONTROL CENTER
            </p>

        </div>

        <!-- MAIN CONTENT -->

        <div style="padding:32px;">

            <span style="
                display:inline-block;
                background:#25331b;
                color:#c6f568;
                padding:8px 14px;
                border-radius:20px;
                font-size:11px;
                font-weight:bold;
                letter-spacing:1px;
            ">
                NEW MESSAGE
            </span>

            <h1 style="
                color:#ffffff;
                font-size:28px;
                margin:24px 0 12px;
            ">
                You've received a new inquiry.
            </h1>

            <p style="
                color:#a1aa9d;
                font-size:15px;
                line-height:1.7;
            ">
                Someone has contacted you through
                your MMI portfolio website.
            </p>

            <!-- SENDER DETAILS -->

            <div style="
                background:#181e16;
                border:1px solid #30392a;
                border-radius:12px;
                padding:24px;
                margin:28px 0;
                overflow-wrap:anywhere;
            ">

                <p style="
                    color:#929b8e;
                    font-size:12px;
                    margin:0 0 8px;
                ">
                    SENDER NAME
                </p>

                <p style="
                    color:#ffffff;
                    font-size:18px;
                    font-weight:bold;
                    margin:0 0 24px;
                ">
                    ${safeName}
                </p>

                <p style="
                    color:#929b8e;
                    font-size:12px;
                    margin:0 0 8px;
                ">
                    EMAIL ADDRESS
                </p>

                <p style="
                    color:#c6f568;
                    font-size:15px;
                    margin:0 0 24px;
                ">
                    ${safeEmail}
                </p>

                <p style="
                    color:#929b8e;
                    font-size:12px;
                    margin:0 0 8px;
                ">
                    SUBJECT
                </p>

                <p style="
                    color:#ffffff;
                    font-size:16px;
                    margin:0 0 24px;
                ">
                    ${safeSubject}
                </p>

                <p style="
                    color:#929b8e;
                    font-size:12px;
                    margin:0 0 8px;
                ">
                    RECEIVED AT (IST)
                </p>

                <p style="
                    color:#ffffff;
                    font-size:14px;
                    margin:0;
                ">
                    ${formattedDate}
                </p>

            </div>

            <!-- MESSAGE -->

            <h2 style="
                color:#c6f568;
                font-size:18px;
                margin-bottom:16px;
            ">
                Message
            </h2>

            <div style="
                background:#181e16;
                border-left:3px solid #c6f568;
                border-radius:6px;
                padding:22px;
                color:#ffffff;
                font-size:15px;
                line-height:1.8;
                white-space:pre-wrap;
                overflow-wrap:anywhere;
            ">${safeMessage}</div>

            <!-- REPLY INFORMATION -->

            <p style="
                margin-top:32px;
                color:#a1aa9d;
                font-size:14px;
                line-height:1.7;
            ">
                Click Reply in your email application
                to respond directly to ${safeName}.
            </p>

            <!-- DATABASE STATUS -->

            <div style="
                margin-top:24px;
                padding:16px;
                background:#1b2815;
                border-radius:8px;
                color:#c6f568;
                font-size:13px;
            ">
                &#10003; Message successfully stored
                in your MMI Admin Dashboard.
            </div>

        </div>

        <!-- FOOTER -->

        <div style="
            padding:24px 32px;
            border-top:1px solid #30392a;
            color:#929b8e;
            font-size:12px;
            line-height:1.8;
        ">

            <strong style="color:#c6f568;">
                MMI Portfolio
            </strong>

            <br>

            Mohammad Mirza Ismail

            <br>

            Automated Portfolio Notification

        </div>

    </div>

</body>
</html>
                    `
                });

            if (emailError) {
                throw new Error(
                    emailError.message ||
                    "Resend rejected the email."
                );
            }

            if (!data || !data.id) {
                throw new Error(
                    "Resend did not return an email ID."
                );
            }

            emailSent = true;

            console.log(
                "Email accepted by Resend."
            );

            console.log(
                "Resend Email ID:",
                data.id
            );

        } catch (emailError) {

            console.error(
                "Email notification failed:",
                emailError.message
            );

        }

        /* =====================================
           SUCCESS RESPONSE
        ===================================== */

        return respond(200, {
            success: true,
            messageSaved: true,
            emailSent,
            message:
                "Your message has been sent successfully!"
        });

    } catch (error) {

        console.error(
            "Contact function error:",
            error.message
        );

        return respond(500, {
            error:
                "Something went wrong. Please try again."
        });
    }
};