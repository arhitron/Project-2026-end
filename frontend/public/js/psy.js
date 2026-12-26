// js/psy.js — Логика кабинета специалиста

const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

let showArchived = false;
let currentAssignSurveyId = null;
let activeDashboardDetail = 'surveys';

const mockClients = [
    { id: 101, name: 'Иванов Иван Иванович', email: 'ivanov@mail.ru' },
    { id: 102, name: 'Петрова Анна Сергеевна', email: 'petrova@mail.ru' },
    { id: 103, name: 'Сидоров Петр Петрович', email: 'sidorov@mail.ru' }
];

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

function getAllClients() {
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const registeredClients = users
        .filter(u => u.role === 'client')
        .map(u => ({ id: u.id, name: u.name, email: u.email }));

    const merged = [...registeredClients];
    mockClients.forEach(mc => {
        if (!merged.some(c => c.email === mc.email)) {
            merged.push(mc);
        }
    });
    return merged;
}

function generateRandomCode(length) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function updateStats() {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]')
        .filter(s => s.psychologistId === currentUser.id);
    const activeCount = surveys.filter(s => s.isActive && !s.isArchived).length;

    const mySurveyIds = new Set(surveys.map(s => s.id));
    const responses = JSON.parse(localStorage.getItem('responses') || '[]')
        .filter(r => mySurveyIds.has(r.surveyId));

    document.getElementById('stat-surveys').textContent = activeCount;
    document.getElementById('stat-clients').textContent = getAllClients().length;
    document.getElementById('stat-responses').textContent = responses.length;

    renderDashboardDetail(activeDashboardDetail);
}

function renderDashboardDetail(type) {
    activeDashboardDetail = type;
    const container = document.getElementById('dashboard-detail');
    if (!container) return;

    document.querySelectorAll('.stat-card.interactive').forEach(card => {
        card.classList.toggle('active', card.dataset.detail === type);
    });

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]')
        .filter(s => s.psychologistId === currentUser.id);
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');

    if (type === 'surveys') {
        const activeSurveys = surveys.filter(s => s.isActive && !s.isArchived);
        container.innerHTML = `
            <div class="dashboard-detail-header">
                <h3>📝 Активные опросы (${activeSurveys.length})</h3>
                <a href="create-survey.html" class="btn-secondary">+ Создать опрос</a>
            </div>
            <div class="dashboard-detail-list" id="detail-list"></div>
        `;
        const list = container.querySelector('#detail-list');
        if (activeSurveys.length === 0) {
            list.innerHTML = '<p class="empty-state">Нет активных опросов</p>';
            return;
        }
        activeSurveys.forEach(s => {
            const count = responses.filter(r => r.surveyId === s.id).length;
            const item = document.createElement('div');
            item.className = 'dashboard-detail-item';
            item.innerHTML = `
                <div>
                    <strong>${s.title}</strong>
                    <div class="dashboard-detail-meta">Вопросов: ${s.questions.length} • Ответов: ${count}</div>
                </div>
                <div class="survey-actions">
                    <button type="button" onclick="viewResults(${s.id})">📈 Результаты</button>
                    <button type="button" class="btn-assign" onclick="openAssignModal(${s.id})">👥 Назначить</button>
                </div>
            `;
            list.appendChild(item);
        });
        return;
    }

    if (type === 'clients') {
        const clients = getAllClients();
        const mySurveyIds = new Set(surveys.map(s => s.id));
        container.innerHTML = `
            <div class="dashboard-detail-header">
                <h3>👥 Клиенты (${clients.length})</h3>
            </div>
            <div class="dashboard-detail-list" id="detail-list"></div>
        `;
        const list = container.querySelector('#detail-list');
        if (clients.length === 0) {
            list.innerHTML = '<p class="empty-state">Клиентов пока нет</p>';
            return;
        }
        clients.forEach(client => {
            const assignedCount = surveys.filter(s => (assignments[s.id] || []).includes(client.id)).length;
            const completedCount = responses.filter(r => mySurveyIds.has(r.surveyId) && r.clientId === client.id).length;
            const item = document.createElement('div');
            item.className = 'dashboard-detail-item';
            item.innerHTML = `
                <div>
                    <strong>${client.name}</strong>
                    <div class="dashboard-detail-meta">${client.email}</div>
                </div>
                <div class="dashboard-detail-meta">Назначено: ${assignedCount} • Пройдено: ${completedCount}</div>
            `;
            list.appendChild(item);
        });
        return;
    }

    if (type === 'responses') {
        const mySurveyMap = new Map(surveys.map(s => [s.id, s]));
        const myResponses = responses
            .filter(r => mySurveyMap.has(r.surveyId))
            .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

        container.innerHTML = `
            <div class="dashboard-detail-header">
                <h3>📊 Полученные ответы (${myResponses.length})</h3>
            </div>
            <div class="dashboard-detail-list" id="detail-list"></div>
        `;
        const list = container.querySelector('#detail-list');
        if (myResponses.length === 0) {
            list.innerHTML = '<p class="empty-state">Ответов пока нет</p>';
            return;
        }
        myResponses.forEach(r => {
            const survey = mySurveyMap.get(r.surveyId);
            const dateStr = new Date(r.submittedAt).toLocaleString('ru-RU');
            const item = document.createElement('div');
            item.className = 'dashboard-detail-item';
            item.innerHTML = `
                <div>
                    <strong>${survey ? survey.title : 'Опрос'}</strong>
                    <div class="dashboard-detail-meta">Клиент: ${r.clientName || 'Аноним'} • ${dateStr}</div>
                </div>
                <div class="survey-actions">
                    <button type="button" onclick="viewResults(${r.surveyId})">Открыть</button>
                </div>
            `;
            list.appendChild(item);
        });
    }
}

function renderMySurveys() {
    const container = document.getElementById('my-surveys-list');
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');

    let mySurveys = surveys.filter(s => s.psychologistId === currentUser.id);
    if (!showArchived) {
        mySurveys = mySurveys.filter(s => !s.isArchived);
    }

    const searchQuery = (document.getElementById('surveys-search')?.value || '').trim().toLowerCase();
    const statusFilter = document.getElementById('surveys-status-filter')?.value || 'all';

    if (searchQuery) {
        mySurveys = mySurveys.filter(s => s.title.toLowerCase().includes(searchQuery));
    }
    if (statusFilter === 'active') {
        mySurveys = mySurveys.filter(s => s.isActive);
    } else if (statusFilter === 'inactive') {
        mySurveys = mySurveys.filter(s => !s.isActive);
    }

    mySurveys.sort((a, b) => Number(a.isArchived) - Number(b.isArchived));

    if (mySurveys.length === 0) {
        container.innerHTML = '<p class="empty-state">У вас пока нет опросов</p>';
        return;
    }

    container.innerHTML = '';
    mySurveys.forEach(survey => {
        const surveyResponses = responses.filter(r => r.surveyId === survey.id);
        const hasResponses = surveyResponses.length > 0;
        const createdDate = new Date(survey.createdAt).toLocaleDateString('ru-RU');

        const card = document.createElement('div');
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
                <button type="button" class="btn-copy-link" data-code="${survey.linkCode}">🔗 Копировать ссылку</button>
                <button type="button" class="btn-view-results" data-id="${survey.id}">📈 Результаты</button>
                <button type="button" class="btn-assign" data-id="${survey.id}">👥 Назначить</button>
                ${!survey.isArchived ? `
                    <button type="button" class="btn-toggle-status" data-id="${survey.id}">
                        ${survey.isActive ? '⏸ Деактивировать' : '▶ Активировать'}
                    </button>
                    <button type="button" class="btn-archive" data-id="${survey.id}">📥 В архив</button>
                ` : `
                    <button type="button" class="btn-archive" data-id="${survey.id}">📤 Разархивировать</button>
                `}
                ${!hasResponses ? `
                    <a href="create-survey.html?id=${survey.id}" class="btn-edit">✏️ Редактировать</a>
                    <button type="button" class="btn-delete" data-id="${survey.id}">🗑 Удалить</button>
                ` : `
                    <button type="button" class="btn-duplicate" data-id="${survey.id}">📋 Создать копию</button>
                `}
            </div>
            ${hasResponses ? '<div class="locked-hint">🔒 Редактирование и удаление заблокированы — уже есть ответы клиентов</div>' : ''}
        `;

        container.appendChild(card);
    });

    setupSurveyButtons();
}

function renderResultsOverview() {
    const container = document.getElementById('results-overview-list');
    if (!container) return;

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]')
        .filter(s => s.psychologistId === currentUser.id);
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const query = (document.getElementById('results-search')?.value || '').trim().toLowerCase();

    const filteredSurveys = surveys.filter(survey => {
        if (!query) return true;
        if (survey.title.toLowerCase().includes(query)) return true;
        return responses.some(r =>
            r.surveyId === survey.id &&
            (r.clientName || 'аноним').toLowerCase().includes(query)
        );
    });

    if (filteredSurveys.length === 0) {
        container.innerHTML = '<p class="empty-state">Ничего не найдено</p>';
        return;
    }

    container.innerHTML = '';
    filteredSurveys.forEach(survey => {
        const count = responses.filter(r => r.surveyId === survey.id).length;
        const card = document.createElement('div');
        card.className = 'survey-card';
        card.innerHTML = `
            <h3>${survey.title}</h3>
            <p>${survey.description || 'Без описания'}</p>
            <div class="survey-meta">
                <span>❓ Вопросов: ${survey.questions.length}</span>
                <span>📊 Ответов: ${count}</span>
            </div>
            <div class="survey-actions">
                <button type="button" onclick="viewResults(${survey.id})">Открыть результаты</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function setupSurveyButtons() {
    document.querySelectorAll('.btn-copy-link').forEach(btn => {
        btn.addEventListener('click', () => {
            const url = `${window.location.origin}${window.location.pathname.replace('psy-dashboard.html', 'survey.html')}?code=${btn.dataset.code}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url).then(() => {
                    showToast('Ссылка на опрос скопирована', 'success');
                }).catch(() => {
                    showToast(`Ссылка: ${url}`, 'info', 6000);
                });
            } else {
                showToast(`Ссылка: ${url}`, 'info', 6000);
            }
        });
    });

    document.querySelectorAll('.btn-view-results').forEach(btn => {
        btn.addEventListener('click', () => viewResults(Number(btn.dataset.id)));
    });

    document.querySelectorAll('.btn-toggle-status').forEach(btn => {
        btn.addEventListener('click', () => toggleSurveyStatus(Number(btn.dataset.id)));
    });

    document.querySelectorAll('.btn-archive').forEach(btn => {
        btn.addEventListener('click', () => archiveSurvey(Number(btn.dataset.id)));
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => deleteSurvey(Number(btn.dataset.id)));
    });

    document.querySelectorAll('.btn-duplicate').forEach(btn => {
        btn.addEventListener('click', () => duplicateSurvey(Number(btn.dataset.id)));
    });

    document.querySelectorAll('.btn-assign').forEach(btn => {
        btn.addEventListener('click', () => openAssignModal(Number(btn.dataset.id)));
    });
}

function toggleSurveyStatus(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    if (!survey) return;

    survey.isActive = !survey.isActive;
    localStorage.setItem('surveys', JSON.stringify(surveys));
    updateStats();
    renderMySurveys();
}

function archiveSurvey(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    if (!survey) return;

    const actionText = survey.isArchived
        ? 'Восстановить опрос из архива?'
        : 'Переместить опрос в архив? Он станет недоступен для прохождения.';
    if (!confirm(actionText)) return;

    survey.isArchived = !survey.isArchived;
    if (survey.isArchived) {
        survey.isActive = false;
    }

    localStorage.setItem('surveys', JSON.stringify(surveys));
    updateStats();
    renderMySurveys();
}

function deleteSurvey(surveyId) {
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    if (responses.some(r => r.surveyId === surveyId)) {
        showToast('Нельзя удалить опрос с пройденными ответами. Используйте архивирование.', 'warning');
        return;
    }
    if (!confirm('Удалить опрос безвозвратно?')) return;

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]')
        .filter(s => s.id !== surveyId);
    localStorage.setItem('surveys', JSON.stringify(surveys));
    updateStats();
    renderMySurveys();
    renderResultsOverview();
    showToast('Опрос удалён', 'info');
}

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
        isActive: false,
        isArchived: false
    };

    surveys.push(copy);
    localStorage.setItem('surveys', JSON.stringify(surveys));
    showToast('Копия опроса создана. Вы можете отредактировать и активировать её.', 'success');
    updateStats();
    renderMySurveys();
}

function viewResults(surveyId) {
    window.location.href = `results.html?id=${surveyId}`;
}

function openAssignModal(surveyId) {
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.id === surveyId);
    if (!survey) return;

    currentAssignSurveyId = surveyId;
    document.getElementById('assign-survey-name').textContent = survey.title;

    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');
    const assignedClientIds = assignments[surveyId] || [];
    const list = document.getElementById('clients-list');
    list.innerHTML = '';

    getAllClients().forEach(client => {
        const checked = assignedClientIds.includes(client.id) ? 'checked' : '';
        const label = document.createElement('label');
        label.className = 'client-option';
        label.innerHTML = `
            <input type="checkbox" value="${client.id}" ${checked}>
            <div>
                <div class="client-option-name">${client.name}</div>
                <div class="client-option-email">${client.email}</div>
            </div>
        `;
        list.appendChild(label);
    });

    document.getElementById('assign-modal').style.display = 'flex';
}

function closeAssignModal() {
    document.getElementById('assign-modal').style.display = 'none';
    currentAssignSurveyId = null;
}

function saveAssignments() {
    const checkboxes = document.querySelectorAll('#clients-list input[type="checkbox"]:checked');
    const selectedIds = Array.from(checkboxes).map(cb => Number(cb.value));

    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');
    assignments[currentAssignSurveyId] = selectedIds;
    localStorage.setItem('assignments', JSON.stringify(assignments));

    closeAssignModal();
    updateStats();
    showToast(`Опрос назначен ${selectedIds.length} клиентам`, 'success');
}

document.addEventListener('DOMContentLoaded', () => {
    const toggleArchivedBtn = document.getElementById('toggle-archived');
    if (toggleArchivedBtn) {
        toggleArchivedBtn.addEventListener('click', function () {
            showArchived = !showArchived;
            this.textContent = showArchived ? '🗄 Скрыть архивные' : '🗄 Показать архивные';
            this.classList.toggle('active', showArchived);
            renderMySurveys();
        });
    }

    const surveysSearch = document.getElementById('surveys-search');
    const surveysStatusFilter = document.getElementById('surveys-status-filter');
    const resultsSearch = document.getElementById('results-search');

    if (surveysSearch) surveysSearch.addEventListener('input', renderMySurveys);
    if (surveysStatusFilter) surveysStatusFilter.addEventListener('change', renderMySurveys);
    if (resultsSearch) resultsSearch.addEventListener('input', renderResultsOverview);

    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const target = link.dataset.section;

            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

            link.classList.add('active');
            const targetSection = document.getElementById(`section-${target}`);
            if (targetSection) {
                targetSection.classList.add('active');
            }

            if (target === 'surveys') renderMySurveys();
            if (target === 'results') renderResultsOverview();
            if (target === 'dashboard') updateStats();
        });
    });

    document.querySelectorAll('.stat-card.interactive').forEach(card => {
        card.addEventListener('click', () => renderDashboardDetail(card.dataset.detail));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                renderDashboardDetail(card.dataset.detail);
            }
        });
    });

    updateStats();
    renderMySurveys();
    renderResultsOverview();
});
