const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    router.get('/:id/comments', async (req, res) => {
        try {
            const comments = await storage.getCommentsByMessage(req.params.id);
            res.json(comments);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/:id/comments', authMiddleware, async (req, res) => {
        try {
            const { content } = req.body;
            const id_sender = req.userId;

            if (!content) {
                return res.status(400).json({ error: 'Поле content обязательно' });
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
            const reactions = await storage.getReactionsByMessage(req.params.id);
            res.json(reactions);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/:id/reactions', authMiddleware, async (req, res) => {
        try {
            const { reaction_type } = req.body;
            const id_sender = req.userId;

            if (!reaction_type) {
                return res.status(400).json({ error: 'Поле reaction_type обязательно' });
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
            const { reason, comment } = req.body;

            if (!reason) {
                return res.status(400).json({ error: 'Укажите причину жалобы' });
            }

            const allowedReasons = ['оскорбления', 'давление', 'реклама', 'опасные советы', 'другое'];
            if (!allowedReasons.includes(reason)) {
                return res.status(400).json({ error: 'Такой причины нет в списке' });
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