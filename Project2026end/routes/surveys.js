const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const { requireRole } = authMiddleware;

const QUESTION_TYPES = ['radio', 'checkbox', 'text', 'textarea', 'scale', 'likert'];
const LINK_CODE_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function generateLinkCode(length = 8) {
    let result = '';
    for (let i = 0; i < length; i += 1) {
        result += LINK_CODE_CHARS.charAt(Math.floor(Math.random() * LINK_CODE_CHARS.length));
    }
    return result;
}

function normalizeQuestion(raw, index) {
    if (!raw || typeof raw !== 'object') {
        throw httpError(400, `Вопрос №${index + 1} имеет неверный формат`);
    }

    const type = String(raw.type || '').trim();
    if (!QUESTION_TYPES.includes(type)) {
        throw httpError(400, `Недопустимый тип вопроса: "${type}"`);
    }

    const text = String(raw.text || '').trim();
    if (!text) {
        throw httpError(400, `У вопроса №${index + 1} не указан текст`);
    }

    let options = null;
    if (type === 'radio' || type === 'checkbox' || type === 'likert') {
        if (!Array.isArray(raw.options)) {
            throw httpError(400, `У вопроса №${index + 1} отсутствуют варианты ответа`);
        }
        options = raw.options.map(option => String(option).trim()).filter(Boolean);
        if (options.length < 2) {
            throw httpError(400, `У вопроса №${index + 1} должно быть минимум 2 варианта ответа`);
        }
    }

    let min = null;
    let max = null;
    if (type === 'scale') {
        min = Number(raw.min === undefined || raw.min === null ? 1 : raw.min);
        max = Number(raw.max === undefined || raw.max === null ? 10 : raw.max);
        if (!Number.isInteger(min) || !Number.isInteger(max) || min >= max) {
            throw httpError(400, `У вопроса №${index + 1} неверный диапазон шкалы`);
        }
    }

    return {
        type,
        text,
        options,
        min,
        max,
        required: Boolean(raw.required === undefined ? raw.is_required : raw.required)
    };
}

function normalizeQuestions(input) {
    if (!Array.isArray(input) || input.length === 0) {
        throw httpError(400, 'Добавьте хотя бы один вопрос');
    }

    return input.map((raw, index) => normalizeQuestion(raw, index));
}

function formatQuestion(row) {
    let options = null;
    if (row.options) {
        try {
            options = JSON.parse(row.options);
        } catch {
            options = null;
        }
    }

    return {
        id: row.id,
        type: row.type,
        text: row.text,
        options,
        required: Boolean(row.is_required),
        min: row.min_value,
        max: row.max_value,
        order: row.order_index
    };
}

function formatSurvey(row, questions, extra = {}) {
    return {
        id: row.id,
        psychologistId: row.psychologist_id,
        title: row.title,
        description: row.description || '',
        linkCode: row.link_code,
        shuffleQuestions: Boolean(row.shuffle_questions),
        isActive: Boolean(row.is_active),
        isArchived: Boolean(row.is_archived),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        questions: questions.map(formatQuestion),
        responseCount: row.response_count === undefined
            ? undefined
            : Number(row.response_count),
        ...extra
    };
}

function formatResponse(row) {
    return {
        id: row.id,
        surveyId: row.survey_id,
        surveyTitle: row.survey_title,
        clientId: row.client_id,
        clientName: row.client_name || 'Аноним',
        answers: row.answers,
        submittedAt: row.submitted_at
    };
}

async function loadFullSurvey(storage, id) {
    const survey = await storage.getSurveyById(id);
    if (!survey) return null;
    const questions = await storage.getQuestionsBySurvey(id);
    return { survey, questions };
}

async function findFreeLinkCode(storage) {
    for (let attempt = 0; attempt < 15; attempt += 1) {
        const code = generateLinkCode(8);
        const existing = await storage.getSurveyByLinkCode(code);
        if (!existing) return code;
    }
    throw httpError(500, 'Не удалось создать уникальную ссылку на опрос');
}

function ensureOwnership(survey, userId, res) {
    if (survey.psychologist_id !== userId) {
        res.status(403).json({ error: 'Это не ваш опрос' });
        return false;
    }
    return true;
}

module.exports = (storage) => {
    // Опросы, назначенные текущему клиенту (кабинет клиента)
    router.get('/assigned/me', authMiddleware, requireRole('client'), async (req, res) => {
        try {
            const rows = await storage.getAssignedSurveys(req.userId);

            const surveys = [];
            for (const row of rows) {
                const questions = await storage.getQuestionsBySurvey(row.id);
                surveys.push(formatSurvey(row, questions, {
                    isCompleted: Number(row.completed_count) > 0,
                    completedAt: row.completed_at || null
                }));
            }

            res.json(surveys);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Публичное получение опроса по ссылке
    router.get('/code/:code', async (req, res) => {
        try {
            const survey = await storage.getSurveyByCode(req.params.code);
            if (!survey) {
                return res.status(404).json({ error: 'Опрос не найден или неактивен' });
            }

            const questions = await storage.getQuestionsBySurvey(survey.id);
            res.json(formatSurvey(survey, questions));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Список опросов психолога
    router.get('/', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const rows = await storage.getSurveysByPsychologist(req.userId);

            const surveys = [];
            for (const row of rows) {
                const questions = await storage.getQuestionsBySurvey(row.id);
                surveys.push(formatSurvey(row, questions, {
                    assignments: (await storage.getAssignmentsBySurvey(row.id))
                        .map(item => item.client_id)
                }));
            }

            res.json(surveys);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Создание опроса
    router.post('/', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const title = String(req.body.title || '').trim();
            if (!title) {
                return res.status(400).json({ error: 'Введите название опроса' });
            }

            const description = String(req.body.description || '').trim();
            const questions = normalizeQuestions(req.body.questions);
            const linkCode = await findFreeLinkCode(storage);

            const surveyId = await storage.createSurvey(
                req.userId,
                title,
                description,
                linkCode,
                Boolean(req.body.shuffleQuestions),
                questions
            );

            const loaded = await loadFullSurvey(storage, surveyId);
            res.status(201).json(formatSurvey(loaded.survey, loaded.questions));
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Копия опроса
    router.post('/:id/duplicate', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const loaded = await loadFullSurvey(storage, req.params.id);
            if (!loaded) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(loaded.survey, req.userId, res)) return;

            const linkCode = await findFreeLinkCode(storage);
            const questions = loaded.questions.map(row => ({
                type: row.type,
                text: row.text,
                options: row.options ? JSON.parse(row.options) : null,
                required: Boolean(row.is_required),
                min: row.min_value,
                max: row.max_value
            }));

            const surveyId = await storage.createSurvey(
                req.userId,
                `${loaded.survey.title} (копия)`,
                loaded.survey.description || '',
                linkCode,
                Boolean(loaded.survey.shuffle_questions),
                questions
            );

            const created = await loadFullSurvey(storage, surveyId);
            res.status(201).json(formatSurvey(created.survey, created.questions));
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Назначения клиентов
    router.get('/:id/clients', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const survey = await storage.getSurveyById(req.params.id);
            if (!survey) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(survey, req.userId, res)) return;

            const assignments = await storage.getAssignmentsBySurvey(survey.id);
            res.json({
                surveyId: survey.id,
                clientIds: assignments.map(item => item.client_id)
            });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.put('/:id/clients', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const survey = await storage.getSurveyById(req.params.id);
            if (!survey) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(survey, req.userId, res)) return;

            const rawIds = req.body.clientIds;
            if (!Array.isArray(rawIds)) {
                return res.status(400).json({ error: 'clientIds должен быть массивом' });
            }

            const clientIds = Array.from(new Set(rawIds.map(value => Number(value)).filter(Number.isInteger)));

            for (const clientId of clientIds) {
                const user = await storage.getUserById(clientId);
                if (!user || (user.role || 'client') !== 'client') {
                    return res.status(400).json({ error: `Клиент с id=${clientId} не найден` });
                }
            }

            await storage.setAssignments(survey.id, clientIds);
            res.json({ status: 'updated', surveyId: survey.id, clientIds });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Ответы конкретного опроса
    router.get('/:id/responses', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const survey = await storage.getSurveyById(req.params.id);
            if (!survey) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(survey, req.userId, res)) return;

            const responses = await storage.getResponsesBySurvey(survey.id);
            res.json(responses.map(row => ({
                ...formatResponse(row),
                surveyTitle: survey.title
            })));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Один опрос (редактирование, результаты)
    router.get('/:id', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const loaded = await loadFullSurvey(storage, req.params.id);
            if (!loaded) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(loaded.survey, req.userId, res)) return;

            const responsesCount = await storage.countResponsesBySurvey(loaded.survey.id);
            res.json(formatSurvey(loaded.survey, loaded.questions, {
                responseCount: responsesCount,
                assignments: (await storage.getAssignmentsBySurvey(loaded.survey.id))
                    .map(item => item.client_id)
            }));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    // Изменение опроса: содержание, статус, архив
    router.patch('/:id', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const loaded = await loadFullSurvey(storage, req.params.id);
            if (!loaded) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(loaded.survey, req.userId, res)) return;

            const fields = {};
            const contentChanged = req.body.title !== undefined
                || req.body.description !== undefined
                || req.body.shuffleQuestions !== undefined
                || req.body.questions !== undefined;

            if (req.body.title !== undefined && !String(req.body.title).trim()) {
                return res.status(400).json({ error: 'Введите название опроса' });
            }

            const responsesCount = await storage.countResponsesBySurvey(loaded.survey.id);
            if (contentChanged && responsesCount > 0) {
                return res.status(409).json({
                    error: 'Нельзя редактировать опрос, по которому уже есть ответы'
                });
            }

            if (req.body.title !== undefined) fields.title = String(req.body.title).trim();
            if (req.body.description !== undefined) fields.description = String(req.body.description || '').trim();
            if (req.body.shuffleQuestions !== undefined) fields.shuffleQuestions = Boolean(req.body.shuffleQuestions);
            if (req.body.isActive !== undefined) fields.isActive = Boolean(req.body.isActive);
            if (req.body.isArchived !== undefined) fields.isArchived = Boolean(req.body.isArchived);

            let questions = null;
            if (req.body.questions !== undefined) {
                questions = normalizeQuestions(req.body.questions);
            }

            await storage.updateSurvey(loaded.survey.id, fields);
            if (questions) {
                await storage.replaceQuestions(loaded.survey.id, questions);
            }

            const updated = await loadFullSurvey(storage, loaded.survey.id);
            res.json(formatSurvey(updated.survey, updated.questions, {
                responseCount: await storage.countResponsesBySurvey(updated.survey.id)
            }));
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Удаление опроса
    router.delete('/:id', authMiddleware, requireRole('psychologist'), async (req, res) => {
        try {
            const survey = await storage.getSurveyById(req.params.id);
            if (!survey) return res.status(404).json({ error: 'Опрос не найден' });
            if (!ensureOwnership(survey, req.userId, res)) return;

            const responsesCount = await storage.countResponsesBySurvey(survey.id);
            if (responsesCount > 0) {
                return res.status(409).json({
                    error: 'Нельзя удалить опрос с пройденными ответами. Используйте архивирование.'
                });
            }

            await storage.deleteSurvey(survey.id);
            res.json({ status: 'deleted', survey_id: survey.id });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
