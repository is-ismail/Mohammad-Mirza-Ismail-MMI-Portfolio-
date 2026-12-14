document.addEventListener("DOMContentLoaded", () => {

    /* =====================================
       CONFIGURATION
    ===================================== */

    const API_ENDPOINT =
        "/.netlify/functions/ai-chat";

    const MAX_MESSAGE_LENGTH = 1000;

    const $ = id => document.getElementById(id);

    const toggle = $("mmi-chat-toggle");

    const panel = $("mmi-chat-panel");

    const toggleLabel = $("mmi-toggle-label");

    const closeButton = $("mmi-chat-close");

    const resetButton = $("mmi-chat-reset");

    const speechButton = $("mmi-speech-toggle");

    const micButton = $("mmi-mic-button");

    const messagesContainer = $("mmi-chat-messages");

    const welcome = $("mmi-welcome");

    const form = $("mmi-chat-form");

    const input = $("mmi-chat-input");

    const sendButton = $("mmi-send-button");

    const aiStatus = $("mmi-ai-status");

    const feedback = $("mmi-chat-feedback");

    const requiredElements = [

        toggle,

        panel,

        toggleLabel,

        closeButton,

        resetButton,

        speechButton,

        micButton,

        messagesContainer,

        welcome,

        form,

        input,

        sendButton,

        aiStatus,

        feedback

    ];

    if (requiredElements.some(element => !element)) {

        console.error(

            "MMI AI: Required HTML components are missing."

        );

        return;

    }

    let history = [];

    let isOpen = false;

    let isSending = false;

    let speechEnabled = false;

    let recognition = null;

    let activeRequest = null;

    let conversationVersion = 0;

    const SpeechRecognition =

        window.SpeechRecognition ||

        window.webkitSpeechRecognition;

    const speechSupported =

        "speechSynthesis" in window &&

        "SpeechSynthesisUtterance" in window;


    /* =====================================
       STATUS AND FEEDBACK
    ===================================== */

    function setStatus(message) {

        aiStatus.textContent = message;

    }

    function setFeedback(message = "", error = false) {

        feedback.textContent = message;

        feedback.classList.toggle("error", error);

    }


    /* =====================================
       SCROLL MANAGEMENT
    ===================================== */

    function isNearBottom() {

        return (

            messagesContainer.scrollHeight -

            messagesContainer.scrollTop -

            messagesContainer.clientHeight

        ) < 100;

    }

    function scrollToBottom() {

        requestAnimationFrame(() => {

            messagesContainer.scrollTop =

                messagesContainer.scrollHeight;

        });

    }


    /* =====================================
       OPEN CHAT
    ===================================== */

    function openChat() {

        panel.hidden = false;

        isOpen = true;

        toggle.setAttribute("aria-expanded", "true");

        toggleLabel.textContent = "Close AI";

        scrollToBottom();

        input.focus({ preventScroll: true });

    }


    /* =====================================
       CLOSE CHAT
    ===================================== */

    function closeChat() {

        panel.hidden = true;

        isOpen = false;

        toggle.setAttribute("aria-expanded", "false");

        toggleLabel.textContent = "Talk to my AI";

        stopRecognition();

        stopSpeaking();

        toggle.focus({ preventScroll: true });

    }

    toggle.addEventListener("click", () => {

        if (isOpen) {

            closeChat();

        } else {

            openChat();

        }

    });

    closeButton.addEventListener(

        "click",

        closeChat

    );

    document.addEventListener("keydown", event => {

        if (event.key === "Escape" && isOpen) {

            closeChat();

        }

    });


    /* =====================================
       CLEAN AI TEXT
       Render plain text rather than raw HTML
    ===================================== */

    function cleanResponse(text) {

        return String(text || "")

            .replace(/\*\*(.*?)\*\*/g, "$1")

            .replace(/__(.*?)__/g, "$1")

            .replace(/^\s*#{1,6}\s+/gm, "")

            .trim();

    }


    /* =====================================
       DISPLAY CHAT MESSAGE
    ===================================== */

    function addMessage(message, role, source = "") {

        const shouldScroll =

            role === "user" ||

            isNearBottom();

        welcome.hidden = true;

        const row = document.createElement("div");

        row.className =

            `mmi-message ${role === "user" ? "user" : "assistant"}`;

        const label = document.createElement("span");

        label.className = "mmi-message-label";

        label.textContent =

            role === "user" ? "You" : "MMI AI";

        const bubble = document.createElement("div");

        bubble.className = "mmi-message-bubble";

        bubble.textContent = message;

        row.append(label, bubble);

        if (role !== "user" && source === "faq") {

            const sourceLabel =

                document.createElement("span");

            sourceLabel.className =

                "mmi-message-source";

            sourceLabel.textContent =

                "Portfolio FAQ";

            row.append(sourceLabel);

        }

        messagesContainer.append(row);

        if (shouldScroll) {

            scrollToBottom();

        }

        return row;

    }


    /* =====================================
       TYPING INDICATOR
    ===================================== */

    function showTyping() {

        const typing = document.createElement("div");

        typing.className = "mmi-typing";

        typing.setAttribute(

            "aria-label",

            "MMI AI is preparing a response"

        );

        for (let i = 0; i < 3; i++) {

            typing.append(

                document.createElement("span")

            );

        }

        messagesContainer.append(typing);

        scrollToBottom();

        return typing;

    }


    /* =====================================
       OFFLINE FAQ BACKUP
    ===================================== */

    function getLocalReply(message) {

        const text = message.toLowerCase();

        if (

            /\b(contact|email|collaborate|hire)\b/

                .test(text)

        ) {

            return (

                "You can contact Mirza at " +

                "mdismail2006.s@gmail.com or use " +

                "the Contact section of this portfolio."

            );

        }

        if (

            /\b(skill|skills|technology|languages|stack)\b/

                .test(text)

        ) {

            return (

                "Mirza works with Python, Java, C, C++, " +

                "Dart, SQL, HTML, CSS, JavaScript, Flutter, " +

                "Machine Learning and Power BI."

            );

        }

        if (

            /\b(project|projects|work)\b/.test(text)

        ) {

            return (

                "Explore Mirza's portfolio projects, including " +

                "MindTrack, Quantora, Civic-X, sales forecasting " +

                "and customer churn prediction."

            );

        }

        if (

            /\b(certification|certifications|certificate|certificates)\b/

                .test(text)

        ) {

            return (

                "You can view Mirza's completed and ongoing " +

                "credentials in the Certifications section " +

                "of this portfolio."

            );

        }

        if (

            /\b(education|university|college|cgpa|graduate|graduation)\b/

                .test(text)

        ) {

            return (

                "Mirza is pursuing B.Tech CSE with specialization " +

                "in AI and Machine Learning at SRMIST, " +

                "Ramapuram, with expected graduation in April 2028."

            );

        }

        if (/\b(resume|cv)\b/.test(text)) {

            return (

                "Use the Download Resume button on the homepage " +

                "to access Mirza's resume."

            );

        }

        if (/\bgithub\b/.test(text)) {

            return (

                "Mirza's GitHub profile is " +

                "https://github.com/is-ismail."

            );

        }

        return (

            "The live AI connection is temporarily unavailable. " +

            "You can still ask me about Mirza's skills, projects, " +

            "education, certifications, resume or contact information."

        );

    }


    /* =====================================
       SEND MESSAGE
    ===================================== */

    async function sendMessage(customMessage) {

        if (isSending) return;

        const message = String(

            customMessage ?? input.value

        ).trim();

        if (!message) return;

        if (message.length > MAX_MESSAGE_LENGTH) {

            setFeedback(

                "Please keep your message under 1000 characters.",

                true

            );

            return;

        }

        const version = conversationVersion;

        const previousHistory =

            history.slice(-6);

        isSending = true;

        sendButton.disabled = true;

        micButton.disabled = true;

        stopSpeaking();

        stopRecognition();

        input.value = "";

        setFeedback("");

        setStatus("Thinking...");

        addMessage(message, "user");

        history.push({

            role: "user",

            content: message

        });

        const typing = showTyping();

        const controller = new AbortController();

        activeRequest = controller;

        const timeout = setTimeout(() => {

            controller.abort();

        }, 25000);

        try {

            const response = await fetch(

                API_ENDPOINT,

                {

                    method: "POST",

                    headers: {

                        "Content-Type": "application/json"

                    },

                    body: JSON.stringify({

                        message,

                        history: previousHistory

                    }),

                    signal: controller.signal

                }

            );

            if (!response.ok) {

                throw new Error(

                    "AI connection unavailable."

                );

            }

            const data = await response.json();

            if (

                !data.success ||

                typeof data.reply !== "string" ||

                !data.reply.trim()

            ) {

                throw new Error(

                    data.error || "Empty AI response."

                );

            }

            if (version !== conversationVersion) return;

            typing.remove();

            const reply = cleanResponse(data.reply);

            addMessage(

                reply,

                "assistant",

                data.source

            );

            history.push({

                role: "assistant",

                content: reply

            });

            if (data.source === "faq") {

                setStatus("FAQ mode");

            } else {

                setStatus("Ready to chat");

            }

            if (speechEnabled && isOpen) {

                speak(reply);

            }

        } catch (error) {

            if (version !== conversationVersion) return;

            console.warn(

                "MMI AI: Using local fallback.",

                error.name

            );

            typing.remove();

            const reply = getLocalReply(message);

            addMessage(

                reply,

                "assistant",

                "faq"

            );

            history.push({

                role: "assistant",

                content: reply

            });

            setStatus("FAQ mode");

            if (speechEnabled && isOpen) {

                speak(reply);

            }

        } finally {

            clearTimeout(timeout);

            typing.remove();

            if (version === conversationVersion) {

                history = history.slice(-12);

                isSending = false;

                activeRequest = null;

                sendButton.disabled = false;

                micButton.disabled = !SpeechRecognition;

            }

        }

    }


    /* =====================================
       HANDLE FORM SUBMISSION
    ===================================== */

    form.addEventListener("submit", event => {

        event.preventDefault();

        sendMessage();

    });


    /* =====================================
       SUGGESTED QUESTIONS
    ===================================== */

    panel.querySelectorAll("[data-question]")

        .forEach(button => {

            button.addEventListener("click", () => {

                sendMessage(button.dataset.question);

            });

        });


    /* =====================================
       SPEECH SYNTHESIS
    ===================================== */

    function stopSpeaking() {

        if (speechSupported) {

            window.speechSynthesis.cancel();

        }

    }

    function speak(message) {

        if (

            !speechSupported ||

            !speechEnabled ||

            !isOpen

        ) return;

        stopSpeaking();

        const utterance =

            new SpeechSynthesisUtterance(message);

        utterance.lang = "en-IN";

        utterance.rate = 0.95;

        utterance.pitch = 1;

        utterance.volume = 1;

        const utteranceVersion = conversationVersion;

        utterance.onerror = event => {

            if (

                utteranceVersion !== conversationVersion ||

                !speechEnabled ||

                !isOpen

            ) return;

            if (

                event.error === "interrupted" ||

                event.error === "canceled"

            ) return;

            setFeedback(

                "Voice playback unavailable. Read the text response."

            );

        };

        window.speechSynthesis.speak(utterance);

    }


    /* =====================================
       TOGGLE SPOKEN RESPONSES
    ===================================== */

    speechButton.addEventListener("click", () => {

        if (!speechSupported) {

            setFeedback(

                "Voice playback is not supported by this browser.",

                true

            );

            return;

        }

        speechEnabled = !speechEnabled;

        speechButton.textContent =

            speechEnabled ? "🔊" : "🔇";

        speechButton.setAttribute(

            "aria-pressed",

            String(speechEnabled)

        );

        if (!speechEnabled) {

            stopSpeaking();

            setFeedback("Spoken responses disabled.");

        } else {

            setFeedback("Spoken responses enabled.");

            const lastReply = [...history]

                .reverse()

                .find(item => item.role === "assistant");

            if (lastReply) {

                speak(lastReply.content);

            } else {

                speak(

                    "Hello! I'm MMI AI. " +

                    "Ask me about Mirza's portfolio."

                );

            }

        }

    });


    /* =====================================
       SPEECH RECOGNITION
    ===================================== */

    function stopRecognition() {

        const currentRecognition = recognition;

        recognition = null;

        micButton.classList.remove("listening");

        micButton.setAttribute(

            "aria-label",

            "Start microphone"

        );

        if (currentRecognition) {

            try {

                currentRecognition.abort();

            } catch {

                // Recognition may already have ended.

            }

        }

    }

    function startRecognition() {

        if (!SpeechRecognition) {

            setFeedback(

                "Voice input is unavailable in this browser. " +

                "Please type your question.",

                true

            );

            return;

        }

        if (isSending) return;

        if (recognition) {

            stopRecognition();

            setFeedback("");

            return;

        }

        stopSpeaking();

        let instance;

        try {

            instance = new SpeechRecognition();

            recognition = instance;

            instance.lang = "en-IN";

            instance.continuous = false;

            instance.interimResults = false;

            instance.maxAlternatives = 1;

            instance.onstart = () => {

                if (recognition !== instance) return;

                micButton.classList.add("listening");

                micButton.setAttribute(

                    "aria-label",

                    "Stop microphone"

                );

                setFeedback("Listening...");

            };

            instance.onresult = event => {

                if (

                    recognition !== instance ||

                    !isOpen

                ) return;

                const transcript =

                    event.results[0][0].transcript;

                input.value = transcript.slice(

                    0,

                    MAX_MESSAGE_LENGTH

                );

                setFeedback(

                    "Voice captured. Review and send your question."

                );

                input.focus({ preventScroll: true });

            };

            instance.onerror = event => {

                if (recognition !== instance) return;

                if (event.error === "aborted") return;

                const message =

                    event.error === "not-allowed"

                        ? "Microphone permission denied."

                        : "Voice recognition unavailable. Please type your question.";

                setFeedback(message, true);

            };

            instance.onend = () => {

                if (recognition !== instance) return;

                recognition = null;

                micButton.classList.remove("listening");

                micButton.setAttribute(

                    "aria-label",

                    "Start microphone"

                );

                if (feedback.textContent === "Listening...") {

                    setFeedback("");

                }

            };

            instance.start();

        } catch {

            recognition = null;

            micButton.classList.remove("listening");

            setFeedback(

                "Unable to start microphone.",

                true

            );

        }

    }

    micButton.addEventListener(

        "click",

        startRecognition

    );

    if (!SpeechRecognition) {

        micButton.disabled = true;

        micButton.title =

            "Voice input unavailable in this browser";

    }

    if (!speechSupported) {

        speechButton.disabled = true;

        speechButton.title =

            "Voice playback unavailable";

    }


    /* =====================================
       CLEAR CONVERSATION
    ===================================== */

    function resetConversation() {

        conversationVersion++;

        if (activeRequest) {

            activeRequest.abort();

            activeRequest = null;

        }

        stopSpeaking();

        stopRecognition();

        history = [];

        isSending = false;

        sendButton.disabled = false;

        micButton.disabled = !SpeechRecognition;

        messagesContainer

            .querySelectorAll(

                ".mmi-message, .mmi-typing"

            )

            .forEach(element => {

                element.remove();

            });

        welcome.hidden = false;

        input.value = "";

        messagesContainer.scrollTop = 0;

        setStatus("Ready to chat");

        setFeedback("Conversation cleared.");

        if (isOpen) {

            input.focus({

                preventScroll: true

            });

        }

    }

    resetButton.addEventListener(

        "click",

        resetConversation

    );


    /* =====================================
       CLEANUP
    ===================================== */

    window.addEventListener("pagehide", () => {

        stopSpeaking();

        stopRecognition();

        activeRequest?.abort();

    });

});