// js/survey.js — Прохождение опроса

// 1. Получаем код опроса из URL
const urlParams = new URLSearchParams(window.location.search);
const surveyCode = urlParams.get('code');

// Элементы DOM
const surveyContent = document.getElementById('survey-content');
const successScreen = document.getElementById('success-screen');
const notFoundScreen = document.getElementById('not-found');
const surveyTitle = document.getElementById('survey-title');
const surveyDescription = document.getElementById('survey-description');
const questionsContainer = document.getElementById('questions-container');
const surveyForm = document.getElementById('survey-form');
const submitBtn = document.getElementById('submit-btn');
const globalError = document.getElementById('global-error');

// 2. Проверяем, есть ли код в URL
if (!surveyCode) {
    notFoundScreen.style.display = 'block';
    surveyContent.style.display = 'none';
} else {
    // 3. Ищем опрос в localStorage
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.linkCode === surveyCode && s.isActive);

    if (!survey) {
        notFoundScreen.style.display = 'block';
        surveyContent.style.display = 'none';
    } else {
        // 4. Отображаем опрос
        renderSurvey(survey);
    }
}

// Функция отрисовки опроса
function renderSurvey(survey) {
    surveyTitle.textContent = survey.title;
    surveyDescription.textContent = survey.description || '';

    survey.questions.forEach((q, index) => {
        const block = document.createElement('div');
        block.className = 'question-block';

        // Заголовок вопроса
        const title = document.createElement('div');
        title.className = 'question-title';
        title.innerHTML = `${index + 1}. ${q.text} ${q.required ? '<span class="required-mark">*</span>' : ''}`;
        block.appendChild(title);

        // Генерация полей ввода
        if (q.type === 'radio') {
            q.options.forEach(opt => {
                const label = document.createElement('label');
                label.className = 'option-label';
                label.innerHTML = `<input type="radio" name="${q.id}" value="${opt}" ${q.required ? 'required' : ''}> ${opt}`;
                block.appendChild(label);
            });
        } else if (q.type === 'likert') {
    const likertContainer = document.createElement('div');
    likertContainer.className = 'likert-scale';
    
    q.options.forEach((opt, index) => {
        const label = document.createElement('label');
        label.className = 'likert-option';
        
        // Генерируем уникальный ID для связи input и label
        const inputId = `${q.id}_${index}`;
        
        label.innerHTML = `
            <input type="radio" name="${q.id}" value="${opt}" id="${inputId}" ${q.required ? 'required' : ''}>
            <span class="likert-text">${opt}</span>
        `;
        
        likertContainer.appendChild(label);
    });
    
    block.appendChild(likertContainer);
} 
        else if (q.type === 'checkbox') {
            q.options.forEach(opt => {
                const label = document.createElement('label');
                label.className = 'option-label';
                label.innerHTML = `<input type="checkbox" name="${q.id}" value="${opt}"> ${opt}`;
                block.appendChild(label);
            });
        } else if (q.type === 'text') {
            const input = document.createElement('input');
            input.type = 'text';
            input.name = q.id;
            input.className = 'text-input';
            input.placeholder = 'Ваш ответ...';
            if (q.required) input.required = true;
            block.appendChild(input);
        } else if (q.type === 'textarea') {
            const textarea = document.createElement('textarea');
            textarea.name = q.id;
            textarea.className = 'textarea-input';
            textarea.placeholder = 'Ваш ответ...';
            if (q.required) textarea.required = true;
            block.appendChild(textarea);
        } else if (q.type === 'scale') {
            const scaleContainer = document.createElement('div');
            scaleContainer.style.display = 'flex';
            scaleContainer.style.gap = '1rem';
            scaleContainer.style.alignItems = 'center';

            const minLabel = document.createElement('span');
            minLabel.textContent = q.min || 1;

            const input = document.createElement('input');
            input.type = 'range';
            input.name = q.id;
            input.min = q.min || 1;
            input.max = q.max || 10;
            input.value = 5;
            input.style.flex = '1';
            if (q.required) input.required = true;

            const maxLabel = document.createElement('span');
            maxLabel.textContent = q.max || 10;

            const valueDisplay = document.createElement('span');
            valueDisplay.textContent = input.value;
            valueDisplay.style.fontWeight = 'bold';
            valueDisplay.style.minWidth = '30px';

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
}

// 5. Обработка отправки формы
surveyForm.addEventListener('submit', function(event) {
    event.preventDefault();

    globalError.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправка';
    submitBtn.classList.add('loading');

    // Собираем ответы
    const formData = new FormData(surveyForm);
    const answers = {};

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    const survey = surveys.find(s => s.linkCode === surveyCode);

    survey.questions.forEach(q => {
        if (q.type === 'checkbox') {
            answers[q.id] = formData.getAll(q.id);
        } else if (q.type === 'scale') {
            answers[q.id] = parseInt(formData.get(q.id));
        } else {
            answers[q.id] = formData.get(q.id);
        }
    });

    // Сохраняем ответ в localStorage
    const response = {
        id: Date.now(),
        surveyId: survey.id,
        surveyCode: surveyCode,
        answers: answers,
        submittedAt: new Date().toISOString()
    };

    const responses = JSON.parse(localStorage.getItem('responses') || '[]');
    responses.push(response);
    localStorage.setItem('responses', JSON.stringify(responses));

    // Имитация отправки на сервер
    setTimeout(() => {
        submitBtn.classList.remove('loading');
        surveyContent.style.display = 'none';
        successScreen.style.display = 'block';
    }, 1500);
});