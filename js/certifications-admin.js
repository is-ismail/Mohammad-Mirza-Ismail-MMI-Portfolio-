export function setupCertificationAdmin(supabase, isAdmin) {

    const $ = id => document.getElementById(id);

    const BUCKET = "mmi-certificates";

    const MAX_FILE_SIZE = 10 * 1024 * 1024;

    const FILE_TYPES = {

        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"

    };

    const form = $("certificateForm");

    const editor = $("certificateEditor");

    const saveButton = $("saveCertificate");

    let certificates = [];

    let editingId = null;

    let busy = false;

    let generation = 0;

    let loadRequest = 0;


    /* =====================================
       HELPERS
    ===================================== */

    function setStatus(message, type = "") {

        const element = $("certAdminStatus");

        element.textContent = message;

        element.className = `status ${type}`;

    }

    function element(tag, className, text) {

        const node = document.createElement(tag);

        if (className) {

            node.className = className;

        }

        if (text !== undefined) {

            node.textContent = String(text);

        }

        return node;

    }

    function normalizeStatus(value) {

        return String(value || "")
            .toLowerCase()
            .trim()
            .replace(/[\s-]+/g, "_");

    }

    function nullable(value) {

        return String(value || "").trim() || null;

    }

    function safeURL(value) {

        if (!value) return null;

        try {

            const url = new URL(
                value,
                window.location.href
            );

            if (
                url.protocol !== "https:" &&
                url.protocol !== "http:"
            ) {

                return null;

            }

            return url.href;

        } catch {

            return null;

        }

    }

    function current(token) {

        return isAdmin() && generation === token;

    }

    function field(name) {

        return form.elements.namedItem(name);

    }


    /* =====================================
       RESET CERTIFICATION MODULE
    ===================================== */

    function reset() {

        generation++;

        loadRequest++;

        certificates = [];

        editingId = null;

        busy = false;

        form.reset();

        editor.classList.add("hidden");

        $("certificateList").replaceChildren();

        $("certTotal").textContent = "—";

        $("certCompleted").textContent = "—";

        $("certOngoing").textContent = "—";

        $("certPublished").textContent = "—";

        $("searchCertificates").value = "";

        $("filterCertificates").value = "all";

        saveButton.disabled = false;

        saveButton.textContent = "Save Certification ↗";

        setStatus("");

    }


    /* =====================================
       LOAD CERTIFICATIONS
    ===================================== */

    async function load() {

        if (!isAdmin()) return;

        const token = generation;

        const request = ++loadRequest;

        setStatus("Loading certifications...");

        try {

            const results = [];

            const pageSize = 500;

            let start = 0;

            while (true) {

                const { data, error } = await supabase

                    .from("certifications")

                    .select("*")

                    .order("display_order", {
                        ascending: true
                    })

                    .order("id", {
                        ascending: true
                    })

                    .range(
                        start,
                        start + pageSize - 1
                    );

                if (
                    !current(token) ||
                    request !== loadRequest
                ) return;

                if (error) throw error;

                results.push(...(data || []));

                if (!data || data.length < pageSize) {

                    break;

                }

                start += pageSize;

            }

            certificates = results;

            updateStats();

            renderCertificates();

            setStatus("");

        } catch (error) {

            if (
                !current(token) ||
                request !== loadRequest
            ) return;

            console.error(
                "Certification loading error:",
                error
            );

            setStatus(

                "Unable to load certifications: " +
                error.message,

                "error"

            );

        }

    }


    /* =====================================
       UPDATE STATISTICS
    ===================================== */

    function updateStats() {

        $("certTotal").textContent =
            certificates.length;

        $("certCompleted").textContent =

            certificates.filter(cert =>

                normalizeStatus(cert.status) ===
                "completed"

            ).length;

        $("certOngoing").textContent =

            certificates.filter(cert =>

                normalizeStatus(cert.status) ===
                "in_progress"

            ).length;

        $("certPublished").textContent =

            certificates.filter(cert =>

                cert.is_published === true

            ).length;

    }


    /* =====================================
       OPEN ADD CERTIFICATE FORM
    ===================================== */

    function openAddForm() {

        if (!isAdmin() || busy) return;

        editingId = null;

        form.reset();

        field("status").value = "In Progress";

        field("is_published").checked = false;

        field("display_order").value = Math.min(
            99999,
            Math.max(
                0,
                ...certificates.map(cert =>
                    Number(cert.display_order) || 0
                )
            ) + 1
        );

        $("certificateEditorTitle").textContent =
            "Add Certification";

        $("certFileInfo").textContent =
            "No certificate file selected.";

        saveButton.textContent =
            "Save Certification ↗";

        editor.classList.remove("hidden");

        editor.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

        field("title").focus();

    }


    /* =====================================
       OPEN EDIT CERTIFICATE FORM
    ===================================== */

    function openEditForm(certificate) {

        if (!isAdmin() || busy) return;

        editingId = certificate.id;

        form.reset();

        const fields = [

            "title",

            "organization",

            "category",

            "date_label",

            "issue_date",

            "completion_date",

            "expiry_date",

            "credential_id",

            "credential_url",

            "link_label",

            "display_order",

            "logo_text",

            "logo_class",

            "description"

        ];

        fields.forEach(name => {

            field(name).value =
                certificate[name] ?? "";

        });

        field("status").value =

            normalizeStatus(certificate.status) === "completed"

                ? "Completed"

                : "In Progress";

        field("tags").value =

            Array.isArray(certificate.tags)

                ? certificate.tags.join(", ")

                : "";

        field("is_published").checked =

            certificate.is_published === true;

        $("certificateEditorTitle").textContent =
            "Edit Certification";

        $("certFileInfo").textContent =

            certificate.file_path

                ? "Existing certificate file attached. " +
                  "Choose a new file to replace the attachment."

                : "No uploaded certificate file.";

        saveButton.textContent =
            "Update Certification ↗";

        editor.classList.remove("hidden");

        editor.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

        field("title").focus();

    }


    /* =====================================
       CLOSE EDITOR
    ===================================== */

    function closeEditor() {

        if (busy) return;

        form.reset();

        editingId = null;

        editor.classList.add("hidden");

        $("certFileInfo").textContent =
            "No certificate file selected.";

    }


    /* =====================================
       VALIDATE CERTIFICATE FILE
    ===================================== */

    function validateFile(file) {

        if (!file) return;

        if (!FILE_TYPES[file.type]) {

            throw new Error(

                "Only PDF, JPG, PNG and WebP files are allowed."

            );

        }

        if (file.size > MAX_FILE_SIZE) {

            throw new Error(

                "Certificate size must not exceed 10 MB."

            );

        }

        if (file.size === 0) {

            throw new Error("The selected file is empty.");

        }

    }

    $("certFile").addEventListener("change", () => {

        const file = $("certFile").files[0];

        if (!file) {

            $("certFileInfo").textContent =
                "No new certificate file selected.";

            return;

        }

        try {

            validateFile(file);

            $("certFileInfo").textContent =

                `${file.name} · ` +

                `${(file.size / 1024 / 1024).toFixed(2)} MB`;

        } catch (error) {

            $("certFile").value = "";

            $("certFileInfo").textContent =
                error.message;

            setStatus(
                error.message,
                "error"
            );

        }

    });


    /* =====================================
       UPLOAD CERTIFICATE FILE
    ===================================== */

    async function uploadCertificate(file) {

        validateFile(file);

        const extension = FILE_TYPES[file.type];

        const filePath =

            `${crypto.randomUUID()}.${extension}`;

        const { data, error } = await supabase

            .storage

            .from(BUCKET)

            .upload(filePath, file, {

                contentType: file.type,

                cacheControl: "3600",

                upsert: false

            });

        if (error) throw error;

        return data.path;

    }


    /* =====================================
       SAVE / UPDATE CERTIFICATION
    ===================================== */

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (!isAdmin() || busy) return;

        const token = generation;

        const existingId = editingId;

        const existingCertificate = certificates.find(

            cert => cert.id === existingId

        );

        busy = true;

        saveButton.disabled = true;

        saveButton.textContent = "Saving...";

        setStatus("Saving certification...");

        let uploadedPath = null;

        let saved = false;

        try {

            const values = new FormData(form);

            const title = nullable(values.get("title"));

            const organization =
                nullable(values.get("organization"));

            if (!title || !organization) {

                throw new Error(

                    "Title and organization are required."

                );

            }

            const credentialURL =
                nullable(values.get("credential_url"));

            if (

                credentialURL &&

                !safeURL(credentialURL)

            ) {

                throw new Error(

                    "Please enter a valid credential URL or relative file path."

                );

            }

            const order = Number(
                values.get("display_order") || 0
            );

            if (

                !Number.isInteger(order) ||

                order < 0 ||

                order > 99999

            ) {

                throw new Error(

                    "Enter a valid display order."

                );

            }

            const status = values.get("status");

            if (

                status !== "Completed" &&

                status !== "In Progress"

            ) {

                throw new Error(

                    "Invalid certification status."

                );

            }

            const payload = {

                title,

                organization,

                category: nullable(
                    values.get("category")
                ),

                description: nullable(
                    values.get("description")
                ),

                status,

                date_label: nullable(
                    values.get("date_label")
                ),

                issue_date: nullable(
                    values.get("issue_date")
                ),

                completion_date: nullable(
                    values.get("completion_date")
                ),

                expiry_date: nullable(
                    values.get("expiry_date")
                ),

                credential_id: nullable(
                    values.get("credential_id")
                ),

                credential_url: credentialURL,

                link_label: nullable(
                    values.get("link_label")
                ),

                logo_text: nullable(
                    values.get("logo_text")
                ),

                logo_class: nullable(
                    values.get("logo_class")
                ),

                display_order: order,

                tags: String(values.get("tags") || "")

                    .split(",")

                    .map(tag => tag.trim())

                    .filter(Boolean)

                    .slice(0, 20),

                is_published:

                    $("certIsPublished").checked,

                file_path:

                    existingCertificate?.file_path || null

            };

            const file = $("certFile").files[0];

            /* UPLOAD NEW FILE IF SELECTED */

            if (file) {

                saveButton.textContent =
                    "Uploading file...";

                setStatus(

                    "Uploading certificate to Supabase Storage..."

                );

                uploadedPath = await uploadCertificate(file);

                if (!current(token)) return;

                payload.file_path = uploadedPath;

            }

            if (!current(token)) return;

            /* UPDATE OR INSERT */

            let response;

            if (existingId !== null) {

                response = await supabase

                    .from("certifications")

                    .update(payload)

                    .eq("id", existingId)

                    .select("id")

                    .single();

            } else {

                response = await supabase

                    .from("certifications")

                    .insert(payload)

                    .select("id")

                    .single();

            }

            if (!current(token)) return;

            if (response.error) {

                throw response.error;

            }

            saved = true;

            form.reset();

            editingId = null;

            editor.classList.add("hidden");

            await load();

            if (!current(token)) return;

            setStatus(

                existingId !== null

                    ? "Certification updated successfully."

                    : "Certification added successfully.",

                "success"

            );

        } catch (error) {

            if (!current(token)) return;

            console.error(

                "Save certification error:",

                error

            );

            let message =

                "Unable to save certification: " +

                error.message;

            if (uploadedPath && !saved) {

                message +=

                    " The uploaded file may remain in Storage.";

            }

            setStatus(

                message,

                "error"

            );

        } finally {

            if (current(token)) {

                busy = false;

                saveButton.disabled = false;

                saveButton.textContent =

                    editingId === null

                        ? "Save Certification ↗"

                        : "Update Certification ↗";

            }

        }

    });


    /* =====================================
       PUBLISH / UNPUBLISH
    ===================================== */

    async function togglePublish(certificate) {

        if (!isAdmin() || busy) return;

        const token = generation;

        busy = true;

        try {

            const newStatus = !certificate.is_published;

            const { error } = await supabase

                .from("certifications")

                .update({

                    is_published: newStatus

                })

                .eq("id", certificate.id)

                .select("id")

                .single();

            if (!current(token)) return;

            if (error) throw error;

            if (editingId === certificate.id) {

                field("is_published").checked = newStatus;

            }

            await load();

            if (!current(token)) return;

            setStatus(

                newStatus

                    ? "Certification published successfully."

                    : "Certification unpublished successfully.",

                "success"

            );

        } catch (error) {

            if (!current(token)) return;

            setStatus(

                "Unable to change visibility: " +

                error.message,

                "error"

            );

        } finally {

            if (current(token)) {

                busy = false;

            }

        }

    }


    /* =====================================
       DELETE CERTIFICATION
    ===================================== */

    async function deleteCertification(certificate) {

        if (!isAdmin() || busy) return;

        const confirmed = window.confirm(

            `Delete "${certificate.title}"?\n\n` +

            "This permanently deletes the certification record."

        );

        if (!confirmed) return;

        const token = generation;

        busy = true;

        try {

            const { error } = await supabase

                .from("certifications")

                .delete()

                .eq("id", certificate.id)

                .select("id")

                .single();

            if (!current(token)) return;

            if (error) throw error;

            if (editingId === certificate.id) {

                form.reset();

                editingId = null;

                editor.classList.add("hidden");

            }

            await load();

            if (!current(token)) return;

            setStatus(

                "Certification deleted successfully." +

                (certificate.file_path

                    ? " Its uploaded file remains in Storage."

                    : ""),

                "success"

            );

        } catch (error) {

            if (!current(token)) return;

            setStatus(

                "Unable to delete certification: " +

                error.message,

                "error"

            );

        } finally {

            if (current(token)) {

                busy = false;

            }

        }

    }


    /* =====================================
       VIEW UPLOADED CERTIFICATE
    ===================================== */

    async function viewCertificate(certificate) {

        if (!isAdmin()) return;

        const token = generation;

        if (!certificate.file_path) return;

        const tab = window.open("about:blank", "_blank");

        if (!tab) {

            setStatus(

                "Allow pop-ups to open the certificate.",

                "error"

            );

            return;

        }

        tab.opener = null;

        try {

            const { data, error } = await supabase

                .storage

                .from(BUCKET)

                .createSignedUrl(

                    certificate.file_path,

                    300

                );

            if (!current(token)) {

                tab.close();

                return;

            }

            if (error) throw error;

            const url = safeURL(data.signedUrl);

            if (!url) {

                throw new Error("Invalid file URL.");

            }

            tab.location.replace(url);

        } catch (error) {

            tab.close();

            if (!current(token)) return;

            setStatus(

                "Unable to open certificate: " +

                error.message,

                "error"

            );

        }

    }


    /* =====================================
       BUILD CERTIFICATION CARD
    ===================================== */

    function createCertificateCard(certificate) {

        const card = element(

            "article",

            "cert-manage-card"

        );

        const top = element(

            "div",

            "cert-manage-top"

        );

        const logo = element(

            "div",

            "cert-admin-logo",

            certificate.logo_text ||

            certificate.organization?.slice(0, 2) ||

            "C"

        );

        const allowedLogoClasses = [

            "udemy-logo",

            "harvard-logo",

            "stanford-logo",

            "google-logo",

            "aws-logo",

            "nvidia-logo",

            "internshala-logo",

            "internforte-logo",

            "future-logo",

            "deeplearning-logo",

            "langchain-logo"

        ];

        if (

            allowedLogoClasses.includes(

                certificate.logo_class

            )

        ) {

            logo.classList.add(

                certificate.logo_class

            );

        }

        const badges = element(

            "div",

            "cert-admin-badges"

        );

        const completed =

            normalizeStatus(certificate.status) ===

            "completed";

        badges.append(

            element(

                "span",

                `cert-admin-badge ${completed ? "completed" : "ongoing"}`,

                certificate.status || "Unknown"

            ),

            element(

                "span",

                `cert-admin-badge ${certificate.is_published ? "published" : "draft"}`,

                certificate.is_published

                    ? "Published"

                    : "Draft"

            )

        );

        top.append(

            logo,

            badges

        );

        const category = element(

            "p",

            "cert-admin-category",

            certificate.category || "Certification"

        );

        const title = element(

            "h3",

            "",

            certificate.title

        );

        const organization = element(

            "p",

            "cert-admin-organization",

            certificate.organization

        );

        const date = element(

            "p",

            "cert-admin-date",

            certificate.date_label ||

            certificate.issue_date ||

            certificate.completion_date ||

            ""

        );

        const tags = element(

            "div",

            "cert-admin-tags"

        );

        if (Array.isArray(certificate.tags)) {

            certificate.tags.forEach(tag => {

                tags.append(

                    element("span", "", tag)

                );

            });

        }

        /* ACTION BUTTONS */

        const actions = element(

            "div",

            "cert-admin-actions"

        );

        const editButton = element(

            "button",

            "action-btn",

            "Edit"

        );

        editButton.addEventListener("click", () => {

            openEditForm(certificate);

        });

        const publishButton = element(

            "button",

            "action-btn",

            certificate.is_published

                ? "Unpublish"

                : "Publish"

        );

        publishButton.addEventListener(

            "click",

            () => togglePublish(certificate)

        );

        const deleteButton = element(

            "button",

            "action-btn danger",

            "Delete"

        );

        deleteButton.addEventListener(

            "click",

            () => deleteCertification(certificate)

        );

        actions.append(

            editButton,

            publishButton

        );

        if (certificate.file_path) {

            const viewButton = element(

                "button",

                "action-btn",

                "View PDF / File ↗"

            );

            viewButton.addEventListener(

                "click",

                () => viewCertificate(certificate)

            );

            actions.append(viewButton);

        } else {

            const url = safeURL(

                certificate.credential_url

            );

            if (url) {

                const link = element(

                    "a",

                    "action-btn",

                    certificate.link_label ||

                    "View Credential ↗"

                );

                link.href = url;

                link.target = "_blank";

                link.rel = "noopener noreferrer";

                actions.append(link);

            }

        }

        actions.append(deleteButton);

        card.append(

            top,

            category,

            title,

            organization,

            date,

            tags,

            actions

        );

        return card;

    }


    /* =====================================
       SEARCH AND FILTER
    ===================================== */

    function renderCertificates() {

        if (!isAdmin()) return;

        const container = $("certificateList");

        const search = $("searchCertificates")

            .value

            .trim()

            .toLowerCase();

        const filter = $("filterCertificates").value;

        const filtered = certificates.filter(cert => {

            const searchable = [

                cert.title,

                cert.organization,

                cert.category,

                cert.status,

                ...(Array.isArray(cert.tags)

                    ? cert.tags

                    : [])

            ]

                .join(" ")

                .toLowerCase();

            const matchesSearch =

                searchable.includes(search);

            let matchesFilter = true;

            if (filter === "completed") {

                matchesFilter =

                    normalizeStatus(cert.status) === "completed";

            } else if (filter === "in_progress") {

                matchesFilter =

                    normalizeStatus(cert.status) === "in_progress";

            } else if (filter === "published") {

                matchesFilter = cert.is_published === true;

            } else if (filter === "draft") {

                matchesFilter = cert.is_published !== true;

            }

            return matchesSearch && matchesFilter;

        });

        container.replaceChildren();

        if (!filtered.length) {

            container.append(

                element(

                    "p",

                    "empty-state",

                    "No certifications found."

                )

            );

            return;

        }

        filtered.forEach(certificate => {

            container.append(

                createCertificateCard(certificate)

            );

        });

    }


    /* =====================================
       EVENT LISTENERS
    ===================================== */

    $("addCertificate").addEventListener(

        "click",

        openAddForm

    );

    $("closeCertificateEditor").addEventListener(

        "click",

        closeEditor

    );

    $("cancelCertificate").addEventListener(

        "click",

        closeEditor

    );

    $("refreshCertificates").addEventListener(

        "click",

        load

    );

    $("searchCertificates").addEventListener(

        "input",

        renderCertificates

    );

    $("filterCertificates").addEventListener(

        "change",

        renderCertificates

    );


    /* =====================================
       EXPORT MODULE CONTROLS
    ===================================== */

    return {

        load,

        reset

    };

}