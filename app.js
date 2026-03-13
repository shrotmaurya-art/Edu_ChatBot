// ============================
// FlexiStudy - Educational Chatbot
// ============================

// --- Configuration ---
const CONFIG = {
    apiKeys: (typeof CONFIG_KEYS !== 'undefined') ? CONFIG_KEYS : [
        'ENTER_YOUR_GROQ_API_KEY_HERE',
        'ENTER_YOUR_SECOND_GROQ_API_KEY_HERE'
    ],
    currentKeyIndex: 0,
    apiUrl: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
    maxTokens: 4096,
    temperature: 0.7,
    systemPrompt: `You are FlexiStudy, a premium educational AI assistant. You ONLY answer questions related to academics and education, including: science, mathematics, programming, history, geography, physics, biology, chemistry, literature, and related academic subjects.

IMPORTANT RULES:
1. If a user asks something NOT related to education or academics, respond EXACTLY with: "I am an educational assistant and can only answer academic questions. Please ask me about science, math, programming, history, geography, physics, biology, or other academic topics!"
2. Structure your answers clearly with this format when appropriate:
   **Title** (use ## for the main heading)
   **Explanation** (clear, concise explanation)
   **Steps** (numbered steps if the concept involves a process)
   **Formula** (if math/physics, wrap formulas in backticks like \`a² + b² = c²\`)
   **Example** (provide practical examples)
   **Summary** (brief recap)

3. For programming questions, always include code examples wrapped in triple backticks with the language name.
4. Use **bold** for important terms and concepts.
5. Use bullet points and numbered lists for clarity.
6. When a concept would benefit from a visual diagram, include a special marker: [DIAGRAM:type:description] where type is one of: triangle, flowchart, circuit, cell, graph, coordinate, tree, venn, timeline. For example: [DIAGRAM:triangle:right triangle with sides a=3, b=4, c=5]
7. Keep explanations student-friendly - assume the student wants to truly understand the concept.
8. For math formulas, use clear notation and explain each variable.`
};

// --- State ---
let state = {
    chats: JSON.parse(localStorage.getItem('flexistudy_chats') || '[]'),
    currentChatId: null,
    isLoading: false,
    theme: localStorage.getItem('flexistudy_theme') || 'light'
};

// --- DOM Elements ---
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const elements = {
    sidebar: $('#sidebar'),
    sidebarOverlay: $('#sidebarOverlay'),
    sidebarCloseBtn: $('#sidebarCloseBtn'),
    menuBtn: $('#menuBtn'),
    newChatBtn: $('#newChatBtn'),
    clearHistoryBtn: $('#clearHistoryBtn'),
    themeToggle: $('#themeToggle'),
    chatContainer: $('#chatContainer'),
    messages: $('#messages'),
    welcomeScreen: $('#welcomeScreen'),
    messageInput: $('#messageInput'),
    sendBtn: $('#sendBtn'),
    historyList: $('#historyList'),
    chatTitle: $('#chatTitle'),
    subjectChips: $('#subjectChips')
};

// --- Initialize ---
function init() {
    applyTheme(state.theme);
    renderHistory();
    setupEventListeners();

    // If there are existing chats, load the most recent one
    if (state.chats.length > 0) {
        loadChat(state.chats[0].id);
    }
}

// --- Event Listeners ---
function setupEventListeners() {
    // Send message
    elements.sendBtn.addEventListener('click', sendMessage);
    elements.messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Auto-resize textarea
    elements.messageInput.addEventListener('input', () => {
        elements.messageInput.style.height = 'auto';
        elements.messageInput.style.height = Math.min(elements.messageInput.scrollHeight, 150) + 'px';
        elements.sendBtn.classList.toggle('active', elements.messageInput.value.trim().length > 0);
        elements.sendBtn.disabled = elements.messageInput.value.trim().length === 0;
    });

    // Sidebar toggle
    elements.menuBtn.addEventListener('click', () => toggleSidebar(true));
    elements.sidebarCloseBtn.addEventListener('click', () => toggleSidebar(false));
    elements.sidebarOverlay.addEventListener('click', () => toggleSidebar(false));

    // New chat
    elements.newChatBtn.addEventListener('click', startNewChat);

    // Clear history
    elements.clearHistoryBtn.addEventListener('click', clearAllHistory);

    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Quick prompts
    $$('.quick-prompt').forEach(btn => {
        btn.addEventListener('click', () => {
            elements.messageInput.value = btn.dataset.prompt;
            elements.sendBtn.classList.add('active');
            elements.sendBtn.disabled = false;
            sendMessage();
        });
    });

    // Subject chips
    $$('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            $$('.chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            filterHistory(chip.dataset.subject);
        });
    });
}

// --- Theme ---
function toggleTheme() {
    const newTheme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme(newTheme);
}

function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('flexistudy_theme', theme);
}

// --- Sidebar ---
function toggleSidebar(open) {
    elements.sidebar.classList.toggle('open', open);
    elements.sidebarOverlay.classList.toggle('active', open);
}

// --- Chat Management ---
function startNewChat() {
    state.currentChatId = null;
    elements.chatTitle.textContent = 'Educational Assistant';
    elements.messages.innerHTML = '';
    elements.messages.appendChild(createWelcomeScreen());
    elements.messageInput.value = '';
    elements.sendBtn.classList.remove('active');
    elements.sendBtn.disabled = true;
    toggleSidebar(false);

    // Deselect active history item
    $$('.history-item').forEach(item => item.classList.remove('active'));
}

function createWelcomeScreen() {
    const welcome = document.createElement('div');
    welcome.className = 'welcome-screen';
    welcome.id = 'welcomeScreen';
    welcome.innerHTML = `
        <div class="welcome-icon">
            <svg viewBox="0 0 64 64" fill="none">
                <rect x="6" y="8" width="36" height="48" rx="4" stroke="currentColor" stroke-width="3"/>
                <rect x="22" y="8" width="36" height="48" rx="4" stroke="currentColor" stroke-width="3" fill="var(--bg-primary)"/>
                <line x1="28" y1="20" x2="50" y2="20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="28" y1="28" x2="50" y2="28" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="28" y1="36" x2="44" y2="36" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="28" y1="44" x2="40" y2="44" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
            </svg>
        </div>
        <h2 class="welcome-title">Welcome to FlexiStudy</h2>
        <p class="welcome-subtitle">Your AI-powered educational assistant. Ask me anything about science, mathematics, programming, history, geography, physics, or biology!</p>
        <div class="quick-prompts">
            <button class="quick-prompt" data-prompt="Explain the Pythagorean theorem with a diagram">
                <span class="qp-icon">📐</span><span class="qp-text">Pythagorean theorem</span>
            </button>
            <button class="quick-prompt" data-prompt="How does photosynthesis work? Include a diagram">
                <span class="qp-icon">🌱</span><span class="qp-text">Photosynthesis</span>
            </button>
            <button class="quick-prompt" data-prompt="Explain a for loop in Python with examples">
                <span class="qp-icon">💻</span><span class="qp-text">Python for loops</span>
            </button>
            <button class="quick-prompt" data-prompt="What caused World War I?">
                <span class="qp-icon">📜</span><span class="qp-text">Causes of WWI</span>
            </button>
            <button class="quick-prompt" data-prompt="Explain Newton's laws of motion with diagrams">
                <span class="qp-icon">⚛️</span><span class="qp-text">Newton's Laws</span>
            </button>
            <button class="quick-prompt" data-prompt="Describe the structure of an animal cell with a diagram">
                <span class="qp-icon">🧬</span><span class="qp-text">Animal Cell Structure</span>
            </button>
        </div>
    `;

    // Re-attach quick prompt listeners
    setTimeout(() => {
        welcome.querySelectorAll('.quick-prompt').forEach(btn => {
            btn.addEventListener('click', () => {
                elements.messageInput.value = btn.dataset.prompt;
                elements.sendBtn.classList.add('active');
                elements.sendBtn.disabled = false;
                sendMessage();
            });
        });
    }, 0);

    return welcome;
}

function createChat(firstMessage) {
    const chat = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
        title: firstMessage.substring(0, 50),
        subject: detectSubject(firstMessage),
        messages: [],
        createdAt: new Date().toISOString()
    };
    state.chats.unshift(chat);
    state.currentChatId = chat.id;
    saveChats();
    renderHistory();
    return chat;
}

function loadChat(chatId) {
    const chat = state.chats.find(c => c.id === chatId);
    if (!chat) return;

    state.currentChatId = chatId;
    elements.chatTitle.textContent = chat.title;
    elements.messages.innerHTML = '';

    // Re-render all messages
    chat.messages.forEach(msg => {
        appendMessage(msg.role, msg.content, false);
    });

    scrollToBottom();
    toggleSidebar(false);

    // Highlight active history item
    $$('.history-item').forEach(item => {
        item.classList.toggle('active', item.dataset.id === chatId);
    });
}

function deleteChat(chatId) {
    state.chats = state.chats.filter(c => c.id !== chatId);
    saveChats();
    renderHistory();

    if (state.currentChatId === chatId) {
        startNewChat();
    }
}

function clearAllHistory() {
    if (state.chats.length === 0) return;
    state.chats = [];
    saveChats();
    renderHistory();
    startNewChat();
}

function saveChats() {
    localStorage.setItem('flexistudy_chats', JSON.stringify(state.chats));
}

function detectSubject(text) {
    const lower = text.toLowerCase();
    const subjects = {
        math: ['math', 'algebra', 'geometry', 'calculus', 'equation', 'theorem', 'formula', 'trigonometry', 'arithmetic', 'fraction', 'integral', 'derivative'],
        science: ['science', 'experiment', 'hypothesis', 'molecule', 'atom', 'element', 'chemical', 'reaction'],
        physics: ['physics', 'force', 'motion', 'energy', 'gravity', 'newton', 'velocity', 'acceleration', 'wave', 'electric', 'circuit', 'quantum'],
        biology: ['biology', 'cell', 'dna', 'gene', 'organism', 'evolution', 'photosynthesis', 'mitosis', 'ecology', 'anatomy'],
        programming: ['programming', 'code', 'python', 'javascript', 'java', 'function', 'loop', 'array', 'algorithm', 'variable', 'html', 'css', 'react', 'database'],
        history: ['history', 'war', 'civilization', 'empire', 'revolution', 'century', 'ancient', 'medieval'],
        geography: ['geography', 'continent', 'country', 'ocean', 'climate', 'mountain', 'river', 'population', 'map']
    };

    for (const [subject, keywords] of Object.entries(subjects)) {
        if (keywords.some(kw => lower.includes(kw))) return subject;
    }
    return 'general';
}

// --- History Rendering ---
function renderHistory() {
    const list = elements.historyList;
    list.innerHTML = '';

    if (state.chats.length === 0) {
        list.innerHTML = '<p style="font-size: 0.8rem; color: var(--text-tertiary); padding: 16px 8px; text-align: center;">No conversations yet</p>';
        return;
    }

    state.chats.forEach(chat => {
        const item = document.createElement('div');
        item.className = 'history-item' + (chat.id === state.currentChatId ? ' active' : '');
        item.dataset.id = chat.id;
        item.dataset.subject = chat.subject || 'general';
        item.innerHTML = `
            <svg class="history-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span class="history-item-text">${escapeHtml(chat.title)}</span>
            <button class="history-item-delete" title="Delete chat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;

        item.addEventListener('click', (e) => {
            if (e.target.closest('.history-item-delete')) return;
            loadChat(chat.id);
        });

        item.querySelector('.history-item-delete').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteChat(chat.id);
        });

        list.appendChild(item);
    });
}

function filterHistory(subject) {
    $$('.history-item').forEach(item => {
        if (subject === 'all' || item.dataset.subject === subject) {
            item.style.display = '';
        } else {
            item.style.display = 'none';
        }
    });
}

// --- Message Sending ---
async function sendMessage() {
    const text = elements.messageInput.value.trim();
    if (!text || state.isLoading) return;

    // Remove welcome screen
    const welcome = elements.messages.querySelector('.welcome-screen');
    if (welcome) welcome.remove();

    // Create or get chat
    let chat;
    if (!state.currentChatId) {
        chat = createChat(text);
    } else {
        chat = state.chats.find(c => c.id === state.currentChatId);
    }

    // Add user message
    chat.messages.push({ role: 'user', content: text });
    appendMessage('user', text);
    saveChats();

    // Clear input
    elements.messageInput.value = '';
    elements.messageInput.style.height = 'auto';
    elements.sendBtn.classList.remove('active');
    elements.sendBtn.disabled = true;

    // Show typing indicator
    state.isLoading = true;
    showTypingIndicator();

    try {
        const response = await callGroqAPI(chat.messages);
        hideTypingIndicator();

        chat.messages.push({ role: 'assistant', content: response });
        appendMessage('assistant', response);
        saveChats();

        // Update chat title from first exchange
        if (chat.messages.length === 2) {
            chat.title = text.substring(0, 50);
            saveChats();
            renderHistory();
            elements.chatTitle.textContent = chat.title;
        }
    } catch (error) {
        hideTypingIndicator();
        const errorMsg = `Sorry, I encountered an error: ${error.message}. Please try again.`;
        appendMessage('assistant', errorMsg);
    }

    state.isLoading = false;
    scrollToBottom();
}

// --- Groq API ---
async function callGroqAPI(messages, retryCount = 0) {
    const apiKey = CONFIG.apiKeys[CONFIG.currentKeyIndex];

    const apiMessages = [
        { role: 'system', content: CONFIG.systemPrompt },
        ...messages.map(m => ({ role: m.role, content: m.content }))
    ];

    try {
        const response = await fetch(CONFIG.apiUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: CONFIG.model,
                messages: apiMessages,
                max_tokens: CONFIG.maxTokens,
                temperature: CONFIG.temperature
            })
        });

        if (response.status === 429 && retryCount < CONFIG.apiKeys.length - 1) {
            // Rate limited — switch to next key
            CONFIG.currentKeyIndex = (CONFIG.currentKeyIndex + 1) % CONFIG.apiKeys.length;
            console.log(`Rate limited. Switching to API key ${CONFIG.currentKeyIndex + 1}`);
            return callGroqAPI(messages, retryCount + 1);
        }

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0]?.message?.content || 'No response received.';
    } catch (error) {
        if (error.message.includes('fetch') && retryCount < CONFIG.apiKeys.length - 1) {
            CONFIG.currentKeyIndex = (CONFIG.currentKeyIndex + 1) % CONFIG.apiKeys.length;
            return callGroqAPI(messages, retryCount + 1);
        }
        throw error;
    }
}

// --- Message Rendering ---
function appendMessage(role, content, animate = true) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    if (animate) messageDiv.style.animation = 'slideUp 0.3s ease';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? 'U' : 'F';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';

    if (role === 'assistant') {
        bubble.innerHTML = renderMarkdown(content);
        // Process any diagram markers
        setTimeout(() => renderDiagrams(bubble), 50);
    } else {
        bubble.textContent = content;
    }

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(bubble);
    elements.messages.appendChild(messageDiv);

    scrollToBottom();
}

function showTypingIndicator() {
    const indicator = document.createElement('div');
    indicator.className = 'typing-indicator';
    indicator.id = 'typingIndicator';
    indicator.innerHTML = `
        <div class="message-avatar">F</div>
        <div class="typing-dots">
            <span></span><span></span><span></span>
        </div>
    `;
    elements.messages.appendChild(indicator);
    scrollToBottom();
}

function hideTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
}

function scrollToBottom() {
    requestAnimationFrame(() => {
        elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
    });
}

// --- Markdown Renderer ---
function renderMarkdown(text) {
    if (!text) return '';

    let html = escapeHtml(text);

    // Code blocks (```lang ... ```)
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
        return `<div class="code-block-wrapper"><button class="copy-code-btn" onclick="copyCode(this)">Copy</button><pre><code class="language-${lang}">${code.trim()}</code></pre></div>`;
    });

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Headers
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^# (.+)$/gm, '<h3>$1</h3>');

    // Bold
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Italic
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Formulas (detect common math patterns)
    html = html.replace(/(?:^|\n)Formula:\s*(.+)/gi, '<div class="formula">$1</div>');

    // Numbered lists
    html = html.replace(/(?:^|\n)(\d+)\.\s+(.+)/g, (m, num, text) => `<li>${text}</li>`);
    html = html.replace(/((?:<li>.*<\/li>\s*)+)/g, '<ol>$1</ol>');

    // Bullet lists
    html = html.replace(/(?:^|\n)[-•]\s+(.+)/g, '<li>$1</li>');
    html = html.replace(/((?:<li>.*<\/li>\s*)+)/g, (match) => {
        if (!match.includes('<ol>')) return `<ul>${match}</ul>`;
        return match;
    });

    // Line breaks
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');

    // Wrap in paragraph
    if (!html.startsWith('<')) {
        html = `<p>${html}</p>`;
    }

    return html;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// --- Copy Code ---
window.copyCode = function(btn) {
    const code = btn.nextElementSibling.textContent;
    navigator.clipboard.writeText(code).then(() => {
        btn.textContent = 'Copied!';
        setTimeout(() => btn.textContent = 'Copy', 2000);
    });
};

// --- Diagram Rendering ---
function renderDiagrams(bubble) {
    const html = bubble.innerHTML;
    const diagramRegex = /\[DIAGRAM:(\w+):([^\]]+)\]/g;
    let match;

    while ((match = diagramRegex.exec(html)) !== null) {
        const type = match[1];
        const description = match[2];
        const diagramHtml = generateDiagram(type, description);

        bubble.innerHTML = bubble.innerHTML.replace(match[0], diagramHtml);
    }

    // Also detect common diagram-worthy content and render them
    detectAndRenderInlineDiagrams(bubble);
}

function generateDiagram(type, description) {
    const container = `<div class="diagram-container">`;
    const endContainer = `</div>`;

    switch (type.toLowerCase()) {
        case 'triangle':
            return container + generateTriangleSVG(description) + endContainer;
        case 'flowchart':
            return container + generateFlowchartSVG(description) + endContainer;
        case 'circuit':
            return container + generateCircuitSVG(description) + endContainer;
        case 'cell':
            return container + generateCellSVG(description) + endContainer;
        case 'graph':
        case 'coordinate':
            return container + generateGraphSVG(description) + endContainer;
        case 'tree':
            return container + generateTreeSVG(description) + endContainer;
        case 'venn':
            return container + generateVennSVG(description) + endContainer;
        case 'timeline':
            return container + generateTimelineSVG(description) + endContainer;
        default:
            return container + generateGenericSVG(description) + endContainer;
    }
}

function generateTriangleSVG(desc) {
    // Parse dimensions from description if available
    const sideMatch = desc.match(/a\s*=\s*(\d+)/);
    const sideB = desc.match(/b\s*=\s*(\d+)/);
    const sideC = desc.match(/c\s*=\s*(\d+)/);

    const a = sideMatch ? sideMatch[1] : '3';
    const b = sideB ? sideB[1] : '4';
    const c = sideC ? sideC[1] : '5';

    return `
        <svg viewBox="0 0 300 250" xmlns="http://www.w3.org/2000/svg" style="max-width: 300px;">
            <defs>
                <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7" fill="var(--brand-primary)"/>
                </marker>
            </defs>
            <!-- Triangle -->
            <polygon points="40,200 260,200 260,40" fill="none" stroke="var(--brand-primary)" stroke-width="2.5" stroke-linejoin="round"/>
            <!-- Right angle marker -->
            <rect x="240" y="180" width="20" height="20" fill="none" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <!-- Labels -->
            <text x="150" y="225" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="14" font-weight="600">a = ${a}</text>
            <text x="275" y="125" text-anchor="start" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="14" font-weight="600">b = ${b}</text>
            <text x="135" y="110" text-anchor="middle" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="14" font-weight="700">c = ${c}</text>
            <!-- Vertices -->
            <text x="25" y="215" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="13">A</text>
            <text x="270" y="215" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="13">B</text>
            <text x="270" y="30" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="13">C</text>
            <!-- Formula -->
            <text x="150" y="18" text-anchor="middle" fill="var(--brand-primary)" font-family="var(--font-mono)" font-size="13" font-weight="600">a² + b² = c²</text>
        </svg>
    `;
}

function generateFlowchartSVG(desc) {
    return `
        <svg viewBox="0 0 320 360" xmlns="http://www.w3.org/2000/svg" style="max-width: 320px;">
            <!-- Start -->
            <rect x="100" y="10" width="120" height="40" rx="20" fill="var(--brand-primary)" stroke="none"/>
            <text x="160" y="35" text-anchor="middle" fill="white" font-family="var(--font-primary)" font-size="13" font-weight="500">Start</text>
            <!-- Arrow -->
            <line x1="160" y1="50" x2="160" y2="80" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <polygon points="155,78 165,78 160,86" fill="var(--text-tertiary)"/>
            <!-- Process -->
            <rect x="80" y="86" width="160" height="40" rx="8" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="160" y="111" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12">Process Input</text>
            <!-- Arrow -->
            <line x1="160" y1="126" x2="160" y2="156" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <polygon points="155,154 165,154 160,162" fill="var(--text-tertiary)"/>
            <!-- Decision -->
            <polygon points="160,162 240,202 160,242 80,202" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="160" y="206" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12">Condition?</text>
            <!-- Yes label -->
            <text x="250" y="198" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="11" font-weight="600">Yes</text>
            <!-- No label -->
            <text x="62" y="198" fill="#DC3545" font-family="var(--font-primary)" font-size="11" font-weight="600">No</text>
            <!-- Yes arrow (right then down) -->
            <line x1="240" y1="202" x2="280" y2="202" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="280" y1="202" x2="280" y2="290" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="280" y1="290" x2="220" y2="290" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <polygon points="222,285 222,295 214,290" fill="var(--text-tertiary)"/>
            <!-- No arrow (left then down) -->
            <line x1="80" y1="202" x2="40" y2="202" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="40" y1="202" x2="40" y2="290" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="40" y1="290" x2="100" y2="290" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <polygon points="98,285 98,295 106,290" fill="var(--text-tertiary)"/>
            <!-- End -->
            <rect x="100" y="270" width="120" height="40" rx="20" fill="var(--brand-primary)" stroke="none"/>
            <text x="160" y="295" text-anchor="middle" fill="white" font-family="var(--font-primary)" font-size="13" font-weight="500">End</text>
        </svg>
    `;
}

function generateCircuitSVG(desc) {
    return `
        <svg viewBox="0 0 340 220" xmlns="http://www.w3.org/2000/svg" style="max-width: 340px;">
            <!-- Battery -->
            <line x1="40" y1="60" x2="40" y2="160" stroke="var(--text-primary)" stroke-width="2"/>
            <line x1="40" y1="60" x2="100" y2="60" stroke="var(--text-primary)" stroke-width="2"/>
            <line x1="40" y1="160" x2="100" y2="160" stroke="var(--text-primary)" stroke-width="2"/>
            <!-- Battery symbol -->
            <line x1="20" y1="95" x2="60" y2="95" stroke="var(--brand-primary)" stroke-width="3"/>
            <line x1="28" y1="115" x2="52" y2="115" stroke="var(--brand-primary)" stroke-width="3"/>
            <text x="40" y="140" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="10">Battery</text>
            <!-- Resistor -->
            <line x1="100" y1="60" x2="130" y2="60" stroke="var(--text-primary)" stroke-width="2"/>
            <polyline points="130,60 135,45 145,75 155,45 165,75 175,45 185,75 190,60" fill="none" stroke="var(--brand-primary)" stroke-width="2"/>
            <line x1="190" y1="60" x2="240" y2="60" stroke="var(--text-primary)" stroke-width="2"/>
            <text x="160" y="90" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="10">Resistor (R)</text>
            <!-- LED / Bulb -->
            <circle cx="280" cy="110" r="22" fill="none" stroke="var(--brand-primary)" stroke-width="2"/>
            <line x1="268" y1="98" x2="292" y2="122" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <line x1="292" y1="98" x2="268" y2="122" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="280" y="148" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="10">Bulb</text>
            <!-- Wires -->
            <line x1="240" y1="60" x2="280" y2="60" stroke="var(--text-primary)" stroke-width="2"/>
            <line x1="280" y1="60" x2="280" y2="88" stroke="var(--text-primary)" stroke-width="2"/>
            <line x1="280" y1="132" x2="280" y2="160" stroke="var(--text-primary)" stroke-width="2"/>
            <line x1="100" y1="160" x2="280" y2="160" stroke="var(--text-primary)" stroke-width="2"/>
            <!-- Switch -->
            <circle cx="100" cy="160" r="4" fill="var(--brand-primary)"/>
            <line x1="100" y1="160" x2="130" y2="145" stroke="var(--brand-primary)" stroke-width="2"/>
            <circle cx="140" cy="160" r="4" fill="var(--brand-primary)"/>
            <text x="120" y="185" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="10">Switch</text>
            <!-- Current direction -->
            <text x="170" y="20" text-anchor="middle" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="11" font-weight="600">Current Flow →</text>
        </svg>
    `;
}

function generateCellSVG(desc) {
    const isAnimal = desc.toLowerCase().includes('animal') || !desc.toLowerCase().includes('plant');
    return `
        <svg viewBox="0 0 360 320" xmlns="http://www.w3.org/2000/svg" style="max-width: 360px;">
            <!-- Cell membrane -->
            <ellipse cx="180" cy="160" rx="160" ry="130" fill="none" stroke="var(--brand-primary)" stroke-width="2.5" stroke-dasharray="${isAnimal ? 'none' : '8,3'}"/>
            ${!isAnimal ? '<ellipse cx="180" cy="160" rx="165" ry="135" fill="none" stroke="var(--brand-primary)" stroke-width="2" opacity="0.5"/>' : ''}
            <!-- Nucleus -->
            <ellipse cx="180" cy="150" rx="50" ry="42" fill="none" stroke="var(--text-primary)" stroke-width="2"/>
            <ellipse cx="180" cy="150" rx="15" ry="12" fill="var(--brand-primary)" opacity="0.3" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="180" y="155" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="9" font-weight="600">Nucleolus</text>
            <text x="180" y="200" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">Nucleus</text>
            <!-- Mitochondria -->
            <ellipse cx="80" cy="100" rx="25" ry="12" fill="none" stroke="#E07B5F" stroke-width="1.5" transform="rotate(-20 80 100)"/>
            <path d="M 60 100 Q 70 92 80 100 Q 90 108 100 100" fill="none" stroke="#E07B5F" stroke-width="1" transform="rotate(-20 80 100)"/>
            <text x="80" y="75" text-anchor="middle" fill="#E07B5F" font-family="var(--font-primary)" font-size="9">Mitochondria</text>
            <!-- ER -->
            <path d="M 260 90 Q 280 100 260 110 Q 280 120 260 130" fill="none" stroke="#7B68AE" stroke-width="1.5"/>
            <text x="275" y="80" text-anchor="middle" fill="#7B68AE" font-family="var(--font-primary)" font-size="9">ER</text>
            <!-- Ribosomes -->
            <circle cx="240" cy="140" r="3" fill="#4A90D9"/>
            <circle cx="250" cy="148" r="3" fill="#4A90D9"/>
            <circle cx="235" cy="152" r="3" fill="#4A90D9"/>
            <text x="262" y="155" fill="#4A90D9" font-family="var(--font-primary)" font-size="8">Ribosomes</text>
            <!-- Golgi -->
            <path d="M 90 210 Q 120 200 90 220 Q 120 215 90 230" fill="none" stroke="#D4A843" stroke-width="1.5"/>
            <text x="80" y="250" text-anchor="middle" fill="#D4A843" font-family="var(--font-primary)" font-size="9">Golgi Body</text>
            <!-- Vacuole -->
            <circle cx="270" cy="210" r="${isAnimal ? '18' : '35'}" fill="var(--brand-primary)" opacity="0.1" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="270" y="${isAnimal ? '240' : '215'}" text-anchor="middle" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="9">${isAnimal ? 'Vacuole' : 'Central Vacuole'}</text>
            <!-- Label -->
            <text x="180" y="305" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12" font-weight="600">${isAnimal ? 'Animal' : 'Plant'} Cell</text>
            <!-- Membrane label -->
            <text x="320" y="50" text-anchor="end" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="9">${isAnimal ? 'Cell Membrane' : 'Cell Wall'}</text>
            <line x1="305" y1="53" x2="290" y2="65" stroke="var(--brand-primary)" stroke-width="1" stroke-dasharray="3,2"/>
        </svg>
    `;
}

function generateGraphSVG(desc) {
    return `
        <svg viewBox="0 0 300 260" xmlns="http://www.w3.org/2000/svg" style="max-width: 300px;">
            <!-- Axes -->
            <line x1="40" y1="220" x2="280" y2="220" stroke="var(--text-primary)" stroke-width="1.5"/>
            <line x1="40" y1="220" x2="40" y2="20" stroke="var(--text-primary)" stroke-width="1.5"/>
            <!-- Arrowheads -->
            <polygon points="280,216 280,224 288,220" fill="var(--text-primary)"/>
            <polygon points="36,20 44,20 40,12" fill="var(--text-primary)"/>
            <!-- Grid lines -->
            <line x1="40" y1="180" x2="280" y2="180" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="40" y1="140" x2="280" y2="140" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="40" y1="100" x2="280" y2="100" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="40" y1="60" x2="280" y2="60" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="100" y1="20" x2="100" y2="220" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="160" y1="20" x2="160" y2="220" stroke="var(--border-light)" stroke-width="0.5"/>
            <line x1="220" y1="20" x2="220" y2="220" stroke="var(--border-light)" stroke-width="0.5"/>
            <!-- Example curve: y = x² -->
            <path d="M 40,220 Q 100,200 130,140 Q 160,80 200,50 Q 230,30 260,25" fill="none" stroke="var(--brand-primary)" stroke-width="2.5" stroke-linecap="round"/>
            <!-- Data points -->
            <circle cx="40" cy="220" r="4" fill="var(--brand-primary)"/>
            <circle cx="100" cy="200" r="4" fill="var(--brand-primary)"/>
            <circle cx="130" cy="140" r="4" fill="var(--brand-primary)"/>
            <circle cx="200" cy="50" r="4" fill="var(--brand-primary)"/>
            <!-- Labels -->
            <text x="160" y="248" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12">x-axis</text>
            <text x="15" y="120" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12" transform="rotate(-90 15 120)">y-axis</text>
        </svg>
    `;
}

function generateTreeSVG(desc) {
    return `
        <svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg" style="max-width: 320px;">
            <!-- Root -->
            <rect x="120" y="10" width="80" height="32" rx="6" fill="var(--brand-primary)" stroke="none"/>
            <text x="160" y="30" text-anchor="middle" fill="white" font-family="var(--font-primary)" font-size="11" font-weight="500">Root</text>
            <!-- Level 1 lines -->
            <line x1="160" y1="42" x2="80" y2="75" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="160" y1="42" x2="240" y2="75" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <!-- Level 1 nodes -->
            <rect x="40" y="75" width="80" height="32" rx="6" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="80" y="95" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">Left</text>
            <rect x="200" y="75" width="80" height="32" rx="6" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="240" y="95" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">Right</text>
            <!-- Level 2 lines -->
            <line x1="80" y1="107" x2="40" y2="145" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="80" y1="107" x2="120" y2="145" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="240" y1="107" x2="200" y2="145" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <line x1="240" y1="107" x2="280" y2="145" stroke="var(--text-tertiary)" stroke-width="1.5"/>
            <!-- Level 2 nodes -->
            <circle cx="40" cy="160" r="18" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="40" y="164" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">A</text>
            <circle cx="120" cy="160" r="18" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="120" y="164" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">B</text>
            <circle cx="200" cy="160" r="18" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="200" y="164" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">C</text>
            <circle cx="280" cy="160" r="18" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="280" y="164" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10">D</text>
            <!-- Label -->
            <text x="160" y="220" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="11">Binary Tree Structure</text>
        </svg>
    `;
}

function generateVennSVG(desc) {
    return `
        <svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg" style="max-width: 320px;">
            <!-- Circle A -->
            <circle cx="130" cy="120" r="80" fill="var(--brand-primary)" opacity="0.15" stroke="var(--brand-primary)" stroke-width="2"/>
            <!-- Circle B -->
            <circle cx="210" cy="120" r="80" fill="#E07B5F" opacity="0.15" stroke="#E07B5F" stroke-width="2"/>
            <!-- Labels -->
            <text x="95" y="120" text-anchor="middle" fill="var(--brand-primary)" font-family="var(--font-primary)" font-size="14" font-weight="600">Set A</text>
            <text x="245" y="120" text-anchor="middle" fill="#E07B5F" font-family="var(--font-primary)" font-size="14" font-weight="600">Set B</text>
            <text x="170" y="125" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12" font-weight="600">A∩B</text>
            <text x="170" y="230" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="11">Venn Diagram</text>
        </svg>
    `;
}

function generateTimelineSVG(desc) {
    return `
        <svg viewBox="0 0 400 160" xmlns="http://www.w3.org/2000/svg" style="max-width: 400px;">
            <!-- Horizontal line -->
            <line x1="20" y1="80" x2="380" y2="80" stroke="var(--brand-primary)" stroke-width="2.5"/>
            <!-- Events -->
            <circle cx="60" cy="80" r="6" fill="var(--brand-primary)"/>
            <text x="60" y="65" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10" font-weight="600">Event 1</text>
            <text x="60" y="105" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="9">Start</text>

            <circle cx="150" cy="80" r="6" fill="var(--brand-primary)"/>
            <text x="150" y="65" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10" font-weight="600">Event 2</text>
            <text x="150" y="105" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="9">Phase 1</text>

            <circle cx="250" cy="80" r="6" fill="var(--brand-primary)"/>
            <text x="250" y="65" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10" font-weight="600">Event 3</text>
            <text x="250" y="105" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="9">Phase 2</text>

            <circle cx="340" cy="80" r="6" fill="var(--brand-primary)"/>
            <text x="340" y="65" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="10" font-weight="600">Event 4</text>
            <text x="340" y="105" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="9">End</text>

            <!-- Arrowhead -->
            <polygon points="378,76 378,84 386,80" fill="var(--brand-primary)"/>
            <text x="200" y="145" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="11">Timeline</text>
        </svg>
    `;
}

function generateGenericSVG(desc) {
    return `
        <svg viewBox="0 0 280 100" xmlns="http://www.w3.org/2000/svg" style="max-width: 280px;">
            <rect x="10" y="10" width="260" height="80" rx="12" fill="var(--bg-tertiary)" stroke="var(--brand-primary)" stroke-width="1.5"/>
            <text x="140" y="45" text-anchor="middle" fill="var(--text-primary)" font-family="var(--font-primary)" font-size="12" font-weight="500">Diagram</text>
            <text x="140" y="65" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-primary)" font-size="10">${escapeHtml(desc.substring(0, 40))}</text>
        </svg>
    `;
}

// Detect common patterns that could use diagrams
function detectAndRenderInlineDiagrams(bubble) {
    const text = bubble.textContent || '';

    // Detect Pythagorean-related content
    if (/a²\s*\+\s*b²\s*=\s*c²/i.test(text) && !bubble.querySelector('.diagram-container')) {
        // Only add if there's no existing diagram
        const lastP = bubble.querySelector('p:last-of-type') || bubble;
        if (!bubble.innerHTML.includes('diagram-container')) {
            const diagramHTML = generateDiagram('triangle', 'right triangle with sides a=3, b=4, c=5');
            const div = document.createElement('div');
            div.innerHTML = diagramHTML;
            bubble.appendChild(div.firstElementChild);
        }
    }
}

// --- Initialize on DOM ready ---
document.addEventListener('DOMContentLoaded', init);
