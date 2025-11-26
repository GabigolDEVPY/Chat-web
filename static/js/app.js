// Conecta ao servidor WebSocket
const socket = io();

// Estado da aplicação
let currentConversation = null;
let currentChatType = null; // 'conversation' ou 'user'
let typingTimeout;
let isTyping = false;
let conversations = [];
let users = [];

// Elementos DOM
const notification = document.getElementById('notification');
const welcomeScreen = document.getElementById('welcomeScreen');
const chatView = document.getElementById('chatView');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const typingIndicator = document.getElementById('typingIndicator');
const conversationsList = document.getElementById('conversationsList');
const usersList = document.getElementById('usersList');
const searchUsers = document.getElementById('searchUsers');

// Notificações do Navegador
let notificationPermission = 'default';
let isPageVisible = true;

// Áudio de Notificação
let notificationSound = null;
let soundEnabled = true;

// Cria o som de notificação usando Web Audio API
function createNotificationSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        // Configura o som (frequência agradável)
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        // Envelope do som (fade in/out suave)
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.15);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.15);
        
        return audioContext;
    } catch (error) {
        console.error('Erro ao criar som de notificação:', error);
        // Fallback: usa elemento de áudio HTML
        return createFallbackSound();
    }
}

// Fallback: cria um elemento de áudio simples
function createFallbackSound() {
    const audio = new Audio();
    // Cria um data URI com um tom simples
    // Usa um beep simples via Web Audio ou um arquivo
    return null;
}

// Toca o som de notificação (estilo WhatsApp - "ding-ding")
function playNotificationSound() {
    if (!soundEnabled) return;
    
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const now = audioContext.currentTime;
        
        // Primeiro "ding" - nota mais grave (Sol - 392 Hz)
        const osc1 = audioContext.createOscillator();
        const gain1 = audioContext.createGain();
        osc1.connect(gain1);
        gain1.connect(audioContext.destination);
        
        osc1.frequency.value = 392; // G4
        osc1.type = 'sine';
        gain1.gain.setValueAtTime(0, now);
        gain1.gain.linearRampToValueAtTime(0.25, now + 0.01);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        
        osc1.start(now);
        osc1.stop(now + 0.18);
        
        // Segundo "ding" - nota mais aguda (Dó - 523.25 Hz) após pequeno delay
        const osc2 = audioContext.createOscillator();
        const gain2 = audioContext.createGain();
        osc2.connect(gain2);
        gain2.connect(audioContext.destination);
        
        osc2.frequency.value = 523.25; // C5
        osc2.type = 'sine';
        gain2.gain.setValueAtTime(0, now + 0.15);
        gain2.gain.linearRampToValueAtTime(0.25, now + 0.16);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
        
        osc2.start(now + 0.15);
        osc2.stop(now + 0.33);
        
    } catch (error) {
        console.error('Erro ao tocar som:', error);
        // Fallback: som mais simples
        playSimpleNotificationSound();
    }
}

// Som simples como fallback
function playSimpleNotificationSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const now = audioContext.currentTime;
        
        // Primeiro tom
        const osc1 = audioContext.createOscillator();
        const gain1 = audioContext.createGain();
        osc1.connect(gain1);
        gain1.connect(audioContext.destination);
        
        osc1.frequency.value = 600;
        osc1.type = 'sine';
        gain1.gain.setValueAtTime(0, now);
        gain1.gain.linearRampToValueAtTime(0.2, now + 0.01);
        gain1.gain.linearRampToValueAtTime(0, now + 0.1);
        
        osc1.start(now);
        osc1.stop(now + 0.1);
        
        // Segundo tom
        setTimeout(() => {
            try {
                const audioContext2 = new (window.AudioContext || window.webkitAudioContext)();
                const osc2 = audioContext2.createOscillator();
                const gain2 = audioContext2.createGain();
                osc2.connect(gain2);
                gain2.connect(audioContext2.destination);
                
                osc2.frequency.value = 800;
                osc2.type = 'sine';
                gain2.gain.setValueAtTime(0, audioContext2.currentTime);
                gain2.gain.linearRampToValueAtTime(0.2, audioContext2.currentTime + 0.01);
                gain2.gain.linearRampToValueAtTime(0, audioContext2.currentTime + 0.1);
                
                osc2.start(audioContext2.currentTime);
                osc2.stop(audioContext2.currentTime + 0.1);
            } catch (e) {
                console.error('Erro no fallback:', e);
            }
        }, 120);
    } catch (error) {
        console.error('Erro no som simples:', error);
    }
}

// Toggle do som de notificação
function toggleNotificationSound() {
    soundEnabled = !soundEnabled;
    
    // Salva preferência no localStorage
    localStorage.setItem('notificationSoundEnabled', soundEnabled);
    
    // Atualiza ícone
    const soundIcon = document.getElementById('soundIcon');
    const soundBtn = document.getElementById('soundToggleBtn');
    
    if (soundEnabled) {
        soundIcon.className = 'fas fa-volume-up';
        soundBtn.title = 'Desativar som de notificação';
        // Toca um som de teste
        playNotificationSound();
    } else {
        soundIcon.className = 'fas fa-volume-mute';
        soundBtn.title = 'Ativar som de notificação';
    }
}

// Carrega preferência de som do localStorage
function loadSoundPreference() {
    const saved = localStorage.getItem('notificationSoundEnabled');
    if (saved !== null) {
        soundEnabled = saved === 'true';
    }
    
    // Atualiza ícone inicial
    const soundIcon = document.getElementById('soundIcon');
    const soundBtn = document.getElementById('soundToggleBtn');
    
    if (soundIcon && soundBtn) {
        if (soundEnabled) {
            soundIcon.className = 'fas fa-volume-up';
            soundBtn.title = 'Desativar som de notificação';
        } else {
            soundIcon.className = 'fas fa-volume-mute';
            soundBtn.title = 'Ativar som de notificação';
        }
    }
}

// Solicita permissão para notificações
async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        console.log('Este navegador não suporta notificações');
        return false;
    }
    
    if (Notification.permission === 'granted') {
        notificationPermission = 'granted';
        return true;
    }
    
    if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        notificationPermission = permission;
        return permission === 'granted';
    }
    
    return false;
}

// Mostra notificação do navegador
function showBrowserNotification(title, options = {}) {
    if (notificationPermission !== 'granted') {
        return;
    }
    
    // Não mostra notificação se a página estiver em foco e a conversa estiver aberta
    if (isPageVisible && currentConversation) {
        return;
    }
    
    // Cria um ícone SVG simples como data URI
    const iconSvg = 'data:image/svg+xml,' + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="30" fill="#238636"/>
            <path d="M20 28 L32 38 L44 28" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
    `);
    
    const notificationOptions = {
        icon: iconSvg,
        badge: iconSvg,
        tag: options.tag || 'chat-message',
        requireInteraction: false,
        silent: false,
        ...options
    };
    
    try {
        const notification = new Notification(title, notificationOptions);
        
        // Fecha a notificação após 5 segundos
        setTimeout(() => {
            notification.close();
        }, 5000);
        
        // Ao clicar na notificação, foca na janela
        notification.onclick = () => {
            window.focus();
            notification.close();
            
            // Se tiver dados da conversa, pode abrir a conversa
            if (options.data && options.data.conversation_id) {
                // Encontra e abre a conversa
                const conversation = conversations.find(c => c.id === options.data.conversation_id);
                if (conversation) {
                    openConversation(conversation);
                }
            }
        };
    } catch (error) {
        console.error('Erro ao criar notificação:', error);
    }
}

// Verifica se a página está visível
document.addEventListener('visibilitychange', () => {
    isPageVisible = !document.hidden;
});

// Verifica se a janela está em foco
window.addEventListener('focus', () => {
    isPageVisible = true;
});

window.addEventListener('blur', () => {
    isPageVisible = false;
});

// Inicialização
window.addEventListener('DOMContentLoaded', async () => {
    loadConversations();
    loadUsers();
    setupEventListeners();
    loadSoundPreference(); // Carrega preferência de som
    
    // Solicita permissão para notificações após um pequeno delay
    setTimeout(async () => {
        const granted = await requestNotificationPermission();
        if (granted) {
            console.log('Permissão para notificações concedida');
            // Mostra uma notificação de teste (opcional)
            // showBrowserNotification('Notificações ativadas!', { body: 'Você receberá notificações de novas mensagens' });
        } else if (notificationPermission === 'default') {
            // Mostra um aviso amigável sobre notificações
            console.log('Permissão para notificações não foi concedida');
        }
    }, 2000);
});

// Event Listeners
function setupEventListeners() {
    sendButton.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        } else {
            handleTyping();
        }
    });
    
    // Modal de perfil
    document.getElementById('profilePictureInput').addEventListener('change', handleProfilePictureUpload);
    
    // Modal de conversa
    document.getElementById('modalSendButton').addEventListener('click', sendModalMessage);
    document.getElementById('modalMessageInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendModalMessage();
        }
    });
    
    // Busca
    searchUsers.addEventListener('input', debounce(handleSearch, 300));
    
    // Carrega usuários ao mudar para aba de usuários
    document.getElementById('tabUsers').addEventListener('click', () => {
        loadUsers();
    });
    
    // Fechar modais ao clicar fora
    window.addEventListener('click', (e) => {
        const profileModal = document.getElementById('profileModal');
        const conversationModal = document.getElementById('conversationModal');
        if (e.target === profileModal) closeProfileModal();
        if (e.target === conversationModal) closeConversationModal();
    });
}

// WebSocket Events
socket.on('connect', () => {
    showNotification('Conectado ao servidor', 'success');
});

socket.on('disconnect', () => {
    showNotification('Desconectado do servidor', 'warning');
});

socket.on('user_online', (data) => {
    updateUserOnlineStatus(data.user_id, true);
    showNotification(`${data.username} está online`, 'info');
});

socket.on('user_offline', (data) => {
    updateUserOnlineStatus(data.user_id, false);
});

socket.on('new_private_message', (data) => {
    if (currentConversation && currentConversation.id === data.conversation_id) {
        // Mensagem na conversa atual - apenas adiciona ao chat
        addMessageToChat({
            id: data.id,
            sender_username: data.sender_username,
            message: data.message,
            file_url: data.file_url || '',
            file_type: data.file_type || '',
            file_name: data.file_name || '',
            timestamp: data.timestamp,
            is_own: false
        });
        scrollToBottom();
        
        // Toca som de notificação se a página não estiver em foco
        if (!isPageVisible) {
            playNotificationSound();
            
            const messagePreview = data.message.length > 50 
                ? data.message.substring(0, 50) + '...' 
                : data.message;
            
            showBrowserNotification(
                `Nova mensagem de ${data.sender_username}`,
                {
                    body: messagePreview,
                    tag: `message-${data.conversation_id}-${data.id}`,
                    data: {
                        conversation_id: data.conversation_id,
                        sender_id: data.sender_id
                    }
                }
            );
        } else {
            // Toca som mesmo se estiver em foco (mais suave)
            playNotificationSound();
        }
    } else {
        // Mensagem em outra conversa - mostra notificação sempre
        updateConversationBadge(data.conversation_id);
        showNotification(`Nova mensagem de ${data.sender_username}`, 'info');
        
        // Toca som de notificação
        playNotificationSound();
        
        // Mostra notificação do navegador
        const messagePreview = data.message.length > 50 
            ? data.message.substring(0, 50) + '...' 
            : data.message;
        
        showBrowserNotification(
            `Nova mensagem de ${data.sender_username}`,
            {
                body: messagePreview,
                tag: `message-${data.conversation_id}-${data.id}`,
                data: {
                    conversation_id: data.conversation_id,
                    sender_id: data.sender_id
                }
            }
        );
    }
    loadConversations(); // Atualiza lista
});

socket.on('private_message_sent', (data) => {
    if (currentConversation) {
        addMessageToChat({
            id: data.id,
            sender_username: currentUser.username,
            message: data.message,
            file_url: data.file_url || '',
            file_type: data.file_type || '',
            file_name: data.file_name || '',
            timestamp: data.timestamp,
            is_own: true,
            status: 'sent'
        });
        scrollToBottom();
    }
    loadConversations();
});

socket.on('user_typing', (data) => {
    if (currentConversation && data.user_id === currentConversation.other_user_id) {
        if (data.is_typing) {
            typingIndicator.textContent = `${data.username} está digitando...`;
        } else {
            typingIndicator.textContent = '';
        }
    }
});

// Funções de Conversas
async function loadConversations() {
    try {
        const response = await fetch('/api/conversations');
        conversations = await response.json();
        renderConversations();
    } catch (error) {
        console.error('Erro ao carregar conversas:', error);
    }
}

function renderConversations() {
    conversationsList.innerHTML = '';
    
    if (conversations.length === 0) {
        conversationsList.innerHTML = '<div style="padding: 20px; text-align: center; color: #999;">Nenhuma conversa ainda</div>';
        return;
    }
    
    conversations.forEach(conv => {
        const item = document.createElement('div');
        item.className = 'conversation-item';
        item.dataset.conversationId = conv.id;
        item.dataset.otherUserId = conv.other_user_id;
        
        if (currentConversation && currentConversation.id === conv.id) {
            item.classList.add('active');
        }
        
        item.innerHTML = `
            <div class="avatar-container">
                <img src="${getProfilePictureUrl(conv.other_profile_picture, conv.other_username)}" 
                     alt="${conv.other_username}" 
                     class="conversation-avatar"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27%3E%3Ccircle cx=%2750%27 cy=%2750%27 r=%2740%27 fill=%27%23667eea%27/%3E%3Ctext x=%2750%27 y=%2765%27 font-size=%2740%27 text-anchor=%27middle%27 fill=%27white%27%3E${conv.other_username[0].toUpperCase()}%3C/text%3E%3C/svg%3E'">
                ${conv.is_online ? '<span class="online-dot"></span>' : ''}
            </div>
            <div class="conversation-info">
                <div class="conversation-name">${conv.other_username}</div>
                <div class="conversation-preview">${conv.last_message || 'Nenhuma mensagem'}</div>
            </div>
            <div class="conversation-meta">
                ${conv.last_message_time ? `<div class="conversation-time">${formatTime(conv.last_message_time)}</div>` : ''}
                ${conv.unread_count > 0 ? `<div class="unread-badge">${conv.unread_count}</div>` : ''}
            </div>
        `;
        
        item.addEventListener('click', () => openConversation(conv));
        conversationsList.appendChild(item);
    });
}

async function openConversation(conversation) {
    currentConversation = conversation;
    currentChatType = 'conversation';
    
    // Fecha menu mobile
    closeMobileSidebar();
    
    // Atualiza UI - marca conversa como ativa e remove badge visualmente
    document.querySelectorAll('.conversation-item').forEach(item => {
        item.classList.remove('active');
        // Remove badge visualmente imediatamente se for a conversa atual
        if (item.dataset.conversationId == conversation.id) {
            const badge = item.querySelector('.unread-badge');
            if (badge) {
                badge.style.display = 'none';
            }
            item.classList.add('active');
        }
    });
    
    // Mostra chat e esconde welcome
    welcomeScreen.style.display = 'none';
    chatView.style.display = 'flex';
    
    // Atualiza header
    document.getElementById('chatUserName').textContent = conversation.other_username;
    document.getElementById('chatUserAvatar').src = getProfilePictureUrl(conversation.other_profile_picture, conversation.other_username);
    document.getElementById('chatUserStatus').textContent = conversation.is_online ? 'Online' : 'Offline';
    document.getElementById('chatUserStatus').className = `chat-status ${conversation.is_online ? 'online' : 'offline'}`;
    
    // Carrega mensagens (isso marca como lidas no backend e atualiza a lista)
    await loadConversationMessages(conversation.id);
}

async function loadConversationMessages(conversationId) {
    try {
        const response = await fetch(`/api/conversation/${currentConversation.other_user_id}/messages`);
        const messages = await response.json();
        
        chatMessages.innerHTML = '';
        messages.forEach(msg => {
            addMessageToChat({
                id: msg.id,
                sender_username: msg.is_own ? currentUser.username : currentConversation.other_username,
                message: msg.message,
                file_url: msg.file_url,
                file_type: msg.file_type,
                file_name: msg.file_name,
                timestamp: msg.timestamp,
                is_own: msg.is_own,
                status: msg.read ? 'read' : 'sent'
            });
        });
        scrollToBottom();
        
        // Atualiza a lista de conversas para remover o badge de não lidas
        await loadConversations();
    } catch (error) {
        console.error('Erro ao carregar mensagens:', error);
    }
}

function sendMessage() {
    if (!currentConversation || !messageInput.value.trim()) return;
    
    socket.emit('send_private_message', {
        receiver_id: currentConversation.other_user_id,
        message: messageInput.value.trim()
    });
    
    messageInput.value = '';
    stopTyping();
}

// Funções de Usuários
async function loadUsers(search = '') {
    try {
        const url = search ? `/api/users?search=${encodeURIComponent(search)}` : '/api/users';
        const response = await fetch(url);
        users = await response.json();
        renderUsers();
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
    }
}

function renderUsers() {
    usersList.innerHTML = '';
    
    // Filtra usuários
    let filteredUsers = users;
    if (currentUserFilter === 'online') {
        filteredUsers = users.filter(u => u.is_online);
    } else if (currentUserFilter === 'offline') {
        filteredUsers = users.filter(u => !u.is_online);
    }
    
    // Ordena: online primeiro
    filteredUsers.sort((a, b) => {
        if (a.is_online && !b.is_online) return -1;
        if (!a.is_online && b.is_online) return 1;
        return a.username.localeCompare(b.username);
    });
    
    if (filteredUsers.length === 0) {
        usersList.innerHTML = '<div style="padding: 20px; text-align: center; color: #8b949e;">Nenhum usuário encontrado</div>';
        return;
    }
    
    filteredUsers.forEach(user => {
        const item = document.createElement('div');
        item.className = 'user-item';
        
        item.innerHTML = `
            <div class="avatar-container">
                <img src="${getProfilePictureUrl(user.profile_picture, user.username)}" 
                     alt="${user.username}" 
                     class="user-avatar"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27%3E%3Ccircle cx=%2750%27 cy=%2750%27 r=%2740%27 fill=%27%2358a6ff%27/%3E%3Ctext x=%2750%27 y=%2765%27 font-size=%2740%27 text-anchor=%27middle%27 fill=%27white%27%3E${user.username[0].toUpperCase()}%3C/text%3E%3C/svg%3E'">
                ${user.is_online ? '<span class="online-dot"></span>' : '<span class="offline-dot"></span>'}
            </div>
            <div class="user-info">
                <div class="user-name">
                    ${user.username}
                    <span class="status-badge ${user.is_online ? 'online' : 'offline'}">
                        ${user.is_online ? '● Online' : '○ Offline'}
                    </span>
                </div>
                <div class="user-bio">${user.bio || 'Sem bio'}</div>
            </div>
            <button class="btn-chat-user" onclick="event.stopPropagation(); startConversationWithUserById(${user.id})" title="Iniciar conversa">
                <i class="fas fa-comment"></i>
            </button>
        `;
        
        item.addEventListener('click', () => startConversationWithUser(user));
        usersList.appendChild(item);
    });
}

function startConversationWithUserById(userId) {
    const user = users.find(u => u.id === userId);
    if (user) {
        startConversationWithUser(user);
    }
}

async function startConversationWithUser(user) {
    // Verifica se já existe conversa
    let conversation = conversations.find(c => c.other_user_id === user.id);
    
    if (!conversation) {
        // Cria conversa vazia (será criada no servidor quando enviar primeira mensagem)
        conversation = {
            id: null,
            other_user_id: user.id,
            other_username: user.username,
            other_profile_picture: user.profile_picture,
            last_message: '',
            last_message_time: '',
            unread_count: 0,
            is_online: user.is_online
        };
    }
    
    // Abre conversa no chat principal (não modal)
    await openConversation(conversation);
    switchTab('conversations');
    
    // Fecha menu mobile
    closeMobileSidebar();
}

// Modal de Conversa
function openConversationModal(conversation) {
    currentConversation = conversation;
    const modal = document.getElementById('conversationModal');
    const modalMessages = document.getElementById('modalChatMessages');
    
    // Atualiza header do modal
    document.getElementById('modalChatUserName').textContent = conversation.other_username;
    document.getElementById('modalChatUserAvatar').src = getProfilePictureUrl(conversation.other_profile_picture, conversation.other_username);
    document.getElementById('modalChatUserStatus').textContent = conversation.is_online ? 'Online' : 'Offline';
    
    // Carrega mensagens
    loadModalMessages(conversation.other_user_id).then(() => {
        modal.classList.add('show');
    });
}

function closeConversationModal() {
    const modal = document.getElementById('conversationModal');
    modal.classList.remove('show');
    currentConversation = null;
}

async function loadModalMessages(otherUserId) {
    try {
        const response = await fetch(`/api/conversation/${otherUserId}/messages`);
        const messages = await response.json();
        const modalMessages = document.getElementById('modalChatMessages');
        
        modalMessages.innerHTML = '';
        messages.forEach(msg => {
            addMessageToModal({
                sender_username: msg.is_own ? currentUser.username : currentConversation.other_username,
                message: msg.message,
                timestamp: msg.timestamp,
                is_own: msg.is_own
            });
        });
        scrollModalToBottom();
    } catch (error) {
        console.error('Erro ao carregar mensagens:', error);
    }
}

function sendModalMessage() {
    if (!currentConversation || !document.getElementById('modalMessageInput').value.trim()) return;
    
    socket.emit('send_private_message', {
        receiver_id: currentConversation.other_user_id,
        message: document.getElementById('modalMessageInput').value.trim()
    });
    
    document.getElementById('modalMessageInput').value = '';
}

// Modal de Perfil
function openProfileModal() {
    const modal = document.getElementById('profileModal');
    modal.classList.add('show');
    loadProfile();
}

function closeProfileModal() {
    const modal = document.getElementById('profileModal');
    modal.classList.remove('show');
}

async function loadProfile() {
    try {
        const response = await fetch('/api/profile');
        const profile = await response.json();
        
        document.getElementById('profileEmail').value = profile.email || '';
        document.getElementById('profileBio').value = profile.bio || '';
        document.getElementById('profilePicturePreview').src = getProfilePictureUrl(profile.profile_picture, currentUser.username);
    } catch (error) {
        console.error('Erro ao carregar perfil:', error);
    }
}

async function saveProfile() {
    const email = document.getElementById('profileEmail').value;
    const bio = document.getElementById('profileBio').value;
    
    try {
        const response = await fetch('/api/profile', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, bio })
        });
        
        if (response.ok) {
            showNotification('Perfil atualizado com sucesso!', 'success');
            closeProfileModal();
        } else {
            showNotification('Erro ao atualizar perfil', 'warning');
        }
    } catch (error) {
        console.error('Erro ao salvar perfil:', error);
        showNotification('Erro ao atualizar perfil', 'warning');
    }
}

async function handleProfilePictureUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
        showNotification('Por favor, selecione uma imagem', 'warning');
        return;
    }
    
    const formData = new FormData();
    formData.append('image', file);
    
    try {
        const response = await fetch('/api/upload-profile-picture', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('profilePicturePreview').src = `/static/${result.profile_picture}`;
            showNotification('Foto atualizada com sucesso!', 'success');
            // Atualiza avatar na sidebar
            document.querySelector('.profile-avatar-small').src = `/static/${result.profile_picture}`;
        } else {
            showNotification('Erro ao fazer upload da foto', 'warning');
        }
    } catch (error) {
        console.error('Erro ao fazer upload:', error);
        showNotification('Erro ao fazer upload da foto', 'warning');
    }
}

// Funções auxiliares
function addMessageToChat(data) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${data.is_own ? 'own' : 'other'}`;
    if (data.id) {
        messageDiv.setAttribute('data-message-id', data.id);
    }
    
    const header = document.createElement('div');
    header.className = 'message-header';
    
    const username = document.createElement('span');
    username.className = 'message-username';
    username.textContent = data.sender_username;
    
    const time = document.createElement('span');
    time.className = 'message-time';
    time.textContent = formatTime(data.timestamp);
    
    header.appendChild(username);
    header.appendChild(time);
    
    const content = document.createElement('div');
    content.className = 'message-content';
    
    // Processa formatação
    let messageText = escapeHtml(data.message || '');
    messageText = processMessageFormat(messageText);
    
    // Verifica se é arquivo
    if (data.file_url) {
        if (data.file_type && data.file_type.startsWith('image/')) {
            content.innerHTML = `<img src="/static/${data.file_url}" class="message-image" onclick="window.open('/static/${data.file_url}', '_blank')">`;
        } else {
            content.innerHTML = `
                <div class="message-file">
                    <div class="message-file-icon"><i class="fas fa-paperclip"></i></div>
                    <div class="message-file-info">
                        <div class="message-file-name">${data.file_name || 'Arquivo'}</div>
                        <div class="message-file-size">${formatFileSize(data.file_size || 0)}</div>
                    </div>
                    <a href="/static/${data.file_url}" download class="btn-toolbar" style="padding: 5px 10px; text-decoration: none;">
                        <i class="fas fa-download"></i>
                    </a>
                </div>
            `;
        }
    } else {
        content.innerHTML = messageText;
    }
    
    messageDiv.appendChild(header);
    messageDiv.appendChild(content);
    
    // Adiciona status se for mensagem própria
    if (data.is_own) {
        addMessageStatus(messageDiv, data.status || 'sent');
    }
    
    chatMessages.appendChild(messageDiv);
}

function addMessageToModal(data) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${data.is_own ? 'own' : 'other'}`;
    
    const header = document.createElement('div');
    header.className = 'message-header';
    
    const username = document.createElement('span');
    username.className = 'message-username';
    username.textContent = data.sender_username;
    
    const time = document.createElement('span');
    time.className = 'message-time';
    time.textContent = formatTime(data.timestamp);
    
    header.appendChild(username);
    header.appendChild(time);
    
    const content = document.createElement('div');
    content.className = 'message-content';
    content.textContent = data.message;
    
    messageDiv.appendChild(header);
    messageDiv.appendChild(content);
    
    document.getElementById('modalChatMessages').appendChild(messageDiv);
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function scrollModalToBottom() {
    const modalMessages = document.getElementById('modalChatMessages');
    modalMessages.scrollTop = modalMessages.scrollHeight;
}

function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 86400000 && date.getDate() === now.getDate()) {
        return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    
    if (diff < 172800000) {
        return 'Ontem ' + date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    
    return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function getProfilePictureUrl(picture, username) {
    if (picture) {
        return `/static/${picture}`;
    }
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='40' fill='%23667eea'/%3E%3Ctext x='50' y='65' font-size='40' text-anchor='middle' fill='white'%3E${username[0].toUpperCase()}%3C/text%3E%3C/svg%3E`;
}

function updateUserOnlineStatus(userId, isOnline) {
    // Atualiza na lista de usuários
    const userItem = users.find(u => u.id === userId);
    if (userItem) {
        userItem.is_online = isOnline;
        renderUsers();
    }
    
    // Atualiza nas conversas
    const conversation = conversations.find(c => c.other_user_id === userId);
    if (conversation) {
        conversation.is_online = isOnline;
        renderConversations();
    }
}

function updateConversationBadge(conversationId) {
    loadConversations();
}

function handleTyping() {
    if (!currentConversation) return;
    
    if (!isTyping) {
        isTyping = true;
        socket.emit('typing', {
            is_typing: true,
            room: `user_${currentConversation.other_user_id}`
        });
    }
    
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        stopTyping();
    }, 1000);
}

function stopTyping() {
    if (isTyping && currentConversation) {
        isTyping = false;
        socket.emit('typing', {
            is_typing: false,
            room: `user_${currentConversation.other_user_id}`
        });
    }
    clearTimeout(typingTimeout);
}

function handleSearch() {
    const searchTerm = searchUsers.value.trim();
    loadUsers(searchTerm);
}

function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    if (tab === 'conversations') {
        document.getElementById('tabConversations').classList.add('active');
        document.getElementById('conversationsTab').classList.add('active');
        document.getElementById('newConversationBtn').style.display = 'none';
    } else {
        document.getElementById('tabUsers').classList.add('active');
        document.getElementById('usersTab').classList.add('active');
        document.getElementById('newConversationBtn').style.display = 'block';
    }
}

// Filtros de usuários
let currentUserFilter = 'all';

function filterUsers(filter) {
    currentUserFilter = filter;
    
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`filter${filter.charAt(0).toUpperCase() + filter.slice(1)}`).classList.add('active');
    
    renderUsers();
}

// Modal de Nova Conversa
function showNewConversationModal() {
    const modal = document.getElementById('newConversationModal');
    modal.classList.add('show');
    loadUsersForNewConversation();
    
    const searchInput = document.getElementById('newConversationSearch');
    searchInput.value = '';
    searchInput.addEventListener('input', debounce(() => {
        loadUsersForNewConversation(searchInput.value);
    }, 300));
}

function closeNewConversationModal() {
    const modal = document.getElementById('newConversationModal');
    modal.classList.remove('show');
}

async function loadUsersForNewConversation(search = '') {
    try {
        const url = search ? `/api/users?search=${encodeURIComponent(search)}` : '/api/users';
        const response = await fetch(url);
        const users = await response.json();
        renderUsersForNewConversation(users);
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
    }
}

function renderUsersForNewConversation(users) {
    const container = document.getElementById('newConversationUsers');
    container.innerHTML = '';
    
    if (users.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: #8b949e;">Nenhum usuário encontrado</div>';
        return;
    }
    
    users.forEach(user => {
        const item = document.createElement('div');
        item.className = 'new-conversation-user-item';
        
        item.innerHTML = `
            <div class="avatar-container">
                <img src="${getProfilePictureUrl(user.profile_picture, user.username)}" 
                     alt="${user.username}" 
                     class="user-avatar"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27%3E%3Ccircle cx=%2750%27 cy=%2750%27 r=%2740%27 fill=%27%2358a6ff%27/%3E%3Ctext x=%2750%27 y=%2765%27 font-size=%2740%27 text-anchor=%27middle%27 fill=%27white%27%3E${user.username[0].toUpperCase()}%3C/text%3E%3C/svg%3E'">
                ${user.is_online ? '<span class="online-dot"></span>' : '<span class="offline-dot"></span>'}
            </div>
            <div class="user-info">
                <div class="user-name">
                    ${user.username}
                    <span class="status-badge ${user.is_online ? 'online' : 'offline'}">
                        ${user.is_online ? '● Online' : '○ Offline'}
                    </span>
                </div>
                <div class="user-bio">${user.bio || 'Sem bio'}</div>
                ${user.email ? `<div class="user-email">${user.email}</div>` : ''}
            </div>
            <button class="btn-start-chat" onclick="startNewConversation(${user.id})">
                <i class="fas fa-comment"></i> Conversar
            </button>
        `;
        
        container.appendChild(item);
    });
}

function startNewConversation(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    
    closeNewConversationModal();
    startConversationWithUser(user);
    switchTab('conversations');
}

function showNotification(message, type = 'info') {
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Função melhorada que mostra notificação interna e do navegador quando apropriado
function showNotificationWithBrowser(message, type = 'info', browserTitle = null, browserBody = null) {
    // Mostra notificação interna
    showNotification(message, type);
    
    // Mostra notificação do navegador se a página não estiver em foco
    if (!isPageVisible && notificationPermission === 'granted' && browserTitle) {
        showBrowserNotification(browserTitle, {
            body: browserBody || message,
            tag: `notification-${Date.now()}`
        });
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Auto-scroll
const observer = new MutationObserver(() => {
    scrollToBottom();
});
if (chatMessages) {
    observer.observe(chatMessages, { childList: true });
}

// Novas Funcionalidades

// Emoji Picker
function toggleEmojiPicker() {
    const picker = document.getElementById('emojiPicker');
    const formatMenu = document.getElementById('formatMenu');
    formatMenu.style.display = 'none';
    picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
}

function insertEmoji(emoji) {
    const input = messageInput;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = input.value;
    input.value = text.substring(0, start) + emoji + text.substring(end);
    input.focus();
    input.setSelectionRange(start + emoji.length, start + emoji.length);
    toggleEmojiPicker();
}

// Formatação de Texto
function toggleFormatMenu() {
    const menu = document.getElementById('formatMenu');
    const picker = document.getElementById('emojiPicker');
    picker.style.display = 'none';
    menu.style.display = menu.style.display === 'none' ? 'flex' : 'none';
}

function formatText(type) {
    const input = messageInput;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selectedText = input.value.substring(start, end);
    
    let formatted = '';
    switch(type) {
        case 'bold':
            formatted = `*${selectedText}*`;
            break;
        case 'italic':
            formatted = `_${selectedText}_`;
            break;
        case 'code':
            formatted = `\`${selectedText}\``;
            break;
    }
    
    input.value = input.value.substring(0, start) + formatted + input.value.substring(end);
    input.focus();
    input.setSelectionRange(start + formatted.length, start + formatted.length);
    toggleFormatMenu();
}

// Processar formatação ao exibir mensagem
function processMessageFormat(text) {
    // Negrito: *texto*
    text = text.replace(/\*([^*]+)\*/g, '<b>$1</b>');
    // Itálico: _texto_
    text = text.replace(/_([^_]+)_/g, '<i>$1</i>');
    // Código: `texto`
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    return text;
}

// Status de Mensagem
function addMessageStatus(messageDiv, status = 'sent') {
    const statusSpan = document.createElement('span');
    statusSpan.className = `message-status ${status}`;
    messageDiv.querySelector('.message-header').appendChild(statusSpan);
}

function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Upload de Arquivo
async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
        showNotification('Arquivo muito grande! Máximo 5MB', 'warning');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('receiver_id', currentConversation.other_user_id);
    
    try {
        const response = await fetch('/api/upload-file', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Envia mensagem com arquivo
            socket.emit('send_private_message', {
                receiver_id: currentConversation.other_user_id,
                message: `📎 ${file.name}`,
                file_url: result.file_url,
                file_type: file.type,
                file_name: file.name
            });
            showNotification('Arquivo enviado!', 'success');
        }
    } catch (error) {
        console.error('Erro ao fazer upload:', error);
        showNotification('Erro ao enviar arquivo', 'warning');
    }
    
    event.target.value = '';
}

// Busca de Mensagens
function openSearchMessages() {
    if (!currentConversation) {
        showNotification('Selecione uma conversa primeiro', 'warning');
        return;
    }
    
    const modal = document.getElementById('searchModal');
    modal.classList.add('show');
    
    const input = document.getElementById('searchMessagesInput');
    input.value = '';
    input.focus();
    
    input.addEventListener('input', debounce(() => {
        searchMessagesInConversation(input.value);
    }, 300));
}

function closeSearchModal() {
    const modal = document.getElementById('searchModal');
    modal.classList.remove('show');
}

async function searchMessagesInConversation(query) {
    if (!query.trim() || !currentConversation) return;
    
    try {
        const response = await fetch(`/api/conversation/${currentConversation.other_user_id}/messages`);
        const messages = await response.json();
        
        const results = messages.filter(msg => 
            msg.message.toLowerCase().includes(query.toLowerCase())
        );
        
        const resultsDiv = document.getElementById('searchResults');
        resultsDiv.innerHTML = '';
        
        if (results.length === 0) {
            resultsDiv.innerHTML = '<div style="padding: 20px; text-align: center; color: #8b949e;">Nenhuma mensagem encontrada</div>';
            return;
        }
        
        results.forEach(msg => {
            const item = document.createElement('div');
            item.className = 'search-result-item';
            item.innerHTML = `
                <div class="result-message">${escapeHtml(msg.message)}</div>
                <div class="result-time">${formatTime(msg.timestamp)}</div>
            `;
            item.addEventListener('click', () => {
                scrollToMessage(msg.id);
                closeSearchModal();
            });
            resultsDiv.appendChild(item);
        });
    } catch (error) {
        console.error('Erro ao buscar mensagens:', error);
    }
}

function scrollToMessage(messageId) {
    const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
    if (messageElement) {
        messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        messageElement.style.background = 'rgba(88, 166, 255, 0.2)';
        setTimeout(() => {
            messageElement.style.background = '';
        }, 2000);
    }
}

// Exportar Conversa
function exportConversation() {
    if (!currentConversation) {
        showNotification('Selecione uma conversa primeiro', 'warning');
        return;
    }
    
    const messages = Array.from(chatMessages.querySelectorAll('.message'));
    let exportText = `Conversa com ${currentConversation.other_username}\n`;
    exportText += `Exportado em: ${new Date().toLocaleString('pt-BR')}\n\n`;
    
    messages.forEach(msg => {
        const username = msg.querySelector('.message-username').textContent;
        const content = msg.querySelector('.message-content').textContent;
        const time = msg.querySelector('.message-time').textContent;
        exportText += `[${time}] ${username}: ${content}\n`;
    });
    
    const blob = new Blob([exportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conversa_${currentConversation.other_username}_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    
    showNotification('Conversa exportada!', 'success');
}

// Status de Mensagem
function addMessageStatus(messageDiv, status = 'sent') {
    const statusSpan = document.createElement('span');
    statusSpan.className = `message-status ${status}`;
    messageDiv.querySelector('.message-header').appendChild(statusSpan);
}


// Mobile Menu Toggle
function toggleMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileOverlay');
    const toggle = document.getElementById('mobileMenuToggle');
    
    sidebar.classList.toggle('active');
    overlay.classList.toggle('active');
    toggle.classList.toggle('active');
}

// Fechar sidebar mobile ao clicar em uma conversa
function closeMobileSidebar() {
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('mobileOverlay');
        const toggle = document.getElementById('mobileMenuToggle');
        
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
        toggle.classList.remove('active');
    }
}

// Ajustar sidebar ao redimensionar
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('mobileOverlay');
        const toggle = document.getElementById('mobileMenuToggle');
        
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
        toggle.classList.remove('active');
    }
});

// Fechar emoji picker e format menu ao clicar fora
document.addEventListener('click', (e) => {
    const emojiPicker = document.getElementById('emojiPicker');
    const formatMenu = document.getElementById('formatMenu');
    const searchModal = document.getElementById('searchModal');
    
    if (emojiPicker && !emojiPicker.contains(e.target) && !e.target.closest('.btn-toolbar')) {
        emojiPicker.style.display = 'none';
    }
    
    if (formatMenu && !formatMenu.contains(e.target) && !e.target.closest('.btn-toolbar')) {
        formatMenu.style.display = 'none';
    }
    
    if (searchModal && e.target === searchModal) {
        closeSearchModal();
    }
});
