// Демонстрационные аккаунты и опрос для нового проекта.
// Запуск: npm run seed
const path = require('path');
const bcrypt = require('bcrypt');
const DataStorage = require('./DataStorage');

const PASSWORD = '123456';
const storage = new DataStorage(path.join(__dirname, 'grief_support.db'));

async function ensureUser(fields) {
    const existing = await storage.getUserByEmail(fields.email);
    if (existing) {
        return { id: existing.id, created: false };
    }

    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    const id = await storage.createUser(
        fields.fullName,
        null,
        fields.email,
        passwordHash,
        fields.nickname,
        0,
        fields.role
    );

    if (fields.role === 'psychologist') {
        await storage.updatePsychologistInfo(
            id,
            fields.specialization || null,
            fields.education || null,
            fields.rating || 0,
            true
        );
    }

    return { id, created: true };
}

async function main() {
    await storage.ensureSchema();

    const psychologist = await ensureUser({
        fullName: 'Иванов Иван Иванович',
        nickname: 'Иван',
        email: 'psy@example.com',
        role: 'psychologist',
        specialization: 'Работа с утратой',
        education: 'МГУ, факультет психологии, 2016',
        rating: 95
    });

    const client = await ensureUser({
        fullName: 'Петрова Анна Сергеевна',
        nickname: 'Анна',
        email: 'client@example.com',
        role: 'client'
    });

    const demoCode = 'demo0001';
    let surveyId = null;
    const existingSurvey = await storage.getSurveyByLinkCode(demoCode);

    if (!existingSurvey) {
        surveyId = await storage.createSurvey(
            psychologist.id,
            'Первичная оценка состояния',
            'Короткая анкета перед первой консультацией',
            demoCode,
            false,
            [
                {
                    type: 'radio',
                    text: 'Как давно вас беспокоит текущее состояние?',
                    options: ['Менее недели', '1–4 недели', '1–6 месяцев', 'Более 6 месяцев'],
                    required: true
                },
                {
                    type: 'scale',
                    text: 'Оцените уровень тревоги от 1 до 10',
                    required: true,
                    min: 1,
                    max: 10
                },
                {
                    type: 'textarea',
                    text: 'Что сейчас беспокоит вас больше всего?',
                    required: false
                }
            ]
        );
        await storage.setAssignments(surveyId, [client.id]);
    } else {
        surveyId = existingSurvey.id;
        await storage.setAssignments(surveyId, [client.id]);
    }

    console.log('Демо-данные готовы.');
    console.log('Психолог:  psy@example.com / 123456');
    console.log('Клиент:    client@example.com / 123456');
    console.log(`Опрос:     ${demoCode} (id=${surveyId})`);

    process.exit(0);
}

main().catch((err) => {
    console.error('Ошибка seed:', err.message);
    process.exit(1);
});
