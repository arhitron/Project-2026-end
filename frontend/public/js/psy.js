// js/psy.js — Логика кабинета специалиста

const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

let showArchived = false;
let currentAssignSurveyId = null;
let activeDashboardDetail = 'surveys';

function logout() {
    PsyAPI.logout();
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

async function getAllClients() {
    return PsyAPI.getClients();
}

async function getAllClientsForAssign() {
    return PsyAPI.getAllClients();
}

async function updateStats() {
    try {
        const [surveys, responses, clients] = await Promise.all([
            PsyAPI.getSurveys(),
            PsyAPI.getResponses(),
            getAllClients()
        ]);

        const activeCount = surveys.filter(s => s.isActive && !s.isArchived).length;

        document.getElementById('stat-surveys').textContent = activeCount;
        document.getElementById('stat-clients').textContent = clients.length;
        document.getElementById('stat-responses').textContent = responses.length;

        await renderDashboardDetail(activeDashboardDetail, { surveys, responses, clients });
    } catch (err) {
        showToast(err.message || 'Не удалось загрузить статистику', 'warning');
    }
}

async function renderDashboardDetail(type, data = {}) {
    activeDashboardDetail = type;
    const container = document.getElementById('dashboard-detail');
    if (!container) return;

    document.querySelectorAll('.stat-card.interactive').forEach(card => {
        card.classList.toggle('active', card.dataset.detail === type);
    });

    try {
        const surveys = data.surveys || await PsyAPI.getSurveys();
        const responses = data.responses || await PsyAPI.getResponses();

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
            const clients = data.clients || await getAllClients();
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
                const assignedCount = client.assignedCount || 0;
                const completedCount = client.completedCount || 0;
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
    } catch (err) {
        showToast(err.message || 'Не удалось загрузить данные', 'warning');
    }
}

async function renderMySurveys() {
    const container = document.getElementById('my-surveys-list');

    try {
        const [surveys, responses] = await Promise.all([
            PsyAPI.getSurveys(),
            PsyAPI.getResponses()
        ]);

        let mySurveys = surveys.slice();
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
    } catch (err) {
        showToast(err.message || 'Не удалось загрузить опросы', 'warning');
    }
}

async function renderResultsOverview() {
    const container = document.getElementById('results-overview-list');
    if (!container) return;

    try {
        const [surveys, responses] = await Promise.all([
            PsyAPI.getSurveys(),
            PsyAPI.getResponses()
        ]);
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
    } catch (err) {
        showToast(err.message || 'Не удалось загрузить результаты', 'warning');
    }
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

async function toggleSurveyStatus(surveyId) {
    try {
        const surveys = await PsyAPI.getSurveys();
        const survey = surveys.find(s => s.id === surveyId);
        if (!survey) return;

        await PsyAPI.updateSurvey(surveyId, { isActive: !survey.isActive });
        await updateStats();
        await renderMySurveys();
    } catch (err) {
        showToast(err.message || 'Не удалось изменить статус опроса', 'warning');
    }
}

async function archiveSurvey(surveyId) {
    try {
        const surveys = await PsyAPI.getSurveys();
        const survey = surveys.find(s => s.id === surveyId);
        if (!survey) return;

        const actionText = survey.isArchived
            ? 'Восстановить опрос из архива?'
            : 'Переместить опрос в архив? Он станет недоступен для прохождения.';
        if (!confirm(actionText)) return;

        const fields = { isArchived: !survey.isArchived };
        if (!survey.isArchived) {
            fields.isActive = false;
        }

        await PsyAPI.updateSurvey(surveyId, fields);
        await updateStats();
        await renderMySurveys();
    } catch (err) {
        showToast(err.message || 'Не удалось переместить опрос в архив', 'warning');
    }
}

async function deleteSurvey(surveyId) {
    if (!confirm('Удалить опрос безвозвратно?')) return;

    try {
        await PsyAPI.deleteSurvey(surveyId);
        await updateStats();
        await renderMySurveys();
        await renderResultsOverview();
        showToast('Опрос удалён', 'info');
    } catch (err) {
        showToast(err.message || 'Нельзя удалить опрос с пройденными ответами. Используйте архивирование.', 'warning');
    }
}

async function duplicateSurvey(surveyId) {
    try {
        await PsyAPI.duplicateSurvey(surveyId);
        showToast('Копия опроса создана. Вы можете отредактировать и активировать её.', 'success');
        await updateStats();
        await renderMySurveys();
    } catch (err) {
        showToast(err.message || 'Не удалось создать копию опроса', 'warning');
    }
}

function viewResults(surveyId) {
    window.location.href = `results.html?id=${surveyId}`;
}

async function openAssignModal(surveyId) {
    try {
        const [survey, clients, assignedClientIds] = await Promise.all([
            PsyAPI.getSurveyById(surveyId),
            getAllClientsForAssign(),
            PsyAPI.getAssignments(surveyId)
        ]);

        currentAssignSurveyId = surveyId;
        document.getElementById('assign-survey-name').textContent = survey.title;

        const list = document.getElementById('clients-list');
        list.innerHTML = '';

        clients.forEach(client => {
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
    } catch (err) {
        showToast(err.message || 'Не удалось открыть назначение опроса', 'warning');
    }
}

function closeAssignModal() {
    document.getElementById('assign-modal').style.display = 'none';
    currentAssignSurveyId = null;
}

async function saveAssignments() {
    const checkboxes = document.querySelectorAll('#clients-list input[type="checkbox"]:checked');
    const selectedIds = Array.from(checkboxes).map(cb => Number(cb.value));

    try {
        await PsyAPI.saveAssignments(currentAssignSurveyId, selectedIds);
        closeAssignModal();
        await updateStats();
        showToast(`Опрос назначен ${selectedIds.length} клиентам`, 'success');
    } catch (err) {
        showToast(err.message || 'Не удалось сохранить назначения', 'warning');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const toggleArchivedBtn = document.getElementById('toggle-archived');
    if (toggleArchivedBtn) {
        toggleArchivedBtn.addEventListener('click', async function () {
            showArchived = !showArchived;
            this.textContent = showArchived ? '🗄 Скрыть архивные' : '🗄 Показать архивные';
            this.classList.toggle('active', showArchived);
            await renderMySurveys();
        });
    }

    const surveysSearch = document.getElementById('surveys-search');
    const surveysStatusFilter = document.getElementById('surveys-status-filter');
    const resultsSearch = document.getElementById('results-search');

    if (surveysSearch) surveysSearch.addEventListener('input', () => renderMySurveys());
    if (surveysStatusFilter) surveysStatusFilter.addEventListener('change', () => renderMySurveys());
    if (resultsSearch) resultsSearch.addEventListener('input', () => renderResultsOverview());

    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', async (e) => {
            e.preventDefault();
            const target = link.dataset.section;

            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

            link.classList.add('active');
            const targetSection = document.getElementById(`section-${target}`);
            if (targetSection) {
                targetSection.classList.add('active');
            }

            if (target === 'surveys') await renderMySurveys();
            if (target === 'results') await renderResultsOverview();
            if (target === 'dashboard') await updateStats();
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

    await updateStats();
    await renderMySurveys();
    await renderResultsOverview();
});
