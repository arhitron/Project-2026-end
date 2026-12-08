// Проверка авторизации
const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'client') {
    window.location.href = 'login.html';
}

// Показываем имя
document.getElementById('user-name').textContent = currentUser.name;

// Имитация данных опросов (позже будет fetch)
const mockSurveys = [
    { id: 1, title: 'Первичная анкета', desc: 'Для знакомства со специалистом', status: 'available' },
    { id: 2, title: 'Оценка уровня стресса', desc: 'Шкала Депрессии Бека', status: 'available' },
    { id: 3, title: 'Дневник настроения', desc: 'Прошлой недели', status: 'completed' }
];

function renderSurveys() {
    const available = document.getElementById('available-surveys');
    const completed = document.getElementById('completed-surveys');

    mockSurveys.forEach(s => {
        const card = document.createElement('div');
        card.className = 'survey-card' + (s.status === 'completed' ? ' completed' : '');
        card.innerHTML = `
            <h3>${s.title}</h3>
            <p>${s.desc}</p>
            ${s.status === 'available' 
                ? '<button class="btn-start" onclick="startSurvey(' + s.id + ')">Пройти</button>'
                : '<span style="color:#6B9E7A;">✓ Пройден</span>'}
        `;
        (s.status === 'available' ? available : completed).appendChild(card);
    });
}

function startSurvey(id) {
    window.location.href = `survey.html?id=${id}`;
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

renderSurveys();