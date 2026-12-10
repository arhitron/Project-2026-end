// js/admin.js — Конструктор опросов (без ES6 модулей)

// Проверка авторизации
const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

// Библиотека шаблонов вопросов (в будущем будет приходить с бэкенда)
const questionTemplates = [
    {
        id: 1,
        type: 'radio',
        text: 'Как вы оцениваете свое текущее эмоциональное состояние?',
        options: ['Очень плохо', 'Плохо', 'Нормально', 'Хорошо', 'Отлично']
    },
    {
        id: 2,
        type: 'scale',
        text: 'Оцените уровень тревоги от 1 до 10',
        min: 1,
        max: 10
    },
    {
        id: 3,
        type: 'textarea',
        text: 'Опишите ситуацию, которая привела вас к обращению за помощью'
    },
    {
        id: 4,
        type: 'radio',
        text: 'Как давно вы испытываете эти трудности?',
        options: ['Менее недели', '1-4 недели', '1-6 месяцев', 'Более 6 месяцев']
    },
    {
        id: 5,
        type: 'text',
        text: 'Контактные данные для обратной связи (телефон или email)'
    },
    {
        id: 6,
        type: 'checkbox',
        text: 'Какие симптомы вы испытываете? (можно выбрать несколько)',
        options: ['Тревога', 'Депрессия', 'Бессонница', 'Раздражительность', 'Апатия']
    }
];

// Массив вопросов текущего опроса
let currentSurveyQuestions = [];

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    renderTemplates();
    setupEventListeners();
});

// Отрисовка библиотеки шаблонов
function renderTemplates() {
    const container = document.getElementById('templates-list');
    container.innerHTML = '';

    questionTemplates.forEach(template => {
        const card = document.createElement('div');
        card.className = 'template-card';
        
        const icon = getIconForType(template.type);
        
        card.innerHTML = `
            <div class="template-header">
                <span class="template-icon">${icon}</span>
                <span class="template-type">${getTypeName(template.type)}</span>
            </div>
            <p class="template-text">${template.text}</p>
            <button class="btn-add" data-id="${template.id}">Добавить</button>
        `;
        
        container.appendChild(card);
    });

    // Обработчики кнопок "Добавить"
    document.querySelectorAll('.btn-add').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const templateId = parseInt(e.target.dataset.id);
            addQuestionFromTemplate(templateId);
        });
    });
}

// Добавление вопроса из шаблона
function addQuestionFromTemplate(templateId) {
    const template = questionTemplates.find(t => t.id === templateId);
    if (!template) return;

    const question = {
        id: Date.now(),
        templateId: template.id,
        type: template.type,
        text: template.text,
        options: template.options ? [...template.options] : null,
        min: template.min || null,
        max: template.max || null,
        required: false,
        order: currentSurveyQuestions.length
    };

    currentSurveyQuestions.push(question);
    renderSelectedQuestions();
}

// Добавление кастомного вопроса
function addCustomQuestion() {
    const type = prompt('Тип вопроса (radio, checkbox, text, textarea, scale):', 'text');
    if (!type) return;

    const text = prompt('Текст вопроса:');
    if (!text) return;

    let options = null;
    if (type === 'radio' || type === 'checkbox') {
        const optionsStr = prompt('Варианты ответа (через запятую):');
        options = optionsStr ? optionsStr.split(',').map(o => o.trim()) : [];
    }

    const question = {
        id: Date.now(),
        templateId: null,
        type: type,
        text: text,
        options: options,
        min: type === 'scale' ? 1 : null,
        max: type === 'scale' ? 10 : null,
        required: false,
        order: currentSurveyQuestions.length
    };

    currentSurveyQuestions.push(question);
    renderSelectedQuestions();
}

// Отрисовка выбранных вопросов
function renderSelectedQuestions() {
    const container = document.getElementById('questions-container');
    container.innerHTML = '';

    if (currentSurveyQuestions.length === 0) {
        container.innerHTML = '<p style="color: #888;">Добавьте вопросы из библиотеки слева</p>';
        return;
    }

    currentSurveyQuestions.forEach((q, index) => {
        const block = document.createElement('div');
        block.className = 'question-block';
        
        const icon = getIconForType(q.type);
        
        block.innerHTML = `
            <div class="question-header">
                <span class="question-icon">${icon}</span>
                <strong>Вопрос ${index + 1}</strong>
                <label class="required-label">
                    <input type="checkbox" ${q.required ? 'checked' : ''} data-index="${index}" class="required-toggle">
                    Обязательный
                </label>
                <button class="btn-remove" data-index="${index}">✕ Удалить</button>
            </div>
            <div class="question-text">${q.text}</div>
            ${q.options ? `<div class="question-options">Варианты: ${q.options.join(', ')}</div>` : ''}
            ${q.type === 'scale' ? `<div class="question-options">Шкала: ${q.min} - ${q.max}</div>` : ''}
        `;
        
        container.appendChild(block);
    });

    // Обработчики удаления
    document.querySelectorAll('.btn-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            removeQuestion(index);
        });
    });

    // Обработчики переключения обязательности
    document.querySelectorAll('.required-toggle').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const index = parseInt(e.target.dataset.index);
            currentSurveyQuestions[index].required = e.target.checked;
        });
    });
}

// Удаление вопроса
function removeQuestion(index) {
    currentSurveyQuestions.splice(index, 1);
    // Пересчитываем порядок
    currentSurveyQuestions.forEach((q, i) => q.order = i);
    renderSelectedQuestions();
}

// Создание опроса
function createSurvey() {
    const title = document.getElementById('survey-title').value.trim();
    const description = document.getElementById('survey-desc').value.trim();

    if (!title) {
        alert('Введите название опроса');
        return;
    }

    if (currentSurveyQuestions.length === 0) {
        alert('Добавьте хотя бы один вопрос');
        return;
    }

    // Генерируем уникальный код ссылки
    const linkCode = generateRandomCode(8);
    const accessKey = generateRandomCode(16);

    // Создаём объект опроса
    const survey = {
        id: Date.now(),
        psychologistId: currentUser.id,
        title: title,
        description: description,
        linkCode: linkCode,
        accessKey: accessKey,
        questions: currentSurveyQuestions,
        createdAt: new Date().toISOString(),
        isActive: true
    };

    // Сохраняем в localStorage (пока нет бэкенда)
    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
    surveys.push(survey);
    localStorage.setItem('surveys', JSON.stringify(surveys));

    // Показываем результат
    showSuccess(linkCode, accessKey);
}

// Показ успешного создания
function showSuccess(linkCode, accessKey) {
    const message = `
✅ Опрос успешно создан!

📋 Ссылка для клиентов:
http://localhost:3000/survey.html?code=${linkCode}

🔑 Ключ для просмотра результатов:
${accessKey}

⚠️ Сохраните ключ доступа! Он понадобится для просмотра ответов.
    `;
    
    alert(message);
    
    // Очищаем форму
    document.getElementById('survey-title').value = '';
    document.getElementById('survey-desc').value = '';
    currentSurveyQuestions = [];
    renderSelectedQuestions();
}

// Генерация случайного кода
function generateRandomCode(length) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// Вспомогательные функции
function getIconForType(type) {
    const icons = {
        'radio': '🔘',
        'checkbox': '☑️',
        'text': '📝',
        'textarea': '📄',
        'scale': '📊'
    };
    return icons[type] || '❓';
}

function getTypeName(type) {
    const names = {
        'radio': 'Один вариант',
        'checkbox': 'Несколько вариантов',
        'text': 'Короткий текст',
        'textarea': 'Длинный текст',
        'scale': 'Шкала'
    };
    return names[type] || type;
}

// Настройка обработчиков
function setupEventListeners() {
    document.getElementById('add-custom-question').addEventListener('click', addCustomQuestion);
    document.getElementById('create-survey').addEventListener('click', createSurvey);
}