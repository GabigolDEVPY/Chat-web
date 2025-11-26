from flask import Flask, render_template, request, redirect, url_for, session, jsonify, send_from_directory
from flask_socketio import SocketIO, emit, join_room, leave_room
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from datetime import datetime
import sqlite3
import os
import json
import base64
from PIL import Image
import io

app = Flask(__name__)
app.config['SECRET_KEY'] = 'sua-chave-secreta-aqui-mude-em-producao'
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024  # 5MB max
socketio = SocketIO(app, cors_allowed_origins="*")

# Configuração do banco de dados
DATABASE = 'chat.db'

# Criar pasta de uploads se não existir
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'profiles'), exist_ok=True)

# Usuários online (em memória)
online_users = {}

def init_db():
    """Inicializa o banco de dados"""
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    
    # Tabela de usuários
    c.execute('''CREATE TABLE IF NOT EXISTS users
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  username TEXT UNIQUE NOT NULL,
                  password TEXT NOT NULL,
                  email TEXT,
                  bio TEXT,
                  profile_picture TEXT,
                  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)''')
    
    # Tabela de mensagens globais
    c.execute('''CREATE TABLE IF NOT EXISTS messages
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  sender_id INTEGER NOT NULL,
                  sender_username TEXT NOT NULL,
                  message TEXT NOT NULL,
                  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (sender_id) REFERENCES users (id))''')
    
    # Tabela de conversas individuais
    c.execute('''CREATE TABLE IF NOT EXISTS conversations
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  user1_id INTEGER NOT NULL,
                  user2_id INTEGER NOT NULL,
                  last_message TEXT,
                  last_message_time TIMESTAMP,
                  UNIQUE(user1_id, user2_id),
                  FOREIGN KEY (user1_id) REFERENCES users (id),
                  FOREIGN KEY (user2_id) REFERENCES users (id))''')
    
    # Tabela de mensagens privadas
    c.execute('''CREATE TABLE IF NOT EXISTS private_messages
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  conversation_id INTEGER NOT NULL,
                  sender_id INTEGER NOT NULL,
                  receiver_id INTEGER NOT NULL,
                  message TEXT NOT NULL,
                  file_url TEXT,
                  file_type TEXT,
                  file_name TEXT,
                  read BOOLEAN DEFAULT 0,
                  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (conversation_id) REFERENCES conversations (id),
                  FOREIGN KEY (sender_id) REFERENCES users (id),
                  FOREIGN KEY (receiver_id) REFERENCES users (id))''')
    
    # Migração: Adiciona colunas de arquivo se não existirem
    try:
        c.execute('ALTER TABLE private_messages ADD COLUMN file_url TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    try:
        c.execute('ALTER TABLE private_messages ADD COLUMN file_type TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    try:
        c.execute('ALTER TABLE private_messages ADD COLUMN file_name TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    # Migração: Adiciona colunas de perfil se não existirem
    try:
        c.execute('ALTER TABLE users ADD COLUMN email TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    try:
        c.execute('ALTER TABLE users ADD COLUMN bio TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    try:
        c.execute('ALTER TABLE users ADD COLUMN profile_picture TEXT')
    except sqlite3.OperationalError:
        pass  # Coluna já existe
    
    conn.commit()
    conn.close()

def get_db():
    """Obtém conexão com o banco de dados"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def index():
    """Página principal"""
    if 'user_id' in session:
        conn = get_db()
        c = conn.cursor()
        c.execute('SELECT username, email, bio, profile_picture FROM users WHERE id = ?', (session['user_id'],))
        user = c.fetchone()
        conn.close()
        
        if not user:
            # Usuário não encontrado, limpa sessão e redireciona
            session.clear()
            return redirect(url_for('login'))
        
        user_data = {
            'id': session['user_id'],
            'username': user['username'],
            'email': user['email'] or '',
            'bio': user['bio'] or '',
            'profile_picture': user['profile_picture'] or ''
        }
        return render_template('index.html', user=user_data, user_id=session['user_id'])
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    """Página de login"""
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        conn = get_db()
        c = conn.cursor()
        c.execute('SELECT * FROM users WHERE username = ?', (username,))
        user = c.fetchone()
        conn.close()
        
        if user and check_password_hash(user['password'], password):
            session['user_id'] = user['id']
            session['username'] = user['username']
            return redirect(url_for('index'))
        else:
            return render_template('login.html', error='Usuário ou senha incorretos')
    
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    """Página de registro"""
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        confirm_password = request.form.get('confirm_password')
        
        if not username or not password:
            return render_template('register.html', error='Preencha todos os campos')
        
        if password != confirm_password:
            return render_template('register.html', error='As senhas não coincidem')
        
        if len(password) < 4:
            return render_template('register.html', error='A senha deve ter pelo menos 4 caracteres')
        
        conn = get_db()
        c = conn.cursor()
        
        # Verifica se o usuário já existe
        c.execute('SELECT * FROM users WHERE username = ?', (username,))
        if c.fetchone():
            conn.close()
            return render_template('register.html', error='Usuário já existe')
        
        # Cria novo usuário
        hashed_password = generate_password_hash(password)
        c.execute('INSERT INTO users (username, password) VALUES (?, ?)',
                  (username, hashed_password))
        conn.commit()
        conn.close()
        
        return redirect(url_for('login'))
    
    return render_template('register.html')

@app.route('/logout')
def logout():
    """Logout do usuário"""
    session.clear()
    return redirect(url_for('login'))

@app.route('/api/messages')
def get_messages():
    """API para obter mensagens"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    conn = get_db()
    c = conn.cursor()
    c.execute('''SELECT * FROM messages 
                 ORDER BY timestamp DESC LIMIT 50''')
    messages = []
    for row in c.fetchall():
        messages.append({
            'id': row['id'],
            'sender_username': row['sender_username'],
            'message': row['message'],
            'timestamp': row['timestamp'],
            'is_own': row['sender_id'] == session['user_id']
        })
    conn.close()
    
    return jsonify(messages[::-1])  # Inverte para mostrar mais antigas primeiro

@app.route('/api/users')
def get_users():
    """API para obter lista de usuários"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    search = request.args.get('search', '')
    conn = get_db()
    c = conn.cursor()
    
    if search:
        c.execute('''SELECT id, username, profile_picture, email, bio 
                     FROM users 
                     WHERE id != ? AND username LIKE ?''', 
                  (session['user_id'], f'%{search}%'))
    else:
        c.execute('''SELECT id, username, profile_picture, email, bio 
                     FROM users 
                     WHERE id != ?''', (session['user_id'],))
    
    users = []
    for row in c.fetchall():
        is_online = row['id'] in online_users.values()
        users.append({
            'id': row['id'],
            'username': row['username'],
            'profile_picture': row['profile_picture'] or '',
            'email': row['email'] or '',
            'bio': row['bio'] or '',
            'is_online': is_online
        })
    conn.close()
    
    return jsonify(users)

@app.route('/api/conversations')
def get_conversations():
    """API para obter lista de conversas"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    conn = get_db()
    c = conn.cursor()
    
    # Busca conversas onde o usuário está envolvido
    c.execute('''SELECT c.id, c.user1_id, c.user2_id, c.last_message, c.last_message_time,
                        u1.username as user1_name, u1.profile_picture as user1_pic,
                        u2.username as user2_name, u2.profile_picture as user2_pic,
                        (SELECT COUNT(*) FROM private_messages 
                         WHERE conversation_id = c.id AND receiver_id = ? AND read = 0) as unread_count
                 FROM conversations c
                 JOIN users u1 ON c.user1_id = u1.id
                 JOIN users u2 ON c.user2_id = u2.id
                 WHERE c.user1_id = ? OR c.user2_id = ?
                 ORDER BY c.last_message_time DESC''',
              (session['user_id'], session['user_id'], session['user_id']))
    
    conversations = []
    for row in c.fetchall():
        other_user_id = row['user2_id'] if row['user1_id'] == session['user_id'] else row['user1_id']
        other_username = row['user2_name'] if row['user1_id'] == session['user_id'] else row['user1_name']
        other_pic = row['user2_pic'] if row['user1_id'] == session['user_id'] else row['user1_pic']
        
        conversations.append({
            'id': row['id'],
            'other_user_id': other_user_id,
            'other_username': other_username,
            'other_profile_picture': other_pic or '',
            'last_message': row['last_message'] or '',
            'last_message_time': row['last_message_time'] or '',
            'unread_count': row['unread_count'] or 0,
            'is_online': other_user_id in online_users.values()
        })
    
    conn.close()
    return jsonify(conversations)

@app.route('/api/conversation/<int:other_user_id>/messages')
def get_conversation_messages(other_user_id):
    """API para obter mensagens de uma conversa específica"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    conn = get_db()
    c = conn.cursor()
    
    # Busca ou cria conversa
    c.execute('''SELECT id FROM conversations 
                 WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)''',
              (session['user_id'], other_user_id, other_user_id, session['user_id']))
    conv = c.fetchone()
    
    if not conv:
        conn.close()
        return jsonify([])
    
    conversation_id = conv['id']
    
    # Busca mensagens
    c.execute('''SELECT * FROM private_messages 
                 WHERE conversation_id = ?
                 ORDER BY timestamp ASC''',
              (conversation_id,))
    
    messages = []
    for row in c.fetchall():
        messages.append({
            'id': row['id'],
            'sender_id': row['sender_id'],
            'receiver_id': row['receiver_id'],
            'message': row['message'],
            'file_url': row['file_url'] or '',
            'file_type': row['file_type'] or '',
            'file_name': row['file_name'] or '',
            'timestamp': row['timestamp'],
            'read': bool(row['read']),
            'is_own': row['sender_id'] == session['user_id']
        })
    
    # Marca mensagens como lidas
    c.execute('''UPDATE private_messages 
                 SET read = 1 
                 WHERE conversation_id = ? AND receiver_id = ?''',
              (conversation_id, session['user_id']))
    conn.commit()
    conn.close()
    
    return jsonify(messages)

@app.route('/api/profile', methods=['GET', 'POST'])
def profile():
    """API para obter ou atualizar perfil"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    conn = get_db()
    c = conn.cursor()
    
    if request.method == 'POST':
        data = request.get_json()
        email = data.get('email', '')
        bio = data.get('bio', '')
        
        c.execute('''UPDATE users SET email = ?, bio = ? WHERE id = ?''',
                  (email, bio, session['user_id']))
        conn.commit()
        conn.close()
        
        return jsonify({'success': True})
    
    # GET
    c.execute('SELECT username, email, bio, profile_picture FROM users WHERE id = ?', 
              (session['user_id'],))
    user = c.fetchone()
    conn.close()
    
    return jsonify({
        'username': user['username'],
        'email': user['email'] or '',
        'bio': user['bio'] or '',
        'profile_picture': user['profile_picture'] or ''
    })

@app.route('/api/upload-profile-picture', methods=['POST'])
def upload_profile_picture():
    """API para upload de foto de perfil"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    if 'image' not in request.files:
        return jsonify({'error': 'Nenhuma imagem enviada'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'Nenhuma imagem selecionada'}), 400
    
    try:
        # Processa a imagem
        img = Image.open(file.stream)
        img.thumbnail((200, 200), Image.Resampling.LANCZOS)
        
        # Converte para RGB se necessário
        if img.mode != 'RGB':
            img = img.convert('RGB')
        
        # Salva a imagem
        filename = f"profile_{session['user_id']}.jpg"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], 'profiles', filename)
        img.save(filepath, 'JPEG', quality=85)
        
        # Atualiza no banco de dados
        relative_path = f"uploads/profiles/{filename}"
        conn = get_db()
        c = conn.cursor()
        c.execute('UPDATE users SET profile_picture = ? WHERE id = ?',
                  (relative_path, session['user_id']))
        conn.commit()
        conn.close()
        
        return jsonify({'success': True, 'profile_picture': relative_path})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/upload-file', methods=['POST'])
def upload_file():
    """API para upload de arquivos"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    if 'file' not in request.files:
        return jsonify({'error': 'Nenhum arquivo enviado'}), 400
    
    file = request.files['file']
    receiver_id = request.form.get('receiver_id')
    
    if file.filename == '' or not receiver_id:
        return jsonify({'error': 'Dados inválidos'}), 400
    
    try:
        # Cria pasta de arquivos se não existir
        files_folder = os.path.join(app.config['UPLOAD_FOLDER'], 'files')
        os.makedirs(files_folder, exist_ok=True)
        
        # Salva o arquivo
        filename = secure_filename(f"{session['user_id']}_{int(datetime.now().timestamp())}_{file.filename}")
        filepath = os.path.join(files_folder, filename)
        file.save(filepath)
        
        relative_path = f"uploads/files/{filename}"
        
        return jsonify({
            'success': True,
            'file_url': relative_path,
            'file_name': file.filename,
            'file_size': os.path.getsize(filepath),
            'file_type': file.content_type
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/search-messages', methods=['GET'])
def search_messages():
    """API para buscar mensagens"""
    if 'user_id' not in session:
        return jsonify({'error': 'Não autenticado'}), 401
    
    query = request.args.get('q', '')
    conversation_id = request.args.get('conversation_id')
    
    if not query or not conversation_id:
        return jsonify([])
    
    conn = get_db()
    c = conn.cursor()
    
    c.execute('''SELECT * FROM private_messages 
                 WHERE conversation_id = ? AND message LIKE ?
                 ORDER BY timestamp DESC LIMIT 50''',
              (conversation_id, f'%{query}%'))
    
    messages = []
    for row in c.fetchall():
        messages.append({
            'id': row['id'],
            'sender_id': row['sender_id'],
            'message': row['message'],
            'timestamp': row['timestamp'],
            'is_own': row['sender_id'] == session['user_id']
        })
    
    conn.close()
    return jsonify(messages)

@app.route('/static/uploads/<path:filename>')
def uploaded_file(filename):
    """Serve arquivos de upload"""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

# WebSocket Events
@socketio.on('connect')
def handle_connect(auth):
    """Quando um cliente se conecta"""
    # Tenta obter user_id da sessão ou do auth
    user_id = None
    username = None
    
    try:
        if 'user_id' in session:
            user_id = session['user_id']
            username = session['username']
    except:
        pass
    
    if user_id:
        online_users[request.sid] = user_id
        join_room('chat')
        join_room(f'user_{user_id}')
        
        emit('user_joined', {
            'username': username,
            'user_id': user_id,
            'message': f'{username} entrou no chat'
        }, room='chat', broadcast=True)
        
        emit('user_online', {
            'user_id': user_id,
            'username': username
        }, broadcast=True, include_self=False)
        
        print(f"Usuário {username} conectado")

@socketio.on('disconnect')
def handle_disconnect():
    """Quando um cliente se desconecta"""
    if request.sid in online_users:
        user_id = online_users[request.sid]
        del online_users[request.sid]
        
        conn = get_db()
        c = conn.cursor()
        c.execute('SELECT username FROM users WHERE id = ?', (user_id,))
        user = c.fetchone()
        conn.close()
        
        if user:
            emit('user_left', {
                'username': user['username'],
                'user_id': user_id,
                'message': f'{user["username"]} saiu do chat'
            }, room='chat', broadcast=True)
            
            emit('user_offline', {
                'user_id': user_id,
                'username': user['username']
            }, broadcast=True)
            
            leave_room('chat')
            leave_room(f'user_{user_id}')
            print(f"Usuário {user['username']} desconectado")

@socketio.on('send_message')
def handle_message(data):
    """Quando uma mensagem é enviada"""
    if 'user_id' not in session:
        return
    
    message_text = data.get('message', '').strip()
    if not message_text:
        return
    
    # Salva no banco de dados
    conn = get_db()
    c = conn.cursor()
    c.execute('''INSERT INTO messages (sender_id, sender_username, message)
                 VALUES (?, ?, ?)''',
              (session['user_id'], session['username'], message_text))
    conn.commit()
    message_id = c.lastrowid
    conn.close()
    
    # Emite para todos os clientes
    emit('new_message', {
        'id': message_id,
        'sender_username': session['username'],
        'message': message_text,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'is_own': False
    }, room='chat', broadcast=True)

@socketio.on('typing')
def handle_typing(data):
    """Quando um usuário está digitando"""
    user_id = online_users.get(request.sid)
    if not user_id:
        return
    
    # Busca username
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT username FROM users WHERE id = ?', (user_id,))
    user = c.fetchone()
    conn.close()
    
    if user:
        room = data.get('room', 'chat')
        emit('user_typing', {
            'username': user['username'],
            'user_id': user_id,
            'is_typing': data.get('is_typing', False)
        }, room=room, broadcast=True, include_self=False)

@socketio.on('send_private_message')
def handle_private_message(data):
    """Quando uma mensagem privada é enviada"""
    # Obtém user_id dos usuários online
    user_id = online_users.get(request.sid)
    if not user_id:
        return
    
    # Busca username no banco
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT username FROM users WHERE id = ?', (user_id,))
    user = c.fetchone()
    if not user:
        conn.close()
        return
    
    username = user['username']
    receiver_id = data.get('receiver_id')
    message_text = data.get('message', '').strip()
    
    if not message_text or not receiver_id:
        conn.close()
        return
    
    # Busca ou cria conversa
    c.execute('''SELECT id FROM conversations 
                 WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)''',
              (user_id, receiver_id, receiver_id, user_id))
    conv = c.fetchone()
    
    if not conv:
        # Cria nova conversa
        c.execute('''INSERT INTO conversations (user1_id, user2_id, last_message, last_message_time)
                     VALUES (?, ?, ?, ?)''',
                  (min(user_id, receiver_id), 
                   max(user_id, receiver_id),
                   message_text, datetime.now().strftime('%Y-%m-%d %H:%M:%S')))
        conversation_id = c.lastrowid
    else:
        conversation_id = conv['id']
        # Atualiza última mensagem
        c.execute('''UPDATE conversations 
                     SET last_message = ?, last_message_time = ?
                     WHERE id = ?''',
                  (message_text, datetime.now().strftime('%Y-%m-%d %H:%M:%S'), conversation_id))
    
    # Insere mensagem
    file_url = data.get('file_url', '')
    file_type = data.get('file_type', '')
    file_name = data.get('file_name', '')
    
    c.execute('''INSERT INTO private_messages (conversation_id, sender_id, receiver_id, message, file_url, file_type, file_name)
                 VALUES (?, ?, ?, ?, ?, ?, ?)''',
              (conversation_id, user_id, receiver_id, message_text, file_url, file_type, file_name))
    message_id = c.lastrowid
    conn.commit()
    conn.close()
    
    # Emite para o receptor
    emit('new_private_message', {
        'id': message_id,
        'sender_id': user_id,
        'sender_username': username,
        'message': message_text,
        'file_url': file_url,
        'file_type': file_type,
        'file_name': file_name,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'conversation_id': conversation_id
    }, room=f'user_{receiver_id}')
    
    # Confirmação para o remetente
    emit('private_message_sent', {
        'id': message_id,
        'receiver_id': receiver_id,
        'message': message_text,
        'file_url': file_url,
        'file_type': file_type,
        'file_name': file_name,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    })

if __name__ == '__main__':
    init_db()
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)

