-- Пользователи (клиенты и специалисты)
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('client', 'psychologist')),
    is_verified BOOLEAN DEFAULT 0,  -- для специалистов
    specialization TEXT,            -- только для психологов
    education TEXT,                 -- только для психологов
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Опросы (создаёт психолог)
CREATE TABLE surveys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    psychologist_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    link_code TEXT UNIQUE NOT NULL,  -- публичная ссылка
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (psychologist_id) REFERENCES users(id)
);

-- Вопросы опроса
CREATE TABLE questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('radio', 'checkbox', 'text', 'textarea', 'scale')),
    text TEXT NOT NULL,
    options JSON,                    -- radio/checkbox
    is_required BOOLEAN DEFAULT 0,
    order_index INTEGER NOT NULL,
    FOREIGN KEY (survey_id) REFERENCES surveys(id)
);

-- Ответы клиентов (один ответ = одна заполненная анкета)
CREATE TABLE responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL,
    client_id INTEGER,               -- NULL если анонимно
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (survey_id) REFERENCES surveys(id),
    FOREIGN KEY (client_id) REFERENCES users(id)
);

-- Конкретные ответы на вопросы
CREATE TABLE response_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    response_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    answer_text TEXT,                -- для text/textarea
    answer_value INTEGER,            -- для scale
    answer_selected JSON,            -- для checkbox (массив)
    answer_choice TEXT,              -- для radio
    FOREIGN KEY (response_id) REFERENCES responses(id),
    FOREIGN KEY (question_id) REFERENCES questions(id)
);

-- Бронирование сеансов (для календаря)
CREATE TABLE bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    psychologist_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    date_start DATE NOT NULL,
    date_end DATE NOT NULL,
    status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'completed', 'cancelled')),
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (psychologist_id) REFERENCES users(id),
    FOREIGN KEY (client_id) REFERENCES users(id)
);
-- Таблица версий опросов
CREATE TABLE survey_versions (
    id INTEGER PRIMARY KEY,
    survey_id INTEGER,
    version_number INTEGER,  -- 1, 2, 3...
    title TEXT,
    description TEXT,
    questions JSON,          -- типа снапшота вопросов на момент создания
    created_at DATETIME,
    is_current BOOLEAN       -- только одна версия активна
);

-- Ответы привязаны к КОНКРЕТНОЙ версии
CREATE TABLE responses (
    id INTEGER PRIMARY KEY,
    survey_version_id INTEGER,  -- не survey_id, а version_id
    client_id INTEGER,
    answers JSON,
    submitted_at DATETIME
);