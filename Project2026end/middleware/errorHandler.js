function errorHandler(err, req, res, next) {
    console.error('Ошибка:', err);

    const friendly = {
        'SQLITE_CONSTRAINT': 'Проверьте правильность введённых данных',
        'SQLITE_CONSTRAINT_FOREIGNKEY': 'Связанная запись не найдена',
        'SQLITE_CONSTRAINT_UNIQUE': 'Такая запись уже существует',
        'JsonWebTokenError': 'Недействительный токен',
        'TokenExpiredError': 'Срок действия токена истёк'
    };

    const code = err.code || err.name;
    const message = friendly[code] || 'Что-то пошло не так. Попробуйте позже';

    res.status(500).json({ error: message });
}

function notFoundHandler(req, res) {
    res.status(404).json({ error: 'Такого адреса не существует' });
}

module.exports = { errorHandler, notFoundHandler };