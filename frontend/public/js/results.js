// js/results.js

// Проверка авторизации
const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

// Получаем ID опроса из URL
const urlParams = new URLSearchParams(window.location.search);
const surveyId = parseInt(urlParams.get('id'));

if (!surveyId) {
    alert('Опрос не указан');
    window.location.href = 'psy-dashboard.html';
}

let survey = null;
let surveyResponses = [];

async function loadResults() {
    try {
        survey = await PsyAPI.getSurveyById(surveyId);
        surveyResponses = await PsyAPI.getResponsesBySurvey(surveyId);
        renderResults();
    } catch (err) {
        alert(err.message || 'Не удалось загрузить результаты');
        window.location.href = 'psy-dashboard.html';
    }
}

function renderResults() {
    // Отображаем заголовок
    document.getElementById('survey-title').textContent = survey.title;
    document.getElementById('survey-description').textContent = survey.description || '';
    document.getElementById('total-questions').textContent = survey.questions.length;

    document.getElementById('total-responses').textContent = surveyResponses.length;

    // Отображаем результаты
    const container = document.getElementById('results-container');

    if (surveyResponses.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>Пока нет ответов</h3><p>Когда клиенты пройдут опрос, результаты появятся здесь.</p></div>';
        return;
    }

    container.innerHTML = '';
    surveyResponses.forEach((response, index) => {
        const card = document.createElement('div');
        card.className = 'response-card';

        const submitDate = new Date(response.submittedAt).toLocaleString('ru-RU');

        let answersHTML = '';
        survey.questions.forEach(q => {
            const answer = response.answers[q.id];
            let answerText = '';
            let isEmpty = false;

            if (Array.isArray(answer)) {
                answerText = answer.join(', ');
            } else if (answer === null || answer === undefined || answer === '') {
                answerText = 'Не отвечено';
                isEmpty = true;
            } else {
                answerText = answer;
            }

            answersHTML += `
            <div class="answer-block">
                <div class="answer-question">${q.text}</div>
                <div class="answer-value ${isEmpty ? 'empty' : ''}">${answerText}</div>
            </div>
        `;
        });

        card.innerHTML = `
        <div class="response-header">
            <span class="response-number">Ответ #${index + 1}${response.clientName ? ` — ${response.clientName}` : ''}</span>
            <span class="response-date">${submitDate}</span>
        </div>
        ${answersHTML}
    `;

        container.appendChild(card);
    });
}

// Экспорт в CSV
function exportToCSV() {
    if (!survey) return;

    let csv = 'Вопрос;Ответ\n';

    surveyResponses.forEach((response, index) => {
        csv += `\n--- Ответ #${index + 1} (${new Date(response.submittedAt).toLocaleString('ru-RU')}) ---\n`;

        survey.questions.forEach(q => {
            const answer = response.answers[q.id];
            let answerText = '';

            if (Array.isArray(answer)) {
                answerText = answer.join(', ');
            } else if (answer === null || answer === undefined || answer === '') {
                answerText = 'Не отвечено';
            } else {
                answerText = String(answer);
            }

            // Экранируем кавычки и точки с запятой
            const questionEscaped = `"${q.text.replace(/"/g, '""')}"`;
            const answerEscaped = `"${answerText.replace(/"/g, '""')}"`;

            csv += `${questionEscaped};${answerEscaped}\n`;
        });
    });

    // Создаём файл для скачивания
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `results_${survey.title}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
}

if (surveyId) {
    loadResults();
}
