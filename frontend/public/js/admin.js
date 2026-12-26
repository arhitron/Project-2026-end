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
let editingQuestionIndex = null;

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    populatePresets();
    checkEditMode();
    renderTemplates();
    setupEventListeners();
});

function populatePresets() {
    const select = document.getElementById('preset-survey-select');
    if (!select || !window.PsyAPI) return;

    PsyAPI.PRESET_SURVEYS.forEach(preset => {
        const option = document.createElement('option');
        option.value = preset.key;
        option.textContent = `${preset.title} (${preset.questions.length} вопр.)`;
        select.appendChild(option);
    });
}

function loadSelectedPreset() {
    const select = document.getElementById('preset-survey-select');
    if (!select || !select.value || !window.PsyAPI) {
        showToast('Выберите шаблон из списка', 'warning');
        return;
    }

    const preset = PsyAPI.PRESET_SURVEYS.find(p => p.key === select.value);
    if (!preset) return;

    document.getElementById('survey-title').value = preset.title;
    document.getElementById('survey-desc').value = preset.description;
    currentSurveyQuestions = preset.questions.map((q, idx) => ({
        id: Date.now() + idx + Math.random(),
        templateId: null,
        type: q.type,
        text: q.text,
        options: q.options ? [...q.options] : null,
        min: q.min || null,
        max: q.max || null,
        required: Boolean(q.required),
        order: idx
    }));

    renderSelectedQuestions();
    showToast('Готовый набор вопросов загружен', 'success');
}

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
            document.getElementById('shuffle-questions').checked = Boolean(survey.shuffleQuestions);
            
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
// ДОБАВЛЕНИЕ КАСТОМНОГО ВОПРОСА (МОДАЛКА)
// ============================================
const DEFAULT_LIKERT_OPTIONS = [
    'Категорически соглашаюсь',
    'Склоняюсь согласиться',
    'Не могу ответить',
    'Склоняюсь не согласиться',
    'Категорически не соглашаюсь'
];

function openCustomQuestionModal(editIndex = null) {
    const modal = document.getElementById('custom-question-modal');
    const titleEl = modal.querySelector('h2');
    const submitBtn = modal.querySelector('button[type="submit"]');
    const typeSelect = document.getElementById('cq-type');
    const textInput = document.getElementById('cq-text');
    const optionsInput = document.getElementById('cq-options');
    const requiredInput = document.getElementById('cq-required');

    editingQuestionIndex = editIndex;

    if (editIndex !== null && currentSurveyQuestions[editIndex]) {
        const q = currentSurveyQuestions[editIndex];
        titleEl.textContent = 'Редактирование вопроса';
        submitBtn.textContent = 'Сохранить';
        typeSelect.value = q.type;
        textInput.value = q.text;
        optionsInput.value = q.options ? q.options.join('\n') : '';
        requiredInput.checked = Boolean(q.required);
        toggleOptionsField(q.type);
    } else {
        titleEl.textContent = 'Новый вопрос';
        submitBtn.textContent = 'Добавить вопрос';
        typeSelect.value = 'radio';
        textInput.value = '';
        optionsInput.value = '';
        requiredInput.checked = false;
        toggleOptionsField('radio');
    }

    modal.style.display = 'flex';
    textInput.focus();
}

function closeCustomQuestionModal() {
    document.getElementById('custom-question-modal').style.display = 'none';
    editingQuestionIndex = null;
}

function toggleOptionsField(type) {
    const group = document.getElementById('cq-options-group');
    const optionsInput = document.getElementById('cq-options');
    const needsOptions = type === 'radio' || type === 'checkbox' || type === 'likert';
    group.style.display = needsOptions ? 'block' : 'none';

    if (type === 'likert' && !optionsInput.value.trim()) {
        optionsInput.value = DEFAULT_LIKERT_OPTIONS.join('\n');
    }
}

function handleCustomQuestionSubmit(e) {
    e.preventDefault();
    const type = document.getElementById('cq-type').value;
    const text = document.getElementById('cq-text').value.trim();
    const rawOptions = document.getElementById('cq-options').value.trim();
    const required = document.getElementById('cq-required').checked;

    if (!text) {
        showToast('Введите текст вопроса', 'warning');
        return;
    }

    let options = null;
    if (type === 'radio' || type === 'checkbox' || type === 'likert') {
        const separator = rawOptions.includes('\n') ? /\r?\n/ : ',';
        options = rawOptions
            .split(separator)
            .map(o => o.trim())
            .filter(Boolean);

        if (options.length < 2) {
            showToast('Добавьте хотя бы 2 варианта ответа', 'warning');
            return;
        }
    }

    if (editingQuestionIndex !== null && currentSurveyQuestions[editingQuestionIndex]) {
        const prev = currentSurveyQuestions[editingQuestionIndex];
        currentSurveyQuestions[editingQuestionIndex] = {
            ...prev,
            type,
            text,
            options,
            min: type === 'scale' ? 1 : null,
            max: type === 'scale' ? 10 : null,
            required
        };
        showToast('Вопрос обновлён', 'success');
    } else {
        const question = {
            id: Date.now() + Math.random(),
            templateId: null,
            type,
            text,
            options,
            min: type === 'scale' ? 1 : null,
            max: type === 'scale' ? 10 : null,
            required,
            order: currentSurveyQuestions.length
        };
        currentSurveyQuestions.push(question);
        showToast('Вопрос добавлен в опрос', 'success');
    }

    renderSelectedQuestions();
    closeCustomQuestionModal();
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
                <div class="question-controls">
                    <button type="button" class="btn-order" data-index="${index}" data-dir="-1" ${index === 0 ? 'disabled' : ''} title="Вверх">↑</button>
                    <button type="button" class="btn-order" data-index="${index}" data-dir="1" ${index === currentSurveyQuestions.length - 1 ? 'disabled' : ''} title="Вниз">↓</button>
                    <button type="button" class="btn-edit-q" data-index="${index}" title="Редактировать">✏️</button>
                    <button type="button" class="btn-remove" data-index="${index}">✕</button>
                </div>
            </div>
            <div class="question-text">${q.text}</div>
            ${q.options ? `<div class="question-options">Варианты: ${q.options.join(', ')}</div>` : ''}
            ${q.type === 'scale' ? `<div class="question-options">Шкала: ${q.min} - ${q.max}</div>` : ''}
        `;
        
        container.appendChild(block);
    });

    document.querySelectorAll('.btn-order').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            const dir = parseInt(e.target.dataset.dir);
            moveQuestion(index, dir);
        });
    });

    document.querySelectorAll('.btn-edit-q').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            openCustomQuestionModal(index);
        });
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
function moveQuestion(index, dir) {
    const target = index + dir;
    if (target < 0 || target >= currentSurveyQuestions.length) return;
    const temp = currentSurveyQuestions[index];
    currentSurveyQuestions[index] = currentSurveyQuestions[target];
    currentSurveyQuestions[target] = temp;
    currentSurveyQuestions.forEach((q, i) => q.order = i);
    renderSelectedQuestions();
}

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
        showToast('Введите название опроса', 'warning');
        return;
    }

    if (currentSurveyQuestions.length === 0) {
        showToast('Добавьте хотя бы один вопрос', 'warning');
        return;
    }

    const surveys = JSON.parse(localStorage.getItem('surveys') || '[]');

    const shuffleQuestions = document.getElementById('shuffle-questions').checked;

    if (isEditing) {
        // РЕЖИМ РЕДАКТИРОВАНИЯ
        const index = surveys.findIndex(s => s.id === editingId);
        if (index !== -1) {
            surveys[index].title = title;
            surveys[index].description = description;
            surveys[index].questions = currentSurveyQuestions;
            surveys[index].shuffleQuestions = shuffleQuestions;
            surveys[index].updatedAt = new Date().toISOString();
        }
        localStorage.setItem('surveys', JSON.stringify(surveys));
        showToast('Опрос успешно обновлён!', 'success');
        setTimeout(() => {
            window.location.href = 'psy-dashboard.html';
        }, 700);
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
            shuffleQuestions: shuffleQuestions,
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
function showSuccess(linkCode) {
    const url = `${window.location.origin}${window.location.pathname.replace('create-survey.html', 'survey.html')}?code=${linkCode}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(() => {});
    }
    showToast(`Опрос создан! Ссылка скопирована:\n${url}`, 'success', 5000);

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
    document.getElementById('load-preset-btn').addEventListener('click', loadSelectedPreset);
    document.getElementById('add-custom-question').addEventListener('click', () => openCustomQuestionModal(null));
    document.getElementById('cq-cancel').addEventListener('click', closeCustomQuestionModal);
    document.getElementById('cq-type').addEventListener('change', (e) => toggleOptionsField(e.target.value));
    document.getElementById('custom-question-form').addEventListener('submit', handleCustomQuestionSubmit);
    document.getElementById('create-survey').addEventListener('click', createSurvey);
}