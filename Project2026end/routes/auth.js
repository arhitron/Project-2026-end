const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { validateEmail, validatePassword, validateLength, cleanString, normalizeEmail } = require('../middleware/validate');

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || !String(JWT_SECRET).trim()) {
    throw new Error('JWT_SECRET не задан. Добавьте JWT_SECRET в .env перед запуском сервера.');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const ALLOWED_ROLES = ['client'];

function publicUser(user) {
    return {
        id: user.id,
        name: user.full_name || user.nickname || user.email,
        email: user.email,
        role: user.role || 'client',
        specialization: user.specialization || null,
        education: user.education || null,
        rating: user.rating || 0,
        is_verified: user.is_verified || 0
    };
}

module.exports = (storage) => {
    router.post('/register', async (req, res) => {
        try {
            let { full_name, name, phone, email, password, nickname, is_anonymous, role } = req.body;

            full_name = cleanString(full_name || name);
            nickname = cleanString(nickname);
            email = normalizeEmail(cleanString(email));
            phone = cleanString(phone);
            if (!phone) phone = null;

            if (!full_name) {
                return res.status(400).json({ error: 'Укажите имя пользователя' });
            }

            if (!email) {
                return res.status(400).json({ error: 'Укажите email' });
            }

            if (role && !ALLOWED_ROLES.includes(role)) {
                if (role === 'psychologist') {
                    return res.status(403).json({
                        error: 'Самостоятельная регистрация психологов отключена. Аккаунт специалиста создаёт администратор.'
                    });
                }
                return res.status(400).json({ error: 'Неизвестная роль пользователя' });
            }
            role = 'client';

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

            if (phone) {
                const existingPhone = await storage.getUserByPhone(phone);
                if (existingPhone) {
                    return res.status(400).json({ error: 'Этот телефон уже зарегистрирован' });
                }
            }

            const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
            const fallbackNickname = nickname || (full_name ? full_name.slice(0, 30) : null);

            const userId = await storage.createUser(
                full_name,
                phone,
                email,
                passwordHash,
                fallbackNickname,
                is_anonymous || 0,
                role
            );

            const user = await storage.getUserById(userId);
            const token = jwt.sign(
                { user_id: userId, email: email || null, role },
                JWT_SECRET,
                { expiresIn: JWT_EXPIRES_IN }
            );

            res.json({
                status: 'success',
                user_id: userId,
                token,
                user: publicUser(user || { id: userId, full_name, email, role })
            });
        } catch (err) {
            const details = `${err.code || ''} ${err.message || ''}`;

            if (details.includes('SQLITE_CONSTRAINT')) {
                if (details.includes('users.phone')) {
                    return res.status(400).json({ error: 'Этот телефон уже зарегистрирован' });
                }
                if (details.includes('users.email')) {
                    return res.status(400).json({ error: 'Этот email уже зарегистрирован' });
                }
                return res.status(400).json({ error: 'Пользователь с такими данными уже существует' });
            }

            res.status(400).json({ error: 'Не удалось создать пользователя. Проверьте введённые данные.' });
        }
    });

    router.post('/login', async (req, res) => {
        try {
            const { email, password } = req.body;

            if (!email || !password) {
                return res.status(400).json({ error: 'Укажите email и пароль' });
            }

            const user = await storage.getUserByEmail(normalizeEmail(email));
            if (!user) {
                return res.status(401).json({ error: 'Неверный email или пароль' });
            }

            const isValid = await bcrypt.compare(password, user.password);
            if (!isValid) {
                return res.status(401).json({ error: 'Неверный email или пароль' });
            }

            const role = user.role || 'client';
            const token = jwt.sign(
                { user_id: user.id, email: user.email, role },
                JWT_SECRET,
                { expiresIn: JWT_EXPIRES_IN }
            );

            res.json({
                status: 'success',
                user_id: user.id,
                nickname: user.nickname,
                token,
                user: publicUser(user)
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
                name: user.full_name || user.nickname || user.email,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                nickname: user.nickname,
                role: user.role || 'client',
                specialization: user.specialization || null,
                education: user.education || null,
                rating: user.rating || 0,
                is_verified: user.is_verified || 0,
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
