const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || !String(JWT_SECRET).trim()) {
    throw new Error('JWT_SECRET не задан. Добавьте JWT_SECRET в .env перед запуском сервера.');
}

let storageRef = null;

// DataStorage подключается из server.js до старта прослушивания порта.
function initAuth(storage) {
    storageRef = storage;
}

function getBearerToken(req) {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return { token: null, error: 'Требуется авторизация' };

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
        return { token: null, error: 'Неверный формат токена' };
    }

    return { token: parts[1], error: null };
}

async function resolveUser(token) {
    if (!storageRef) {
        throw new Error('Хранилище для проверки авторизации не инициализировано');
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!decoded || !decoded.user_id) {
        throw new Error('В токене отсутствует идентификатор пользователя');
    }

    // Роль берём из БД, а не из токена: токен с подменённой ролью не даёт прав.
    return storageRef.getUserById(decoded.user_id);
}

function attachUser(req, user) {
    req.userId = user.id;
    req.userEmail = user.email;
    req.userRole = user.role || 'client';
}

async function authMiddleware(req, res, next) {
    const { token, error } = getBearerToken(req);
    if (error) {
        return res.status(401).json({ error });
    }

    try {
        const user = await resolveUser(token);
        if (!user) {
            return res.status(401).json({ error: 'Пользователь не найден' });
        }
        attachUser(req, user);
        next();
    } catch {
        return res.status(401).json({ error: 'Недействительный токен' });
    }
}

// Публичные эндпоинты, которые работают и без токена, и с токеном.
async function optionalAuth(req, res, next) {
    if (!req.headers['authorization']) return next();

    const { token, error } = getBearerToken(req);
    if (error) {
        return res.status(401).json({ error });
    }

    try {
        const user = await resolveUser(token);
        if (!user) {
            return res.status(401).json({ error: 'Пользователь не найден' });
        }
        attachUser(req, user);
        next();
    } catch {
        return res.status(401).json({ error: 'Недействительный токен' });
    }
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.userRole || req.userRole !== role) {
            return res.status(403).json({ error: 'Недостаточно прав для этого действия' });
        }
        next();
    };
}

module.exports = authMiddleware;
module.exports.authMiddleware = authMiddleware;
module.exports.optionalAuth = optionalAuth;
module.exports.requireRole = requireRole;
module.exports.initAuth = initAuth;
