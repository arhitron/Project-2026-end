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
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = e.target.email.value;
    const password = e.target.password.value;

    try {
        const user = await PsyAPI.login(email, password);
        loginUser(user);
    } catch (err) {
        showError(err.message || 'Неверный email или пароль');
    }
});

// Обработка регистрации
document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = e.target.name.value;
    const email = e.target.email.value;
    const password = e.target.password.value;
    const role = e.target.role.value;

    try {
        const user = await PsyAPI.register({ name, email, password, role });
        loginUser(user);
    } catch (err) {
        showError(err.message || 'Не удалось зарегистрироваться');
    }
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
        window.location.href = 'psy-dashboard.html';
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
