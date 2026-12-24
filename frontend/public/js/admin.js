// js/admin.js — Конструктор опросов

// ============================================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ============================================
const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

// ============================================
// БИБЛИОТЕКА ШАБЛОНОВ ВОПРОСОВ
// ============================================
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
    },
    {
        id: 7,
        type: 'likert',
        text: 'Я часто чувствую себя подавленным без видимой причины',
        options: [
            'Категорически соглашаюсь',
            'Склоняюсь согласиться',
            'Не могу ответить',
            'Склоняюсь не согласиться',
            'Категорически не соглашаюсь'
        ]
    }
];

// ============================================
// СОСТОЯНИЕ КОНСТРУКТОРА (объявляется ОДИН РАЗ!)
// ============================================
let currentSurveyQuestions = [];
let isEditing = false;
let editingId = null;

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    checkEditMode();
    renderTemplates();
    setupEventListeners();
});

// ============================================
// РЕЖИМ РЕДАКТИРОВАНИЯ
// ============================================
function checkEditMode() {
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (id) {
        isEditing = true;
        editingId = parseInt(id);
        
        const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');
        const survey = surveys.find(s => s.id === editingId);

        if (survey) {
            document.querySelector('h1').textContent = 'Редактирование опроса';
            document.getElementById('create-survey').textContent = 'Сохранить изменения';
            
            document.getElementById('survey-title').value = survey.title;
            document.getElementById('survey-desc').value = survey.description || '';
            
            // Глубокое копирование вопросов
            currentSurveyQuestions = survey.questions.map(q => ({...q}));
            renderSelectedQuestions();
        } else {
            alert('Опрос не найден');
            window.location.href = 'psy-dashboard.html';
        }
    }
}

// ============================================
// РЕНДЕРИНГ ШАБЛОНОВ
// ============================================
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

    document.querySelectorAll('.btn-add').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const templateId = parseInt(e.target.dataset.id);
            addQuestionFromTemplate(templateId);
        });
    });
}

// ============================================
// ДОБАВЛЕНИЕ ВОПРОСА ИЗ ШАБЛОНА
// ============================================
function addQuestionFromTemplate(templateId) {
    const template = questionTemplates.find(t => t.id === templateId);
    if (!template) return;

    const question = {
        id: Date.now() + Math.random(),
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

// ============================================
// ДОБАВЛЕНИЕ КАСТОМНОГО ВОПРОСА
// ============================================
function addCustomQuestion() {
    const type = prompt('Тип вопроса (radio, checkbox, text, textarea, scale, likert):', 'text');
    if (!type) return;

    const text = prompt('Текст вопроса:');
    if (!text) return;

    let options = null;
    if (type === 'radio' || type === 'checkbox' || type === 'likert') {
        const optionsStr = prompt('Варианты ответа (через запятую):');
        options = optionsStr ? optionsStr.split(',').map(o => o.trim()) : [];
    }

    const question = {
        id: Date.now() + Math.random(),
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

// ============================================
// РЕНДЕРИНГ ВЫБРАННЫХ ВОПРОСОВ
// ============================================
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

    document.querySelectorAll('.btn-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            removeQuestion(index);
        });
    });

    document.querySelectorAll('.required-toggle').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const index = parseInt(e.target.dataset.index);
            currentSurveyQuestions[index].required = e.target.checked;
        });
    });
}

// ============================================
// УДАЛЕНИЕ ВОПРОСА
// ============================================
function removeQuestion(index) {
    currentSurveyQuestions.splice(index, 1);
    currentSurveyQuestions.forEach((q, i) => q.order = i);
    renderSelectedQuestions();
}

// ============================================
// СОЗДАНИЕ / СОХРАНЕНИЕ ОПРОСА
// ============================================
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

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');

    if (isEditing) {
        // РЕЖИМ РЕДАКТИРОВАНИЯ
        const index = surveys.findIndex(s => s.id === editingId);
        if (index !== -1) {
            surveys[index].title = title;
            surveys[index].description = description;
            surveys[index].questions = currentSurveyQuestions;
            surveys[index].updatedAt = new Date().toISOString();
        }
        localStorage.setItem('surveys', JSON.stringify(surveys));
        alert('Опрос успешно обновлен!');
        window.location.href = 'psy-dashboard.html';
    } else {
        // РЕЖИМ СОЗДАНИЯ
        const linkCode = generateRandomCode(8);
        const accessKey = generateRandomCode(16);

        const survey = {
            id: Date.now(),
            psychologistId: currentUser.id,
            title: title,
            description: description,
            linkCode: linkCode,
            accessKey: accessKey,
            questions: currentSurveyQuestions,
            createdAt: new Date().toISOString(),
            isActive: true,
            isArchived: false
        };

        surveys.push(survey);
        localStorage.setItem('surveys', JSON.stringify(surveys));
        showSuccess(linkCode, accessKey);
    }
}

// ============================================
// ПОКАЗ УСПЕХА
// ============================================
function showSuccess(linkCode, accessKey) {
    const message = `
✅ Опрос успешно создан!

📋 Ссылка для клиентов:
http://localhost:3000/survey.html?code=${linkCode}

🔑 Ключ для просмотра результатов:
${accessKey}

⚠️ Сохраните ключ доступа!
    `;
    
    alert(message);
    
    document.getElementById('survey-title').value = '';
    document.getElementById('survey-desc').value = '';
    currentSurveyQuestions = [];
    renderSelectedQuestions();
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================
function generateRandomCode(length) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function getIconForType(type) {
    const icons = {
        'radio': '🔘',
        'checkbox': '☑️',
        'text': '📝',
        'textarea': '📄',
        'scale': '📊',
        'likert': '⚖️'
    };
    return icons[type] || '❓';
}

function getTypeName(type) {
    const names = {
        'radio': 'Один вариант',
        'checkbox': 'Несколько вариантов',
        'text': 'Короткий текст',
        'textarea': 'Длинный текст',
        'scale': 'Шкала 1-10',
        'likert': 'Шкала Лайкерта'
    };
    return names[type] || type;
}

// ============================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ============================================
function setupEventListeners() {
    document.getElementById('add-custom-question').addEventListener('click', addCustomQuestion);
    document.getElementById('create-survey').addEventListener('click', createSurvey);
}