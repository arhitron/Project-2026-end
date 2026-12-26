// js/survey.js — Прохождение опроса, черновик и перемешивание вопросов

const urlParams = new URLSearchParams(window.location.search);
const surveyCode = urlParams.get('code');

const surveyContent = document.getElementById('survey-content');
const successScreen = document.getElementById('success-screen');
const notFoundScreen = document.getElementById('not-found');
const surveyTitle = document.getElementById('survey-title');
const surveyDescription = document.getElementById('survey-description');
const questionsContainer = document.getElementById('questions-container');
const surveyForm = document.getElementById('survey-form');
const submitBtn = document.getElementById('submit-btn');
const globalError = document.getElementById('global-error');

const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
let activeSurvey = null;
let orderedQuestions = [];

function getDraftKey(surveyId) {
    return `draft_${surveyId}_${currentUser ? currentUser.id : 'guest'}`;
}

function loadDraft(surveyId) {
    try {
        const raw = localStorage.getItem(getDraftKey(surveyId));
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveDraft(surveyId, questionOrder, answers) {
    localStorage.setItem(getDraftKey(surveyId), JSON.stringify({
        questionOrder,
        answers,
        updatedAt: new Date().toISOString()
    }));
}

function shuffleArray(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function resolveQuestionOrder(survey, draft) {
    const questionsById = new Map(survey.questions.map(q => [String(q.id), q]));

    if (survey.shuffleQuestions) {
        if (draft && Array.isArray(draft.questionOrder) && draft.questionOrder.length === survey.questions.length) {
            const restored = draft.questionOrder.map(id => questionsById.get(String(id))).filter(Boolean);
            if (restored.length === survey.questions.length) {
                return restored;
            }
        }
        return shuffleArray(survey.questions);
    }

    return [...survey.questions];
}

function collectCurrentAnswers(questions) {
    const formData = new FormData(surveyForm);
    const answers = {};
    questions.forEach(q => {
        const name = String(q.id);
        if (q.type === 'checkbox') {
            answers[q.id] = formData.getAll(name);
        } else if (q.type === 'scale') {
            answers[q.id] = parseInt(formData.get(name), 10);
        } else {
            answers[q.id] = formData.get(name);
        }
    });
    return answers;
}

function renderSurvey(survey) {
    activeSurvey = survey;
    surveyTitle.textContent = survey.title;
    surveyDescription.textContent = survey.description || '';

    const draft = loadDraft(survey.id);
    orderedQuestions = resolveQuestionOrder(survey, draft);
    const questionOrderIds = orderedQuestions.map(q => q.id);
    const savedAnswers = (draft && draft.answers) ? draft.answers : {};

    if (!draft && survey.shuffleQuestions) {
        saveDraft(survey.id, questionOrderIds, {});
    }

    questionsContainer.innerHTML = '';

    orderedQuestions.forEach((q, index) => {
        const block = document.createElement('div');
        block.className = 'survey-question-card';

        const title = document.createElement('div');
        title.className = 'question-title';
        title.innerHTML = `${index + 1}. ${q.text} ${q.required ? '<span class="required-mark">*</span>' : ''}`;
        block.appendChild(title);

        const prevVal = savedAnswers[q.id];

        if (q.type === 'radio') {
            (q.options || []).forEach(opt => {
                const label = document.createElement('label');
                label.className = 'option-label';
                const checked = prevVal === opt ? 'checked' : '';
                label.innerHTML = `<input type="radio" name="${q.id}" value="${opt}" ${q.required ? 'required' : ''} ${checked}> ${opt}`;
                block.appendChild(label);
            });
        } else if (q.type === 'likert') {
            const likertContainer = document.createElement('div');
            likertContainer.className = 'likert-scale';

            (q.options || []).forEach((opt, optIdx) => {
                const label = document.createElement('label');
                label.className = 'likert-option';
                const inputId = `${q.id}_${optIdx}`;
                const checked = prevVal === opt ? 'checked' : '';

                label.innerHTML = `
                    <input type="radio" name="${q.id}" value="${opt}" id="${inputId}" ${q.required ? 'required' : ''} ${checked}>
                    <span class="likert-text">${opt}</span>
                `;
                likertContainer.appendChild(label);
            });

            block.appendChild(likertContainer);
        } else if (q.type === 'checkbox') {
            const selectedArr = Array.isArray(prevVal) ? prevVal : [];
            (q.options || []).forEach(opt => {
                const label = document.createElement('label');
                label.className = 'option-label';
                const checked = selectedArr.includes(opt) ? 'checked' : '';
                label.innerHTML = `<input type="checkbox" name="${q.id}" value="${opt}" ${checked}> ${opt}`;
                block.appendChild(label);
            });
        } else if (q.type === 'text') {
            const input = document.createElement('input');
            input.type = 'text';
            input.name = q.id;
            input.className = 'text-input';
            input.placeholder = 'Ваш ответ...';
            if (prevVal) input.value = prevVal;
            if (q.required) input.required = true;
            block.appendChild(input);
        } else if (q.type === 'textarea') {
            const textarea = document.createElement('textarea');
            textarea.name = q.id;
            textarea.className = 'textarea-input';
            textarea.placeholder = 'Ваш ответ...';
            if (prevVal) textarea.value = prevVal;
            if (q.required) textarea.required = true;
            block.appendChild(textarea);
        } else if (q.type === 'scale') {
            const scaleContainer = document.createElement('div');
            scaleContainer.className = 'scale-row';

            const minLabel = document.createElement('span');
            minLabel.textContent = q.min || 1;

            const input = document.createElement('input');
            input.type = 'range';
            input.name = q.id;
            input.min = q.min || 1;
            input.max = q.max || 10;
            input.value = prevVal !== undefined && prevVal !== null ? prevVal : 5;
            if (q.required) input.required = true;

            const maxLabel = document.createElement('span');
            maxLabel.textContent = q.max || 10;

            const valueDisplay = document.createElement('span');
            valueDisplay.textContent = input.value;
            valueDisplay.className = 'scale-value';

            input.addEventListener('input', () => {
                valueDisplay.textContent = input.value;
            });

            scaleContainer.appendChild(minLabel);
            scaleContainer.appendChild(input);
            scaleContainer.appendChild(maxLabel);
            scaleContainer.appendChild(valueDisplay);
            block.appendChild(scaleContainer);
        }

        questionsContainer.appendChild(block);
    });

    const handleProgressSave = () => {
        updateSurveyProgress(survey);
        saveDraft(survey.id, questionOrderIds, collectCurrentAnswers(orderedQuestions));
    };

    updateSurveyProgress(survey);
    surveyForm.addEventListener('input', handleProgressSave);
    surveyForm.addEventListener('change', handleProgressSave);
}

function updateSurveyProgress(survey) {
    const progressEl = document.getElementById('survey-progress');
    if (!progressEl) return;

    const formData = new FormData(surveyForm);
    let answered = 0;

    survey.questions.forEach(q => {
        if (q.type === 'checkbox') {
            if (formData.getAll(String(q.id)).length > 0) answered += 1;
        } else {
            const val = formData.get(String(q.id));
            if (val !== null && String(val).trim() !== '') answered += 1;
        }
    });

    progressEl.textContent = `Вопросов: ${survey.questions.length} • Отвечено: ${answered}`;
}

async function initSurveyPage() {
    if (!surveyCode) {
        notFoundScreen.style.display = 'block';
        surveyContent.style.display = 'none';
        return;
    }

    let survey = null;
    try {
        survey = await PsyAPI.getSurveyByCode(surveyCode);
    } catch {
        survey = null;
    }

    if (!survey) {
        notFoundScreen.style.display = 'block';
        surveyContent.style.display = 'none';
        return;
    }

    renderSurvey(survey);
}

surveyForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!activeSurvey) return;

    globalError.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправка';
    submitBtn.classList.add('loading');

    const answers = collectCurrentAnswers(orderedQuestions);

    const response = {
        id: Date.now(),
        surveyId: activeSurvey.id,
        surveyCode: surveyCode,
        clientId: currentUser ? currentUser.id : null,
        clientName: currentUser ? currentUser.name : 'Аноним',
        answers: answers,
        submittedAt: new Date().toISOString()
    };

    try {
        await PsyAPI.submitResponse(response);
    } catch (err) {
        globalError.textContent = err.message || 'Не удалось отправить ответы. Попробуйте ещё раз.';
        globalError.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить ответы';
        submitBtn.classList.remove('loading');
        return;
    }

    localStorage.removeItem(getDraftKey(activeSurvey.id));

    setTimeout(() => {
        submitBtn.classList.remove('loading');
        surveyContent.style.display = 'none';
        successScreen.style.display = 'block';
    }, 600);
});

initSurveyPage();
