const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'default_secret_change_me';

function authMiddleware(req, res, next) {
    const authHeader = req.headers['authorization'];

    if (!authHeader) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
        return res.status(401).json({ error: 'Неверный формат токена' });
    }

    const token = parts[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.userId = decoded.user_id;
        req.userEmail = decoded.email;
        req.userRole = decoded.role || 'client';
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Недействительный токен' });
    }
}

// Публичные эндпоинты, которые работают и без токена, и с токеном.
function optionalAuth(req, res, next) {
    const authHeader = req.headers['authorization'];

    if (!authHeader) return next();

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
        return res.status(401).json({ error: 'Неверный формат токена' });
    }

    try {
        const decoded = jwt.verify(parts[1], JWT_SECRET);
        req.userId = decoded.user_id;
        req.userEmail = decoded.email;
        req.userRole = decoded.role || 'client';
        next();
    } catch (err) {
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
