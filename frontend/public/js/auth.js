// js/auth.js

// Переключение табов
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        // Убираем active со всех
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        
        // Активируем нужный
        tab.classList.add('active');
        const target = tab.dataset.tab;
        document.getElementById(`${target}-form`).classList.add('active');
    });
});

// Обработка входа
document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = e.target.email.value;
    const password = e.target.password.value;

    // Имитация: ищем пользователя в localStorage
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.email === email && u.password === password);

    if (user) {
        loginUser(user);
    } else {
        showError('Неверный email или пароль');
    }
});

// Обработка регистрации
document.getElementById('register-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = e.target.name.value;
    const email = e.target.email.value;
    const password = e.target.password.value;
    const role = e.target.role.value;

    const users = JSON.parse(localStorage.getItem('users') || '[]');
    
    if (users.find(u => u.email === email)) {
        showError('Пользователь с таким email уже существует');
        return;
    }

    const newUser = {
        id: Date.now(),
        name,
        email,
        password, // В реальном проекте пароль хэшируется на бэкенде!
        role,
        createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));
    
    loginUser(newUser);
});

// Функция "входа" (сохраняем сессию и редиректим)
function loginUser(user) {
    // Сохраняем текущего пользователя
    localStorage.setItem('currentUser', JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }));

    // Редирект в зависимости от роли
    if (user.role === 'psychologist') {
        window.location.href = 'psychologist-dashboard.html';
    } else {
        window.location.href = 'client-dashboard.html';
    }
}

function showError(msg) {
    const errorEl = document.getElementById('auth-error');
    errorEl.textContent = msg;
    errorEl.style.display = 'block';
    setTimeout(() => errorEl.style.display = 'none', 4000);
}