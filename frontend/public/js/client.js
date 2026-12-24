// js/client.js

// Проверка авторизации
const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'client') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

// Функция рендеринга опросов
function renderSurveys() {
    const availableContainer = document.getElementById('available-surveys');
    const completedContainer = document.getElementById('completed-surveys');
    
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');

    availableContainer.innerHTML = '';
    completedContainer.innerHTML = '';
    
    // Фильтруем: показываем только активные опросы, назначенные текущему клиенту
    const mySurveys = surveys.filter(s => {
        const assignedTo = assignments[s.id] || [];
        return s.isActive && !s.isArchived && assignedTo.includes(currentUser.id);
    });
    
    mySurveys.forEach(survey => {
        const completed = responses.find(r => 
            r.surveyId === survey.id && r.clientId === currentUser.id
        );
        
        const card = document.createElement('div');
        card.className = 'survey-card' + (completed ? ' completed' : '');
        
        const createdDate = new Date(survey.createdAt).toLocaleDateString('ru-RU');
        
        card.innerHTML = `
            <h3>${survey.title}</h3>
            <p>${survey.description || 'Без описания'}</p>
            <div class="survey-meta">
                <span>📅 Создан: ${createdDate}</span>
            </div>
            ${completed 
                ? `<span style="color:#6B9E7A; font-weight:600;">✓ Пройден ${new Date(completed.submittedAt).toLocaleDateString('ru-RU')}</span>`
                : `<button class="btn-start" onclick="startSurvey('${survey.linkCode}')">Пройти опрос</button>`
            }
        `;
        
        if (completed) {
            completedContainer.appendChild(card);
        } else {
            availableContainer.appendChild(card);
        }
    });
    
    if (availableContainer.children.length === 0) {
        availableContainer.innerHTML = '<p style="color: #888; text-align: center; padding: 2rem;">Вам пока не назначено ни одного опроса</p>';
    }
    
    if (completedContainer.children.length === 0) {
        completedContainer.innerHTML = '<p style="color: #888; text-align: center; padding: 2rem;">Вы ещё не прошли ни один опрос</p>';
    }
}

function startSurvey(code) {
    window.location.href = `survey.html?code=${code}`;
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

// Запуск
renderSurveys();