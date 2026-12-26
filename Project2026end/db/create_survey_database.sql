-- ============================================
-- Схема нового проекта PsySupport (опросы).
-- Старые таблицы (users, mood_entries, guides, checklists,
-- self_help_exercises, support_groups, messages, comments,
-- reactions, specialists, appointments, checklist_progress,
-- favorites, reports) остаются в create_database.sql.
-- Скрипт идемпотентный: выполняется при каждом старте сервера.
-- ============================================

-- Новые поля пользователей (применяются через ALTER в DataStorage.ensureSchema):
--   role TEXT DEFAULT 'client'
--   specialization TEXT
--   education TEXT
--   rating INTEGER DEFAULT 0
--   is_verified INTEGER DEFAULT 0

-- Опросы (создаёт психолог)
CREATE TABLE IF NOT EXISTS surveys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    psychologist_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    link_code TEXT UNIQUE NOT NULL,
    is_active INTEGER DEFAULT 1,
    is_archived INTEGER DEFAULT 0,
    shuffle_questions INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (psychologist_id) REFERENCES users(id)
);

-- Вопросы опроса
CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    text TEXT NOT NULL,
    options TEXT,
    is_required INTEGER DEFAULT 0,
    order_index INTEGER NOT NULL,
    min_value INTEGER,
    max_value INTEGER,
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE
);

-- Ответы клиентов (answers — JSON-объект {questionId: value})
CREATE TABLE IF NOT EXISTS responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL,
    client_id INTEGER,
    client_name TEXT,
    answers TEXT NOT NULL,
    submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (survey_id) REFERENCES surveys(id),
    FOREIGN KEY (client_id) REFERENCES users(id)
);

-- Назначение опроса клиенту
CREATE TABLE IF NOT EXISTS survey_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    assigned_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES users(id),
    UNIQUE (survey_id, client_id)
);

-- Рабочий график психолога
CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    work_days TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
    start_hour TEXT NOT NULL DEFAULT '09:00',
    end_hour TEXT NOT NULL DEFAULT '18:00',
    slot_minutes INTEGER NOT NULL DEFAULT 60,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Записи на консультацию для нового календаря.
-- Старая таблица appointments и её API не изменяются.
CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    specialist_id INTEGER,
    client_id INTEGER,
    client_name TEXT,
    specialist_name TEXT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'Онлайн',
    status TEXT NOT NULL DEFAULT 'scheduled',
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (specialist_id) REFERENCES users(id),
    FOREIGN KEY (client_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_surveys_psychologist ON surveys(psychologist_id);
CREATE INDEX IF NOT EXISTS idx_surveys_link_code ON surveys(link_code);
CREATE INDEX IF NOT EXISTS idx_questions_survey ON questions(survey_id);
CREATE INDEX IF NOT EXISTS idx_responses_survey ON responses(survey_id);
CREATE INDEX IF NOT EXISTS idx_responses_client ON responses(client_id);
CREATE INDEX IF NOT EXISTS idx_assignments_survey ON survey_assignments(survey_id);
CREATE INDEX IF NOT EXISTS idx_assignments_client ON survey_assignments(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_specialist ON bookings(specialist_id);
CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id);
