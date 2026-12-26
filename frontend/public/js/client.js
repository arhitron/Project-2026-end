// js/client.js

const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
if (!currentUser || currentUser.role !== 'client') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

function renderSurveys() {
    const availableContainer = document.getElementById('available-surveys');
    const completedContainer = document.getElementById('completed-surveys');

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    const assignments = JSON.parse(localStorage.getItem('assignments') || '{}');

    availableContainer.innerHTML = '';
    completedContainer.innerHTML = '';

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
                ? `<span class="completed-badge">✓ Пройден ${new Date(completed.submittedAt).toLocaleDateString('ru-RU')}</span>`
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
}

function startSurvey(code) {
    window.location.href = `survey.html?code=${code}`;
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

async function renderSelfHelp() {
    if (!window.PsyAPI) return;

    const checklistsContainer = document.getElementById('checklists-list');
    const exercisesContainer = document.getElementById('exercises-list');

    if (checklistsContainer) {
        const items = await PsyAPI.getChecklists(currentUser.id);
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
            label.querySelector('input').addEventListener('change', (e) => {
                PsyAPI.toggleChecklistItem(currentUser.id, item.id);
                label.classList.toggle('done', e.target.checked);
            });
            checklistsContainer.appendChild(label);
        });
    }

    if (exercisesContainer) {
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
    }
}

renderSurveys();
renderSelfHelp();
