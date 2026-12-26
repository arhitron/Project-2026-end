function errorHandler(err, req, res, next) {
    console.error('Ошибка:', err);

    if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
        return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
    }

    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Слишком большое тело запроса' });
    }

    const friendly = {
        'SQLITE_CONSTRAINT': 'Проверьте правильность введённых данных',
        'SQLITE_CONSTRAINT_FOREIGNKEY': 'Связанная запись не найдена',
        'SQLITE_CONSTRAINT_UNIQUE': 'Такая запись уже существует',
        'JsonWebTokenError': 'Недействительный токен',
        'TokenExpiredError': 'Срок действия токена истёк'
    };

    const code = err.code || err.name;
    const message = friendly[code] || 'Что-то пошло не так. Попробуйте позже';

    const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 500;
    res.status(status).json({ error: message });
}

function notFoundHandler(req, res) {
    res.status(404).json({ error: 'Такого адреса не существует' });
}

module.exports = { errorHandler, notFoundHandler };
