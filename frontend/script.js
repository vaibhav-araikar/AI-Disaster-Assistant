const chatBox = document.getElementById("chat-box");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const plusBtn = document.getElementById("plusBtn");
const plusMenu = document.getElementById("plusMenu");
const photoInput = document.getElementById("photoInput");
const uploadPhotoBtn = document.getElementById("uploadPhoto");
const recordVoiceBtn = document.getElementById("recordVoice");
const themeToggle = document.getElementById("themeToggle");
const clearChatBtn = document.getElementById("clearChatBtn");
const languageSelector = document.getElementById("languageSelector");

let isTyping = false;
let fetchController = null;
let currentProcessingMsg = null;
let recognition = null;

// --- Theme Toggle Logic ---
function applyTheme(theme) {
    document.body.className = theme === 'dark' ? 'dark-mode' : 'light-mode';
    themeToggle.checked = (theme === 'dark');
}
const savedTheme = localStorage.getItem("theme") || "light";
applyTheme(savedTheme);
localStorage.setItem("theme", savedTheme);

/* Helpers */
function delay(ms) { return new Promise(res => setTimeout(res, ms)); }
function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* Send button modes */
function setSendToStop() {
    sendBtn.innerHTML = `<i class="fas fa-stop"></i>`;
    sendBtn.title = "Stop";
}
function setSendToSend() {
    sendBtn.innerHTML = `<i class="fas fa-paper-plane"></i>`;
    sendBtn.title = "Send";
}

/* Append messages */
function appendMessage(sender, text = "", isProcessing = false) {
    const msg = document.createElement("div");
    msg.className = `message ${sender}`;
    if (isProcessing) {
        msg.classList.add("typing-indicator");
        msg.innerHTML = "<span></span><span></span><span></span>";
    } else {
        msg.textContent = text;
    }
    chatBox.appendChild(msg);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msg;
}

/* Stop typing/fetch */
function stopAll() {
    if (fetchController) { try { fetchController.abort(); } catch {} fetchController = null; }
    isTyping = false;
    if (currentProcessingMsg) { currentProcessingMsg.remove(); currentProcessingMsg = null; }
    setSendToSend();
}

/* Typing effect */
async function typeWithNewlines(element, text) {
    isTyping = true;
    setSendToStop();
    let acc = "";
    for (let i = 0; i < text.length; i++) {
        if (!isTyping) break;
        acc += text[i];
        element.innerHTML = escapeHtml(acc).replace(/\r\n|\r|\n/g, "<br>");
        chatBox.scrollTop = chatBox.scrollHeight;
        await delay(22);
    }
    isTyping = false;
    setSendToSend();
}

/* Send message */
async function sendMessage() {
    const text = userInput.value.trim();
    if (!text) return;

    appendMessage("user", text);
    userInput.value = "";
    if (!plusMenu.classList.contains("hidden")) {
        plusMenu.classList.add("hidden");
        plusBtn.classList.remove("open");
    }

    currentProcessingMsg = appendMessage("bot", "", true);
    setSendToStop();

    fetchController = new AbortController();
    const signal = fetchController.signal;

    try {
        const selectedLang = languageSelector.value;
        const res = await fetch("http://localhost:5000/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text, language: selectedLang }),
            signal,
        });
        const data = await res.json();
        if (currentProcessingMsg) currentProcessingMsg.remove();
        let replyText = data.reply || "Sorry, no response.";
        const botEl = appendMessage("bot", "");
        await typeWithNewlines(botEl, replyText.trim());
    } catch (err) {
        if (currentProcessingMsg) currentProcessingMsg.remove();
        const errorMessage = err.name === "AbortError" ? "⏸️ Stopped by user." : "⚠️ Error connecting to backend.";
        appendMessage("bot", errorMessage);
    } finally {
        fetchController = null;
        isTyping = false;
        setSendToSend();
    }
}


// --- Event Listeners ---
themeToggle.addEventListener("change", () => {
    const newTheme = themeToggle.checked ? "dark" : "light";
    applyTheme(newTheme);
    localStorage.setItem("theme", newTheme);
});

plusBtn.addEventListener("click", () => {
    plusBtn.classList.toggle("open");
    plusMenu.classList.toggle("hidden");
});

clearChatBtn.addEventListener("click", () => {
    chatBox.innerHTML = "";
});

sendBtn.addEventListener("click", () => {
    if (fetchController || isTyping) stopAll(); else sendMessage();
});

userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

/* Quick buttons */
const promptMap = {
    'en-IN': {
        earthquake: "I'm in an earthquake RIGHT NOW. Give short, numbered, life-saving steps I should follow immediately.",
        flood: "I'm in a flood situation. Give short, numbered, life-saving steps I should follow immediately.",
        fire: "There's a fire nearby. Give short, numbered evacuation and safety steps.",
        cyclone: "A cyclone is happening. Provide short, numbered steps for safety and evacuation.",
        heatwave: "We're in a heatwave. Provide concise, numbered safety and hydration steps.",
    },
    'hi-IN': {
        earthquake: "मैं अभी भूकंप में हूँ। मुझे तुरंत पालन करने के लिए छोटे, क्रमांकित, जीवन रक्षक कदम बताएं।",
        flood: "मैं बाढ़ की स्थिति में हूँ। मुझे तुरंत पालन करने के लिए छोटे, क्रमांकित, जीवन रक्षक कदम बताएं।",
        fire: "आस-पास आग लगी है। छोटे, क्रमांकित निकासी और सुरक्षा कदम बताएं।",
        cyclone: "चक्रवात आ रहा है। सुरक्षा और निकासी के लिए छोटे, क्रमांकित कदम प्रदान करें।",
        heatwave: "हम लू की चपेट में हैं। संक्षिप्त, क्रमांकित सुरक्षा और हाइड्रेशन के उपाय बताएं।",
    }
};

function sendQuickMessage(type) {
    const selectedLang = languageSelector.value;
    const promptsForLang = promptMap[selectedLang] || promptMap['en-IN'];
    
    userInput.value = promptsForLang[type] || "Tell me about safety.";
    setTimeout(() => sendMessage(), 100);
}
window.sendQuickMessage = sendQuickMessage;

/* -------- Voice Input -------- */
recordVoiceBtn.addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        appendMessage("bot", "❌ Speech Recognition not supported.");
        return;
    }
    recognition = new SpeechRecognition();
    
    const selectedLangCode = languageSelector.value;
    recognition.lang = selectedLangCode;

    const selectedOption = languageSelector.options[languageSelector.selectedIndex];
    const selectedLangName = selectedOption.text.split(" ")[0];

    const listeningEl = appendMessage("bot", `🎤 Listening in ${selectedLangName}...`);

    recognition.onresult = (e) => {
        listeningEl.remove();
        const transcript = e.results[0][0].transcript;
        appendMessage("user", "🗣 " + transcript);
        
        userInput.value = transcript; 
        sendMessage();
    };
    recognition.onerror = (err) => { listeningEl.textContent = "⚠️ Voice error: " + err.error; };
    recognition.start();
});

/* Photo Upload */
uploadPhotoBtn.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", async () => {
    if (photoInput.files.length > 0) {
        const f = photoInput.files[0];
        appendMessage("user", "📷 " + f.name);
        const formData = new FormData();
        formData.append("photo", f);
        const processingMsg = appendMessage("bot", "", true);
        try {
            const res = await fetch("http://localhost:5000/analyze-photo", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            processingMsg.remove();
            const botEl = appendMessage("bot", "");
            await typeWithNewlines(botEl, data.analysis || "Could not analyze image.");
        } catch (err) {
            processingMsg.remove();
            appendMessage("bot", "⚠️ Error uploading or analyzing photo.");
        } finally {
            photoInput.value = "";
        }
    }
});