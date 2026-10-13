const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { validateEmail, validatePassword, validateLength, cleanString } = require('../middleware/validate');

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'default_secret_change_me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

module.exports = (storage) => {
    router.post('/register', async (req, res) => {
        try {
            let { full_name, phone, email, password, nickname, is_anonymous } = req.body;

            full_name = cleanString(full_name);
            nickname = cleanString(nickname);
            email = cleanString(email);
            phone = cleanString(phone);

            if (!validatePassword(password)) {
                return res.status(400).json({ error: 'Пароль должен быть не короче 6 символов' });
            }

            if (!validateEmail(email)) {
                return res.status(400).json({ error: 'Проверьте правильность email' });
            }

            if (!validateLength(nickname, 30) || !validateLength(full_name, 100)) {
                return res.status(400).json({ error: 'Слишком длинное имя или никнейм' });
            }

            if (email) {
                const existing = await storage.getUserByEmail(email);
                if (existing) {
                    return res.status(400).json({ error: 'Этот email уже зарегистрирован' });
                }
            }

            const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

            const userId = await storage.createUser(
                full_name, phone, email, passwordHash, nickname, is_anonymous || 0
            );

            const token = jwt.sign(
                { user_id: userId, email: email || null },
                JWT_SECRET,
                { expiresIn: JWT_EXPIRES_IN }
            );

            res.json({ status: 'success', user_id: userId, token });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.post('/login', async (req, res) => {
        try {
            const { email, password } = req.body;

            if (!email || !password) {
                return res.status(400).json({ error: 'Укажите email и пароль' });
            }

            const user = await storage.getUserByEmail(email);
            if (!user) {
                return res.status(401).json({ error: 'Неверный email или пароль' });
            }

            const isValid = await bcrypt.compare(password, user.password);
            if (!isValid) {
                return res.status(401).json({ error: 'Неверный email или пароль' });
            }

            const token = jwt.sign(
                { user_id: user.id, email: user.email },
                JWT_SECRET,
                { expiresIn: JWT_EXPIRES_IN }
            );

            res.json({
                status: 'success',
                user_id: user.id,
                nickname: user.nickname,
                token
            });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });


    router.get('/profile', authMiddleware, async (req, res) => {
        try {
            const user = await storage.getUserById(req.userId);
            if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

            res.json({
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                nickname: user.nickname,
                is_anonymous: user.is_anonymous,
                show_name_in_community: user.show_name_in_community,
                show_posts_in_feed: user.show_posts_in_feed,
                hide_activity: user.hide_activity,
                registered_at: user.registered_at
            });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.patch('/profile', authMiddleware, async (req, res) => {
        try {
            let { full_name, nickname } = req.body;
            full_name = cleanString(full_name);
            nickname = cleanString(nickname);

            if (!validateLength(nickname, 30) || !validateLength(full_name, 100)) {
                return res.status(400).json({ error: 'Слишком длинное имя или никнейм' });
            }

            await storage.updateProfile(req.userId, full_name, nickname);
            res.json({ status: 'updated' });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    router.patch('/privacy', authMiddleware, async (req, res) => {
        try {
            const { is_anonymous, show_name_in_community, show_posts_in_feed, hide_activity } = req.body;

            await storage.updatePrivacy(
                req.userId,
                is_anonymous ? 1 : 0,
                show_name_in_community ? 1 : 0,
                show_posts_in_feed ? 1 : 0,
                hide_activity ? 1 : 0
            );

            res.json({ status: 'updated' });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    });

    return router;
};