const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    // Общий список сообщений (лента поддержки), с фильтрами по группе и лимитом
    router.get('/', async (req, res) => {
        try {
            let groupId = null;
            if (req.query.group_id !== undefined && req.query.group_id !== '') {
                groupId = Number(req.query.group_id);
                if (!Number.isInteger(groupId) || groupId <= 0) {
                    return res.status(400).json({ error: 'Некорректный group_id' });
                }
            }

            let limit = 100;
            if (req.query.limit !== undefined && req.query.limit !== '') {
                limit = Number(req.query.limit);
                if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
                    return res.status(400).json({ error: 'limit должен быть от 1 до 200' });
                }
            }

            const messages = await storage.getAllMessages({ groupId, limit });
            res.json(messages);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id/comments', async (req, res) => {
        try {
            const message = await storage.getMessageById(req.params.id);
            if (!message) {
                return res.status(404).json({ error: 'Сообщение не найдено' });
            }

            const comments = await storage.getCommentsByMessage(req.params.id);
            res.json(comments);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/:id/comments', authMiddleware, async (req, res) => {
        try {
            const content = String(req.body.content || '').trim();
            const id_sender = req.userId;

            if (!content) {
                return res.status(400).json({ error: 'Поле content обязательно' });
            }

            const message = await storage.getMessageById(req.params.id);
            if (!message) {
                return res.status(404).json({ error: 'Сообщение не найдено' });
            }

            const commentId = await storage.createComment(
                req.params.id, id_sender, content
            );

            res.json({ status: 'created', comment_id: commentId });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id/reactions', async (req, res) => {
        try {
            const message = await storage.getMessageById(req.params.id);
            if (!message) {
                return res.status(404).json({ error: 'Сообщение не найдено' });
            }

            const reactions = await storage.getReactionsByMessage(req.params.id);
            res.json(reactions);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/:id/reactions', authMiddleware, async (req, res) => {
        try {
            const reaction_type = String(req.body.reaction_type || '').trim();
            const id_sender = req.userId;

            if (!reaction_type) {
                return res.status(400).json({ error: 'Поле reaction_type обязательно' });
            }

            const message = await storage.getMessageById(req.params.id);
            if (!message) {
                return res.status(404).json({ error: 'Сообщение не найдено' });
            }

            const reactionId = await storage.createReaction(
                req.params.id, id_sender, reaction_type
            );

            res.json({ status: 'created', reaction_id: reactionId });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });


    router.post('/:id/report', authMiddleware, async (req, res) => {
        try {
            const reason = String(req.body.reason || '').trim();
            const comment = req.body.comment === undefined
                ? null
                : String(req.body.comment || '').trim();

            if (!reason) {
                return res.status(400).json({ error: 'Укажите причину жалобы' });
            }

            const allowedReasons = ['оскорбления', 'давление', 'реклама', 'опасные советы', 'другое'];
            if (!allowedReasons.includes(reason)) {
                return res.status(400).json({ error: 'Такой причины нет в списке' });
            }

            const message = await storage.getMessageById(req.params.id);
            if (!message) {
                return res.status(404).json({ error: 'Сообщение не найдено' });
            }

            const reportId = await storage.createReport(
                req.params.id, req.userId, reason, comment
            );

            res.json({ status: 'reported', report_id: reportId });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
