// js/client.js

const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
if (!currentUser || currentUser.role !== 'client') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

async function renderSurveys() {
    const availableContainer = document.getElementById('available-surveys');
    const completedContainer = document.getElementById('completed-surveys');

    try {
        const surveys = await PsyAPI.getAssignedSurveys();

        availableContainer.innerHTML = '';
        completedContainer.innerHTML = '';

        surveys.forEach(survey => {
            const completed = survey.isCompleted;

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
                    ? `<span class="completed-badge">✓ Пройден ${new Date(survey.completedAt || survey.createdAt).toLocaleDateString('ru-RU')}</span>`
                    : `<button type="button" class="btn-primary" onclick="startSurvey('${survey.linkCode}')">Пройти опрос</button>`
                }
        `;

            if (completed) {
                completedContainer.appendChild(card);
            } else {
                availableContainer.appendChild(card);
            }
        });

        if (availableContainer.children.length === 0) {
            availableContainer.innerHTML = '<p class="empty-state">Вам пока не назначено ни одного опроса</p>';
        }

        if (completedContainer.children.length === 0) {
            completedContainer.innerHTML = '<p class="empty-state">Вы ещё не прошли ни один опрос</p>';
        }
    } catch (err) {
        availableContainer.innerHTML = `<p class="empty-state">${err.message || 'Не удалось загрузить опросы'}</p>`;
    }
}

function startSurvey(code) {
    window.location.href = `survey.html?code=${code}`;
}

function logout() {
    PsyAPI.logout();
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

async function renderSelfHelp() {
    if (!window.PsyAPI) return;

    const checklistsContainer = document.getElementById('checklists-list');
    const exercisesContainer = document.getElementById('exercises-list');

    if (checklistsContainer) {
        try {
            const items = await PsyAPI.getChecklists();
            checklistsContainer.innerHTML = '';
            items.forEach(item => {
                const label = document.createElement('label');
                label.className = 'checklist-item' + (item.isCompleted ? ' done' : '');
                label.innerHTML = `
                <input type="checkbox" ${item.isCompleted ? 'checked' : ''}>
                <div>
                    <div class="checklist-title">${item.title}</div>
                    <div class="checklist-category">${item.category}</div>
                </div>
            `;
                label.querySelector('input').addEventListener('change', async (e) => {
                    try {
                        await PsyAPI.toggleChecklistItem(item.id, e.target.checked);
                        label.classList.toggle('done', e.target.checked);
                    } catch (err) {
                        e.target.checked = !e.target.checked;
                        if (typeof showToast === 'function') {
                            showToast(err.message || 'Не удалось сохранить отметку', 'warning');
                        }
                    }
                });
                checklistsContainer.appendChild(label);
            });
        } catch (err) {
            checklistsContainer.innerHTML = `<p class="empty-state">${err.message || 'Не удалось загрузить чек-листы'}</p>`;
        }
    }

    if (exercisesContainer) {
        try {
            const exercises = await PsyAPI.getExercises();
            exercisesContainer.innerHTML = '';
            exercises.forEach(ex => {
                const mins = Math.max(1, Math.round((ex.duration || 180) / 60));
                const card = document.createElement('div');
                card.className = 'exercise-card';
                card.innerHTML = `
                <div class="exercise-header">
                    <strong>${ex.title}</strong>
                    <span class="template-type">${ex.exercise_type} • ${mins} мин</span>
                </div>
                <p class="exercise-text">${ex.content}</p>
            `;
                exercisesContainer.appendChild(card);
            });
        } catch (err) {
            exercisesContainer.innerHTML = `<p class="empty-state">${err.message || 'Не удалось загрузить упражнения'}</p>`;
        }
    }
}

if (currentUser) {
    renderSurveys();
    renderSelfHelp();
}
