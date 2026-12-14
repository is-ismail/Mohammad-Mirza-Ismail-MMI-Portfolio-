/* =========================================
   MMI VOICE AI
   SMALLEST.AI WIDGET CONTROLLER
========================================= */

(() => {

    "use strict";


    /* =====================================
       DOM ELEMENTS
    ===================================== */

    const toggleButton = document.getElementById(
        "mmi-ai-toggle"
    );

    const aiFrame = document.getElementById(
        "mmi-ai-frame"
    );


    /* =====================================
       VALIDATION
    ===================================== */

    if (!toggleButton || !aiFrame) {

        console.warn(
            "MMI Voice AI elements were not found."
        );

        return;

    }


    /* =====================================
       STATE
    ===================================== */

    let isOpen = false;

    let isInitialized = false;


    /* =====================================
       OPEN AI ASSISTANT
    ===================================== */

    function openAI() {

        if (isOpen) return;

        aiFrame.hidden = false;

        isOpen = true;


        // Load the widget only when first opened.

        if (!isInitialized) {

            aiFrame.src = "./voice-widget.html";

            isInitialized = true;

        }


        // Update button.

        toggleButton.textContent = "✕ Close AI";

        toggleButton.setAttribute(
            "aria-expanded",
            "true"
        );

    }


    /* =====================================
       CLOSE AI ASSISTANT
    ===================================== */

    function closeAI() {

        if (!isOpen) return;

        aiFrame.hidden = true;

        isOpen = false;


        // Do not remove the iframe source.
        // This helps preserve the conversation.

        toggleButton.textContent =
            "✦ Talk to my AI";

        toggleButton.setAttribute(
            "aria-expanded",
            "false"
        );

        toggleButton.focus();

    }


    /* =====================================
       TOGGLE AI ASSISTANT
    ===================================== */

    function toggleAI() {

        if (isOpen) {

            closeAI();

        } else {

            openAI();

        }

    }


    /* =====================================
       BUTTON CLICK
    ===================================== */

    toggleButton.addEventListener(
        "click",
        toggleAI
    );


    /* =====================================
       ESCAPE KEY
    ===================================== */

    document.addEventListener(
        "keydown",
        event => {

            if (
                event.key === "Escape" &&
                isOpen
            ) {

                closeAI();

            }

        }
    );


    /* =====================================
       RECEIVE IFRAME EVENTS
    ===================================== */

    window.addEventListener(
        "message",
        event => {

            // Only accept same-origin messages.

            if (
                event.origin !==
                window.location.origin
            ) {

                return;

            }


            // Verify the message came from our iframe.

            if (
                event.source !==
                aiFrame.contentWindow
            ) {

                return;

            }


            // Close widget.

            if (event.data === "mmi-close") {

                closeAI();

            }

        }
    );


    /* =====================================
       INITIAL STATE
    ===================================== */

    aiFrame.hidden = true;

    toggleButton.setAttribute(
        "aria-expanded",
        "false"
    );

    console.log(
        "MMI Voice AI initialized successfully."
    );

})();