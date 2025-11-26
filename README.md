# 💬 Chat Web - Aplicação de Chat em Tempo Real

Aplicação de chat web completa estilo WhatsApp com comunicação em tempo real usando WebSocket, Flask e JavaScript.

## 🚀 Funcionalidades

### Autenticação
- ✅ Sistema de registro e login
- ✅ Senhas com hash seguro
- ✅ Sessões de usuário

### Chat
- ✅ **Sidebar com lista de conversas** - Visualize todas suas conversas
- ✅ **Lista de usuários** - Encontre e inicie conversas com outros usuários
- ✅ **Conversas individuais** - Chat privado entre dois usuários
- ✅ **Popup de conversa** - Abra conversas em modal popup
- ✅ **Mensagens em tempo real** com WebSocket
- ✅ **Indicador de digitação** - Veja quando alguém está digitando
- ✅ **Status online/offline** - Saiba quem está online
- ✅ **Notificações em tempo real** - Receba notificações de novas mensagens
- ✅ **Contador de não lidas** - Veja quantas mensagens não lidas você tem
- ✅ **Busca de usuários** - Procure usuários pelo nome
- ✅ **Histórico persistente** - Todas as mensagens são salvas

### Perfil
- ✅ **Edição de perfil** - Atualize email e bio
- ✅ **Upload de foto de perfil** - Adicione sua foto
- ✅ **Avatar personalizado** - Geração automática de avatar se não tiver foto

### Interface
- ✅ **Design moderno estilo WhatsApp**
- ✅ **Interface responsiva** - Funciona em desktop e mobile
- ✅ **Animações suaves**
- ✅ **Tema moderno com gradientes**

## 📋 Pré-requisitos

- Python 3.7 ou superior
- pip (gerenciador de pacotes Python)

## 🔧 Instalação

1. Clone ou baixe este repositório

2. Instale as dependências:
```bash
pip install -r requirements.txt
```

## 🎯 Como Usar

1. Inicie o servidor:
```bash
python app.py
```

2. Abra seu navegador e acesse:
```
http://localhost:5000
```

3. Crie uma conta ou faça login

4. **Navegue pela sidebar:**
   - Aba "Conversas": Veja todas suas conversas
   - Aba "Usuários": Encontre outros usuários para conversar

5. **Inicie uma conversa:**
   - Clique em um usuário na lista para abrir um popup de conversa
   - Ou clique em uma conversa existente para continuar

6. **Edite seu perfil:**
   - Clique no seu nome/avatar no topo da sidebar
   - Adicione foto, email e bio
   - Salve as alterações

## 📁 Estrutura do Projeto

```
Chat/
├── app.py                 # Servidor Flask com WebSocket
├── requirements.txt       # Dependências Python
├── chat.db               # Banco de dados SQLite (criado automaticamente)
├── templates/
│   ├── index.html        # Página principal do chat
│   ├── login.html        # Página de login
│   └── register.html     # Página de registro
└── static/
    ├── css/
    │   └── style.css     # Estilos CSS
    ├── js/
    │   └── app.js        # JavaScript para WebSocket
    ├── images/           # Imagens (avatares padrão)
    └── uploads/
        └── profiles/     # Fotos de perfil dos usuários
```

## 🛠️ Tecnologias Utilizadas

- **Backend**: Flask, Flask-SocketIO
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Banco de Dados**: SQLite
- **WebSocket**: Socket.IO
- **Processamento de Imagens**: Pillow (PIL)
- **Segurança**: Werkzeug (hash de senhas)

## 📝 Funcionalidades Detalhadas

### Conversas Individuais
- Cada conversa é privada entre dois usuários
- Mensagens são salvas no banco de dados
- Contador de mensagens não lidas
- Última mensagem e horário exibidos na lista

### Sistema de Perfil
- Upload de foto de perfil (máx 5MB)
- Edição de email e bio
- Avatar automático gerado se não tiver foto
- Foto redimensionada automaticamente (200x200px)

### Status Online
- Detecta quando usuários entram/saem
- Indicador visual de status online
- Atualização em tempo real

### Busca
- Busca de usuários em tempo real
- Filtro por nome de usuário
- Resultados instantâneos

### Notificações
- Notificações de novas mensagens
- Notificações de usuários online/offline
- Notificações de conexão/desconexão

## 🔒 Segurança

⚠️ **Importante**: Em produção, altere a `SECRET_KEY` no arquivo `app.py` para uma chave segura e aleatória.

- Senhas são armazenadas com hash seguro (Werkzeug)
- Validação de autenticação em todas as rotas
- Upload de imagens validado
- Limite de tamanho de arquivo (5MB)

## 📱 Recursos Adicionais

- **Auto-scroll** - Mensagens novas fazem scroll automático
- **Formatação de data** - Horários formatados (hoje, ontem, data completa)
- **Debounce na busca** - Busca otimizada com delay
- **Animações** - Transições suaves em todas as interações
- **Scrollbar personalizada** - Design moderno nas barras de rolagem

## 🎨 Personalização

Você pode personalizar as cores e estilos editando o arquivo `static/css/style.css`.

As cores principais são:
- Gradiente primário: `#667eea` → `#764ba2`
- Cor de sucesso: `#4caf50`
- Cor de informação: `#2196f3`

## 🐛 Solução de Problemas

### Erro ao fazer upload de foto
- Verifique se a pasta `static/uploads/profiles` existe
- Certifique-se de que a imagem é menor que 5MB
- Use formatos: JPG, PNG, GIF

### Mensagens não aparecem
- Verifique a conexão WebSocket no console do navegador
- Certifique-se de estar logado
- Recarregue a página

### Usuários não aparecem online
- Aguarde alguns segundos após conectar
- Verifique se ambos os usuários estão logados

---

Desenvolvido com ❤️ usando Flask e WebSocket
