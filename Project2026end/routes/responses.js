const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

const { optionalAuth } = authMiddleware;

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function parseOptions(row) {
    if (!row.options) return [];
    try {
        return JSON.parse(row.options) || [];
    } catch {
        return [];
    }
}

function isEmptyValue(value) {
    if (value === null || value === undefined) return true;
    if (Array.isArray(value)) return value.length === 0;
    return String(value).trim() === '';
}

function validateAnswers(questions, answers) {
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
        throw httpError(400, 'Ответы должны быть объектом');
    }

    const sanitized = {};
    const knownIds = new Set();

    for (const question of questions) {
        const key = String(question.id);
        knownIds.add(key);

        const value = answers[key];
        const options = parseOptions(question);

        if (isEmptyValue(value)) {
            if (question.is_required) {
                throw httpError(400, `Ответьте на обязательный вопрос: "${question.text}"`);
            }
            continue;
        }

        switch (question.type) {
            case 'radio':
            case 'likert': {
                const choice = String(value);
                if (!options.includes(choice)) {
                    throw httpError(400, `Недопустимый вариант ответа на вопрос: "${question.text}"`);
                }
                sanitized[key] = choice;
                break;
            }
            case 'checkbox': {
                if (!Array.isArray(value)) {
                    throw httpError(400, `Вопрос "${question.text}" требует выбора нескольких вариантов`);
                }
                const selected = value.map(item => String(item));
                const invalid = selected.find(item => !options.includes(item));
                if (invalid) {
                    throw httpError(400, `Недопустимый вариант ответа на вопрос: "${question.text}"`);
                }
                sanitized[key] = selected;
                break;
            }
            case 'scale': {
                const number = Number(value);
                const min = question.min_value === null ? 1 : question.min_value;
                const max = question.max_value === null ? 10 : question.max_value;
                if (!Number.isFinite(number) || number < min || number > max) {
                    throw httpError(400, `Оценка по шкале должна быть от ${min} до ${max}`);
                }
                sanitized[key] = number;
                break;
            }
            default: {
                sanitized[key] = String(value).slice(0, 5000);
            }
        }
    }

    return sanitized;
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

module.exports = (storage) => {
    // Отправка ответов (публичная ссылка, авторизация необязательна)
    router.post('/', optionalAuth, async (req, res) => {
        try {
            const surveyCode = req.body.surveyCode || req.body.survey_code;
            const surveyId = req.body.surveyId || req.body.survey_id;
            const answers = req.body.answers;

            const survey = surveyCode
                ? await storage.getSurveyByCode(surveyCode)
                : await storage.getSurveyById(surveyId);

            if (!survey) {
                return res.status(404).json({ error: 'Опрос не найден или неактивен' });
            }
            if (!survey.is_active || survey.is_archived) {
                return res.status(409).json({ error: 'Опрос больше не принимает ответы' });
            }

            const questions = await storage.getQuestionsBySurvey(survey.id);
            const sanitized = validateAnswers(questions, answers);

            let clientId = null;
            let clientName = 'Аноним';

            if (req.userId) {
                const user = await storage.getUserById(req.userId);
                if (user) {
                    clientId = user.id;
                    clientName = user.full_name || user.nickname || 'Клиент';
                }
            }

            const responseId = await storage.createResponse(
                survey.id,
                clientId,
                clientName,
                sanitized
            );

            const rows = await storage.getResponsesBySurvey(survey.id);
            const saved = rows.find(row => row.id === responseId);

            res.status(201).json({
                status: 'created',
                response_id: responseId,
                response: saved
                    ? { ...formatResponse(saved), surveyTitle: survey.title }
                    : null
            });
        } catch (err) {
            res.status(err.status || 400).json({ error: err.message });
        }
    });

    // Список ответов: психолог видит ответы на свои опросы, клиент — свои
    router.get('/', authMiddleware, async (req, res) => {
        try {
            const role = req.userRole || 'client';
            const rows = role === 'psychologist'
                ? await storage.getResponsesByPsychologist(req.userId)
                : await storage.getResponsesByClient(req.userId);

            res.json(rows.map(formatResponse));
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
