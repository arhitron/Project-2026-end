// js/psy.js

// Флаг для отображения архивных опросов
let showArchived = false;

// Обработчик кнопки "Показать архивные"
document.getElementById('toggle-archived').addEventListener('click', function() {
    showArchived = !showArchived;
    this.textContent = showArchived ? '🗄 Скрыть архивные' : '🗄 Показать архивные';
    this.style.background = showArchived ? '#f0f0f0' : 'white';
    renderMySurveys();
});

function renderMySurveys() {
    const container = document.getElementById('my-surveys-list');
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    
    // Фильтруем опросы текущего психолога
    let mySurveys = surveys.filter(s => s.psychologistId === currentUser.id);

    // Если не показываем архивные — фильтруем их
    if (!showArchived) {
        mySurveys = mySurveys.filter(s => !s.isArchived);
    }

    // Сортируем: сначала активные, потом архивные
    mySurveys.sort((a, b) => a.isArchived - b.isArchived);

    if (mySurveys.length === 0) {
        container.innerHTML = '<p style="color: #888; text-align: center; padding: 2rem;">У вас пока нет опросов</p>';
        return;
    }

    container.innerHTML = '';

    mySurveys.forEach(survey => {
        const surveyResponses = responses.filter(r => r.surveyId === survey.id);
        const hasResponses = surveyResponses.length > 0;
        const createdDate = new Date(survey.createdAt).toLocaleDateString('ru-RU');

        const card = document.createElement('div');
        // Добавляем класс archived, если опрос в архиве
        card.className = 'survey-card' + (survey.isArchived ? ' archived' : '');
        
        card.innerHTML = `
            <h3>${survey.title} ${survey.isArchived ? '<span class="archive-badge">В архиве</span>' : ''}</h3>
            <p>${survey.description || 'Без описания'}</p>
            <div class="survey-meta">
                <span>📅 Создан: ${createdDate}</span>
                <span>📊 Ответов: ${surveyResponses.length}</span>
                <span>${survey.isActive ? '🟢 Активен' : '⚪ Неактивен'}</span>
            </div>
            <div class="survey-actions">
                <button class="btn-copy-link" data-code="${survey.linkCode}">🔗 Копировать ссылку</button>
                <button class="btn-view-results" data-id="${survey.id}">📈 Результаты</button>
                
                ${!survey.isArchived ? `
                    <button class="btn-toggle-status" data-id="${survey.id}">
                        ${survey.isActive ? '⏸ Деактивировать' : '▶ Активировать'}
                    </button>
                    <button class="btn-archive" data-id="${survey.id}">
                        📥 В архив
                    </button>
                ` : `
                    <button class="btn-archive" data-id="${survey.id}">
                        📤 Разархивировать
                    </button>
                `}

                ${!hasResponses ? `
                    <a href="create-survey.html?id=${survey.id}" class="btn-edit" style="text-decoration:none; display:inline-block; text-align:center; padding: 0.5rem 1rem; border-radius: 6px; background: #17a2b8; color: white;">✏️ Редактировать</a>
                    <button class="btn-delete" data-id="${survey.id}">🗑 Удалить</button>
                ` : `
                    <button class="btn-duplicate" data-id="${survey.id}">📋 Создать копию</button>
                `}
            </div>
            ${hasResponses ? '<div class="locked-hint">🔒 Редактирование и удаление заблокированы — есть пройденные ответы</div>' : ''}
            <button class="btn-assign" data-id="${survey.id}" style="background: #28a745 !important;">👥 Назначить</button>
        `;

        container.appendChild(card);
    });

    setupSurveyButtons();
}

// Назначение обработчиков на новые кнопки
function setupSurveyButtons() {
    // ... (ваши старые обработчики для copy-link, view-results, toggle-status) ...

    // Обработчик архивирования
    document.querySelectorAll('.btn-archive').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(e.target.dataset.id);
            archiveSurvey(id);
        });
    });

    // Обработчик удаления
    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(e.target.dataset.id);
            deleteSurvey(id);
        });
    });
    
    // Обработчик дублирования (если добавите)
    document.querySelectorAll('.btn-duplicate').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(e.target.dataset.id);
            duplicateSurvey(id);
        });
    });
}

// --- ФУНКЦИЯ АРХИВИРОВАНИЯ ---
function archiveSurvey(id) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === id);
    
    if (survey) {
        // Переключаем статус
        survey.isArchived = !survey.isArchived;
        
        // Если архивируем — автоматически деактивируем (чтобы по ссылке нельзя было пройти)
        if (survey.isArchived) {
            survey.isActive = false;
        }
        
        localStorage.setItem('surveys', JSON.stringify(surveys));
        renderMySurveys();
    }
}

// --- ФУНКЦИЯ УДАЛЕНИЯ ---
function deleteSurvey(id) {
    // 1. Проверяем, есть ли ответы
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const hasResponses = responses.some(r => r.surveyId === id);
    
    // 2. Блокируем удаление, если есть ответы
    if (hasResponses) {
        alert('⚠️ Нельзя удалить опрос, на который уже есть ответы! Данные клиентов будут потеряны. Используйте архивирование.');
        return;
    }
    
    // 3. Подтверждение
    if (!confirm('Вы уверены, что хотите удалить этот опрос безвозвратно?')) {
        return;
    }
    
    // 4. Удаляем
    let surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    surveys = surveys.filter(s => s.id !== id);
    localStorage.setItem('surveys', JSON.stringify(surveys));
    
    renderMySurveys();
}

// --- ФУНКЦИЯ ДУБЛИРОВАНИЯ (Бонус) ---
function duplicateSurvey(id) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const original = surveys.find(s => s.id === id);
    
    if (!original) return;
    
    const copy = {
        ...original,
        id: Date.now(),
        title: original.title + ' (копия)',
        linkCode: generateRandomCode(8), // ваша функция генерации кода
        accessKey: generateRandomCode(16),
        createdAt: new Date().toISOString(),
        isActive: false,
        isArchived: false
    };
    
    surveys.push(copy);
    localStorage.setItem('surveys', JSON.stringify(surveys));
    
    alert(`Опрос скопирован! Вы можете отредактировать его и активировать.`);
    renderMySurveys();
}

// Дублирование опроса
function duplicateSurvey(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const original = surveys.find(s => s.id === surveyId);
    
    if (!original) return;
    
    const copy = {
        ...original,
        id: Date.now(),
        title: original.title + ' (копия)',
        linkCode: generateRandomCode(8),
        accessKey: generateRandomCode(16),
        createdAt: new Date().toISOString(),
        isActive: false,  // Новая копия неактивна по умолчанию
        isArchived: false
    };
    
    surveys.push(copy);
    localStorage.setItem('surveys', JSON.stringify(surveys));
    
    alert(`Опрос скопирован! Новая ссылка:\nhttp://localhost:3000/survey.html?code=${copy.linkCode}`);
    renderMySurveys();
}

// Удаление (мягкое — в архив)
function archiveSurvey(surveyId) {
    if (!confirm('Переместить опрос в архив? Он станет недоступен для прохождения.')) return;
    
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    
    survey.isArchived = !survey.isArchived;
    survey.isActive = false;  // Архивный опрос всегда неактивен
    
    localStorage.setItem('surveys', JSON.stringify(surveys));
    renderMySurveys();
}

// Жёсткое удаление (только если нет ответов)
function deleteSurvey(surveyId) {
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const hasResponses = responses.some(r => r.surveyId === surveyId);
    
    if (hasResponses) {
        alert('Нельзя удалить опрос с пройденными ответами. Сначала архивируйте его.');
        return;
    }
    
    if (!confirm('Удалить опрос безвозвратно?')) return;
    
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const filtered = surveys.filter(s => s.id !== surveyId);
    localStorage.setItem('surveys', JSON.stringify(filtered));
    
    renderMySurveys();
}

// Просмотр результатов
function viewResults(surveyId) {
    window.location.href = `results.html?id=${surveyId}`;
}

// Переключение статуса опроса
function toggleSurveyStatus(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    
    survey.isActive = !survey.isActive;
    localStorage.setItem('surveys', JSON.stringify(surveys));
    
    renderMySurveys(); // Перерисовываем список
}

// Вызываем при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    // ... существующий код ...
    
    // Добавляем вызов renderMySurveys при переключении на секцию опросов
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            // ... существующий код переключения секций ...
            
            if (section === 'surveys') {
                renderMySurveys();
            }
        });
    });
});
// Имитация базы клиентов (в будущем будет приходить с бэкенда)
const mockClients = [
    { id: 101, name: 'Иванов Иван Иванович', email: 'ivanov@mail.ru' },
    { id: 102, name: 'Петрова Анна Сергеевна', email: 'petrova@mail.ru' },
    { id: 103, name: 'Сидоров Петр Петрович', email: 'sidorov@mail.ru' }
];

let currentAssignSurveyId = null;

// Функция открытия модального окна
function openAssignModal(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    if (!survey) return;

    currentAssignSurveyId = surveyId;
    document.getElementById('assign-survey-name').textContent = survey.title;
    
    // Загружаем текущие назначения
    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');
    const assignedClientIds = assignments[surveyId] || [];

    // Рендерим список клиентов
    const list = document.getElementById('clients-list');
    list.innerHTML = '';
    
    mockClients.forEach(client => {
        const isChecked = assignedClientIds.includes(client.id) ? 'checked' : '';
        list.innerHTML += `
            <label style="display:flex; align-items:center; gap:0.5rem; padding:0.5rem; border-bottom:1px solid #eee; cursor:pointer;">
                <input type="checkbox" value="${client.id}" ${isChecked}>
                <div>
                    <div style="font-weight:600;">${client.name}</div>
                    <div style="font-size:0.85rem; color:#888;">${client.email}</div>
                </div>
            </label>
        `;
    });

    document.getElementById('assign-modal').style.display = 'flex';
}

function closeAssignModal() {
    document.getElementById('assign-modal').style.display = 'none';
    currentAssignSurveyId = null;
}

function saveAssignments() {
    const checkboxes = document.querySelectorAll('#clients-list input[type="checkbox"]:checked');
    const selectedIds = Array.from(checkboxes).map(cb => parseInt(cb.value));

    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');
    assignments[currentAssignSurveyId] = selectedIds;
    localStorage.setItem('assignments', JSON.stringify(assignments));

    closeAssignModal();
    alert(`Опрос назначен ${selectedIds.length} клиентам.`);
}

// Не забудьте добавить обработчик в setupSurveyButtons():
// document.querySelectorAll('.btn-assign').forEach(btn => {
//     btn.addEventListener('click', (e) => openAssignModal(parseInt(e.target.dataset.id)));
// });