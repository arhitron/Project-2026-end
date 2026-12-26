// js/api.js — Единый слой данных (переключатель localStorage <-> Backend API)

(function () {
    const USE_BACKEND = false;
    const API_BASE = '/api';

    const DEFAULT_SPECIALISTS = [
        { id: 1, name: 'Иванов Иван Иванович', specialization: 'Работа с утратой', rating: 95 },
        { id: 2, name: 'Петрова Анна Сергеевна', specialization: 'Кризисная психология', rating: 88 },
        { id: 3, name: 'Сидоров Алексей Петрович', specialization: 'Работа с травмой', rating: 92 },
        { id: 4, name: 'Кузнецова Мария Ивановна', specialization: 'Детская психология', rating: 85 }
    ];

    const DEFAULT_EXERCISES = [
        {
            id: 1,
            title: 'Дыхание 4-7-8',
            exercise_type: 'Дыхание',
            content: 'Сделайте спокойный вдох носом на 4 счёта, задержите дыхание на 7 счётов и плавно выдохните ртом на 8 счётов. Повторите 4 цикла.',
            duration: 300
        },
        {
            id: 2,
            title: 'Заземление 5-4-3-2-1',
            exercise_type: 'Заземление',
            content: 'Оглядитесь вокруг и мысленно назовите: 5 предметов, которые вы видите; 4 звука, которые слышите; 3 тактильных ощущения; 2 запаха; 1 вкус.',
            duration: 180
        },
        {
            id: 3,
            title: 'Прогрессивная релаксация',
            exercise_type: 'Релаксация',
            content: 'Поочерёдно напрягайте на 5 секунд и затем полностью расслабляйте группы мышц: кисти, плечи, лицо, живот, ноги.',
            duration: 600
        },
        {
            id: 4,
            title: 'Медитация на дыхание',
            exercise_type: 'Медитация',
            content: 'Сядьте удобно, закройте глаза или опустите взгляд и мягко наблюдайте за естественным ритмом вдоха и выдоха в течение 5–10 минут.',
            duration: 600
        }
    ];

    const DEFAULT_CHECKLISTS = [
        { id: 1, title: 'Что сделать в первый день', category: 'Первые дни' },
        { id: 2, title: 'Что сделать в первую неделю', category: 'Первые дни' },
        { id: 3, title: 'Какие документы нужны', category: 'Документы' },
        { id: 4, title: 'Куда обращаться за поддержкой', category: 'Документы' },
        { id: 5, title: 'Как бережно поговорить с близкими и детьми', category: 'Поддержка' }
    ];

    const PRESET_SURVEYS = [
        {
            key: 'grief-init',
            title: 'Первичная оценка состояния после утраты',
            description: 'Бережная анкета для понимания вашего текущего состояния перед первой встречей',
            questions: [
                { type: 'radio', text: 'Как давно произошло событие, с которым вы обращаетесь за поддержкой?', options: ['Менее 2 недель назад', 'От 2 недель до 1 месяца', 'От 1 до 6 месяцев', 'От 6 месяцев до 1 года', 'Более 1 года назад'], required: true },
                { type: 'radio', text: 'Как бы вы описали ваше общее эмоциональное состояние в последние дни?', options: ['Очень тяжёлое, невыносимое', 'Тяжёлое, но справляюсь с базовыми делами', 'Нестабильное, волнами', 'Относительно спокойное', 'Затрудняюсь ответить'], required: true },
                { type: 'scale', text: 'Насколько сильно переживание утраты мешает вашим повседневным делам сейчас (от 1 до 10)?', min: 1, max: 10, required: true },
                { type: 'checkbox', text: 'Какие чувства чаще всего возникают у вас в течение дня?', options: ['Глубокая печаль', 'Шок или оцепенение', 'Злость или раздражение', 'Чувство вины', 'Одиночество', 'Тревога за будущее'], required: true },
                { type: 'radio', text: 'Удаётся ли вам выполнять привычные бытовые дела (еда, гигиена, работа)?', options: ['Да, почти как раньше', 'С трудом, через силу', 'Только самое необходимое', 'Почти не удаётся'], required: true },
                { type: 'radio', text: 'Обращались ли вы ранее за психологической или психиатрической помощью?', options: ['Да, сейчас прохожу терапию', 'Да, в прошлом', 'Нет, это первый опыт', 'Предпочитаю не указывать'], required: false },
                { type: 'checkbox', text: 'Есть ли рядом люди, с которыми вы можете открыто говорить о своих чувствах?', options: ['Близкие родственники', 'Друзья', 'Коллеги', 'Группа поддержки', 'Сейчас никого нет'], required: true },
                { type: 'radio', text: 'Принимаете ли вы сейчас какие-либо успокоительные или назначенные врачом препараты?', options: ['Да, по назначению врача', 'Да, без рецепта', 'Нет'], required: false },
                { type: 'textarea', text: 'Что сейчас кажется для вас самым трудным в проживании этого периода?', required: false },
                { type: 'text', text: 'Какой формат поддержки вы считаете наиболее комфортным для себя сейчас?', required: false }
            ]
        },
        {
            key: 'anxiety-sleep',
            title: 'Оценка уровня тревоги, сна и физического самочувствия',
            description: 'Помогает отследить телесные и эмоциональные проявления стресса',
            questions: [
                { type: 'radio', text: 'Как изменился ваш сон за последние две недели?', options: ['Сон не нарушен', 'Трудно заснуть', 'Частые ночные пробуждения', 'Раннее пробуждение с тревогой', 'Постоянная сонливость днём'], required: true },
                { type: 'scale', text: 'Оцените качество вашего ночного отдыха за последнюю неделю (1 — совсем плохо, 10 — отлично)', min: 1, max: 10, required: true },
                { type: 'checkbox', text: 'Какие телесные симптомы вы замечали у себя в последнее время?', options: ['Сдавливание в груди', 'Нехватка воздуха', 'Напряжение в мышцах', 'Головная боль', 'Учащённое сердцебиение', 'Ком в горле', 'Ничего из перечисленного'], required: true },
                { type: 'radio', text: 'Как изменился ваш аппетит на фоне переживаний?', options: ['Остался прежним', 'Заметно снизился', 'Почти пропал', 'Усилился'], required: true },
                { type: 'radio', text: 'Бывают ли у вас внезапные приступы сильной тревоги или паники?', options: ['Нет', 'Редко (раз в несколько недель)', 'Несколько раз в неделю', 'Почти каждый день'], required: true },
                { type: 'scale', text: 'Оцените ваш средний уровень тревоги за последние 7 дней (от 1 до 10)', min: 1, max: 10, required: true },
                { type: 'checkbox', text: 'Что обычно помогает вам немного снизить напряжение?', options: ['Прогулка', 'Дыхательные упражнения', 'Разговор с близким', 'Тёплый душ или чай', 'Сон / отдых', 'Пока ничего не помогает'], required: false },
                { type: 'radio', text: 'Как часто вы чувствуете сильную физическую усталость уже с утра?', options: ['Никогда', 'Иногда', 'Часто', 'Постоянно'], required: true },
                { type: 'textarea', text: 'Замечаете ли вы, в какое время суток тревога ощущается сильнее всего?', required: false },
                { type: 'text', text: 'Есть ли физические ограничения или хронические состояния, о которых важно знать специалисту?', required: false }
            ]
        },
        {
            key: 'grief-triggers',
            title: 'Проживание горя и эмоциональные триггеры',
            description: 'Вопросы о том, какие ситуации и воспоминания даются сейчас тяжелее всего',
            questions: [
                { type: 'checkbox', text: 'Какие ситуации чаще всего вызывают резкий прилив боли или слёз?', options: ['Места, связанные с близким человеком', 'Памятные даты и праздники', 'Личные вещи или фотографии', 'Разговоры с общими знакомыми', 'Тишина и одиночество вечером'], required: true },
                { type: 'radio', text: 'Как вы обычно реагируете на внезапные тяжёлые воспоминания?', options: ['Позволяю себе прожить эмоции', 'Стараюсь срочно отвлечься', 'Замираю и не могу действовать', 'Стараюсь подавить слёзы'], required: true },
                { type: 'radio', text: 'Появляются ли у вас мысли о том, что вы могли что-то изменить или предотвратить?', options: ['Нет', 'Иногда', 'Часто', 'Постоянно возвращаюсь к этим мыслям'], required: true },
                { type: 'scale', text: 'Насколько безопасно вы чувствуете себя, когда остаётесь наедине со своими мыслями (от 1 до 10)?', min: 1, max: 10, required: true },
                { type: 'radio', text: 'Возникает ли у вас ощущение нереальности происходящего (будто это происходит не с вами)?', options: ['Никогда', 'Редко', 'Довольно часто', 'Почти постоянно'], required: true },
                { type: 'checkbox', text: 'Чего вы сейчас стараетесь избегать из-за боли?', options: ['Общения с людьми', 'Выхода из дома', 'Определённых мест и маршрутов', 'Разговоров о случившемся', 'Просмотра фото и сообщений'], required: false },
                { type: 'radio', text: 'Удаётся ли вам иногда испытывать спокойствие или тёплые воспоминания без острой боли?', options: ['Да, иногда', 'Очень редко', 'Пока совсем нет'], required: true },
                { type: 'textarea', text: 'Если бы вы могли описать своё состояние одной метафорой или образом, что бы это было?', required: false },
                { type: 'textarea', text: 'Какие слова или действия окружающих сейчас поддерживают вас, а какие ранят?', required: false },
                { type: 'text', text: 'Есть ли тема, которую вы пока не готовы обсуждать на ближайшей встрече?', required: false }
            ]
        },
        {
            key: 'support-res',
            title: 'Ресурсы поддержки и повседневная опора',
            description: 'Помогает понять, на что и на кого вы можете опираться сейчас',
            questions: [
                { type: 'checkbox', text: 'Что из перечисленного приносит вам хотя бы небольшое облегчение сейчас?', options: ['Спокойная музыка', 'Время на природе', 'Забота о питомце', 'Чтение или кино', 'Лёгкая физическая активность', 'Творчество или дневник'], required: false },
                { type: 'radio', text: 'Насколько вы чувствуете понимание со стороны близкого окружения?', options: ['Меня полностью поддерживают', 'Поддерживают, но не всегда понимают', 'Чувствую дистанцию и непонимание', 'Стараюсь не показывать своё состояние'], required: true },
                { type: 'scale', text: 'Оцените ваш текущий уровень внутреннего ресурса и сил (от 1 до 10)', min: 1, max: 10, required: true },
                { type: 'radio', text: 'Есть ли у вас возможность выделять хотя бы 15–20 минут в день только для отдыха и восстановления?', options: ['Да, ежедневно', 'Иногда получается', 'Почти никогда', 'Нет, чувствую вину за отдых'], required: true },
                { type: 'checkbox', text: 'Какие бытовые задачи сейчас требуют наибольших усилий?', options: ['Приготовление еды', 'Уборка и порядок', 'Финансовые и бумажные дела', 'Общение по телефону', 'Рабочие задачи'], required: false },
                { type: 'radio', text: 'Как вы относитесь к идее вести короткий дневник настроения между сессиями?', options: ['Готов(а) попробовать', 'Уже веду', 'Пока сложно, но возможно', 'Не подходит'], required: true },
                { type: 'radio', text: 'Пользовались ли вы упражнениями на дыхание или заземление из раздела самопомощи?', options: ['Да, помогает', 'Пробовал(а), но эффекта мало', 'Ещё не пробовал(а)'], required: false },
                { type: 'textarea', text: 'Что раньше помогало вам справляться с трудными жизненными ситуациями?', required: false },
                { type: 'textarea', text: 'Какую самую маленькую заботу о себе вы могли бы позволить себе на этой неделе?', required: false },
                { type: 'text', text: 'Кто из близких мог бы помочь вам с бытовыми делами в ближайшие дни?', required: false }
            ]
        },
        {
            key: 'session-prep',
            title: 'Динамика состояния перед консультацией',
            description: 'Короткая регулярная проверка самочувствия и запроса на сессию',
            questions: [
                { type: 'scale', text: 'Как вы оцениваете своё эмоциональное состояние сегодня (1 — очень тяжело, 10 — спокойно и устойчиво)?', min: 1, max: 10, required: true },
                { type: 'radio', text: 'Как изменилось ваше состояние по сравнению с прошлой неделей?', options: ['Стало заметно легче', 'Немного легче', 'Без изменений', 'Стало тяжелее'], required: true },
                { type: 'checkbox', text: 'Что происходило на этой неделе и сильно повлияло на вас?', options: ['Важный разговор', 'Напряжённая ситуация на работе/учёбе', 'Тяжёлое воспоминание или дата', 'Проблемы со сном', 'Приятное поддерживающее событие'], required: false },
                { type: 'radio', text: 'Были ли на этой неделе моменты, когда вы чувствовали, что не справляетесь совсем?', options: ['Нет', 'Один раз', 'Несколько раз', 'Почти каждый день'], required: true },
                { type: 'radio', text: 'Насколько понятными и полезными были рекомендации с прошлой встречи?', options: ['Очень полезными', 'Частично полезными', 'Не успел(а) применить', 'Это моя первая встреча'], required: false },
                { type: 'scale', text: 'Насколько вы готовы к сегодняшней работе на консультации (от 1 до 10)?', min: 1, max: 10, required: true },
                { type: 'checkbox', text: 'Какой фокус работы на ближайшей сессии для вас важнее всего?', options: ['Выговориться и быть услышанным', 'Снизить тревогу и наладить сон', 'Разобрать конкретную ситуацию', 'Найти опору на ближайшую неделю'], required: true },
                { type: 'textarea', text: 'О чём важном вам хотелось бы рассказать в первую очередь на встрече?', required: false },
                { type: 'textarea', text: 'Есть ли вопросы к специалисту, которые накопились за неделю?', required: false },
                { type: 'text', text: 'Одним предложением: чего вы больше всего ждёте от следующей недели?', required: false }
            ]
        }
    ];

    function readLS(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeLS(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function getToken() {
        return localStorage.getItem('authToken') || '';
    }

    async function request(path, options = {}) {
        const res = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
                ...(options.headers || {})
            }
        });
        return res.json();
    }

    window.PsyAPI = {
        USE_BACKEND,
        PRESET_SURVEYS,

        getSpecialists() {
            const users = readLS('users', []);
            const registered = users
                .filter(u => u.role === 'psychologist')
                .map(u => ({
                    id: u.id,
                    name: u.name,
                    specialization: 'Психолог-консультант',
                    rating: 90
                }));

            const list = [...registered];
            DEFAULT_SPECIALISTS.forEach(spec => {
                if (!list.some(s => s.name === spec.name)) {
                    list.push(spec);
                }
            });
            return list;
        },

        async getSurveys() {
            if (USE_BACKEND) return request('/surveys');
            return readLS('surveys', []);
        },

        saveSurveys(surveys) {
            writeLS('surveys', surveys);
        },

        async getSurveyByCode(linkCode) {
            if (USE_BACKEND) return request(`/surveys/${linkCode}`);
            const surveys = readLS('surveys', []);
            return surveys.find(s => s.linkCode === linkCode && s.isActive) || null;
        },

        async submitResponse(response) {
            if (USE_BACKEND) {
                return request('/responses', { method: 'POST', body: JSON.stringify(response) });
            }
            const responses = readLS('responses', []);
            responses.push(response);
            writeLS('responses', responses);
            return response;
        },

        getResponses() {
            return readLS('responses', []);
        },

        getAppointments() {
            return readLS('appointments', null);
        },

        saveAppointments(list) {
            writeLS('appointments', list);
        },

        getSchedule(specialistId) {
            const schedules = readLS('schedules', {});
            return schedules[specialistId] || {
                workDays: [1, 2, 3, 4, 5],
                startHour: '09:00',
                endHour: '18:00',
                slotMinutes: 60
            };
        },

        saveSchedule(specialistId, schedule) {
            const schedules = readLS('schedules', {});
            schedules[specialistId] = schedule;
            writeLS('schedules', schedules);
        },

        async getExercises() {
            if (USE_BACKEND) return request('/exercises');
            const stored = readLS('exercises', null);
            if (stored) return stored;
            writeLS('exercises', DEFAULT_EXERCISES);
            return DEFAULT_EXERCISES;
        },

        async getChecklists(clientId) {
            if (USE_BACKEND) return request('/checklists');
            let items = readLS('checklists', null);
            if (!items) {
                items = DEFAULT_CHECKLISTS;
                writeLS('checklists', items);
            }
            const progress = readLS('checklist_progress', {});
            const completedIds = progress[clientId] || [];
            return items.map(item => ({
                ...item,
                isCompleted: completedIds.includes(item.id)
            }));
        },

        toggleChecklistItem(clientId, checklistId) {
            const progress = readLS('checklist_progress', {});
            const current = new Set(progress[clientId] || []);
            if (current.has(checklistId)) {
                current.delete(checklistId);
            } else {
                current.add(checklistId);
            }
            progress[clientId] = Array.from(current);
            writeLS('checklist_progress', progress);
            return current.has(checklistId);
        }
    };
})();
