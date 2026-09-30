PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT,
    phone TEXT UNIQUE,
    email TEXT UNIQUE,
    password TEXT NOT NULL,
    nickname TEXT,
    is_anonymous INTEGER DEFAULT 0,
    registered_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mood_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_user INTEGER NOT NULL,
    mood TEXT NOT NULL,
    comment TEXT,
    published_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_user) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS guides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT,
    content TEXT,
    keywords TEXT
);

CREATE TABLE IF NOT EXISTS checklists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_guide INTEGER,
    title TEXT NOT NULL,
    category TEXT,
    FOREIGN KEY (id_guide) REFERENCES guides(id)
);

CREATE TABLE IF NOT EXISTS self_help_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    exercise_type TEXT,
    content TEXT,
    duration INTEGER
);

CREATE TABLE IF NOT EXISTS support_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    group_type TEXT,
    is_moderated INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_group INTEGER NOT NULL,
    id_sender INTEGER NOT NULL,
    content TEXT NOT NULL,
    published_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_group) REFERENCES support_groups(id),
    FOREIGN KEY (id_sender) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_message INTEGER NOT NULL,
    id_sender INTEGER NOT NULL,
    content TEXT NOT NULL,
    published_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_message) REFERENCES messages(id),
    FOREIGN KEY (id_sender) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS reactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_message INTEGER NOT NULL,
    id_sender INTEGER NOT NULL,
    reaction_type TEXT NOT NULL,
    published_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_message) REFERENCES messages(id),
    FOREIGN KEY (id_sender) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS specialists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    education TEXT,
    specialization TEXT,
    rating INTEGER,
    is_verified INTEGER DEFAULT 0
);