const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

module.exports = (storage) => {
    router.get('/', async (req, res) => {
        try {
            const groups = await storage.getAllGroups();
            res.json(groups);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id', async (req, res) => {
        try {
            const group = await storage.getGroupById(req.params.id);
            if (!group) {
                return res.status(404).json({ error: 'Группа не найдена' });
            }
            res.json(group);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.get('/:id/messages', async (req, res) => {
        try {
            const group = await storage.getGroupById(req.params.id);
            if (!group) {
                return res.status(404).json({ error: 'Группа не найдена' });
            }

            const messages = await storage.getMessagesByGroup(req.params.id);
            res.json(messages);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/:id/messages', authMiddleware, async (req, res) => {
        try {
            const content = String(req.body.content || '').trim();
            const id_sender = req.userId;

            if (!content) {
                return res.status(400).json({ error: 'Поле content обязательно' });
            }

            const group = await storage.getGroupById(req.params.id);
            if (!group) {
                return res.status(404).json({ error: 'Группа не найдена' });
            }

            const messageId = await storage.createMessage(
                req.params.id, id_sender, content
            );

            res.json({ status: 'created', message_id: messageId });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};
