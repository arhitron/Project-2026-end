const sqlite3 = require('sqlite3');
const fs = require('fs');
const path = require('path');

class DataStorage {
    #connectionDB = '';
    #DB = null;

    constructor(connection) {
        this.#connectionDB = connection;
        this.#DB = this.#connectToDB();
    }

    #connectToDB() {
        const db = new sqlite3.Database(this.#connectionDB, (err) => {
            if (err) console.error('Ошибка при открытии БД:', err.message);
            else console.log('Подключение к SQLite установлено.');
        });

        // Внешние ключи включаются на каждом соединении SQLite.
        db.run('PRAGMA foreign_keys = ON');
        db.run('PRAGMA busy_timeout = 5000');

        return db;
    }

    // --- вспомогательные методы для новых запросов ---
    #run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.#DB.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    #get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.#DB.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    #all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.#DB.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    #exec(sql) {
        return new Promise((resolve, reject) => {
            this.#DB.exec(sql, (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    }

    #parseJson(value, fallback) {
        if (value === null || value === undefined || value === '') return fallback;
        if (typeof value === 'object') return value;
        try {
            return JSON.parse(value);
        } catch {
            return fallback;
        }
    }

    #mapResponse(row) {
        return { ...row, answers: this.#parseJson(row.answers, {}) };
    }

    // Идемпотентная миграция схемы нового проекта (опросы, записи, роли).
    async ensureSchema() {
        // Базовая схема (в т.ч. таблица users) должна существовать до ALTER TABLE.
        // На существующей БД все CREATE TABLE IF NOT EXISTS — no-op.
        const baseSchemaSql = fs.readFileSync(
            path.join(__dirname, 'create_database.sql'),
            'utf8'
        );
        await this.#exec(baseSchemaSql);

        const userColumns = await this.#all('PRAGMA table_info(users)');
        const existing = new Set(userColumns.map(column => column.name));

        const alterColumns = [
            ['role', "TEXT DEFAULT 'client'"],
            ['specialization', 'TEXT'],
            ['education', 'TEXT'],
            ['rating', 'INTEGER DEFAULT 0'],
            ['is_verified', 'INTEGER DEFAULT 0'],
            ['show_name_in_community', 'INTEGER DEFAULT 1'],
            ['show_posts_in_feed', 'INTEGER DEFAULT 1'],
            ['hide_activity', 'INTEGER DEFAULT 0']
        ];

        for (const [name, definition] of alterColumns) {
            if (!existing.has(name)) {
                await this.#run(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
            }
        }

        const schemaSql = fs.readFileSync(
            path.join(__dirname, 'create_survey_database.sql'),
            'utf8'
        );
        await this.#exec(schemaSql);

        // Email сравнивается без учёта регистра: ставим уникальный индекс по lower(email).
        // Если в старой базе уже есть дубликаты, индекс не создаём, но проверка остаётся в коде.
        try {
            await this.#exec(
                'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))'
            );
        } catch (err) {
            console.warn('Не удалось создать уникальный индекс по email:', err.message);
        }

        // Активный слот специалиста уникален. Дубликаты, оставшиеся от старых запусков,
        // переводим в cancelled, чтобы уникальный индекс мог быть создан.
        await this.#exec(
            `UPDATE bookings
             SET status = 'cancelled'
             WHERE status != 'cancelled'
               AND id NOT IN (
                   SELECT MIN(id) FROM bookings
                   WHERE status != 'cancelled'
                   GROUP BY specialist_id, date, time
               )`
        );

        await this.#exec(
            `CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_slot
             ON bookings (specialist_id, date, time)
             WHERE status != 'cancelled'`
        );
    }

    // --- users ---
    createUser(fullName, phone, email, password, nickname, isAnonymous = 0, role = 'client') {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO users (full_name, phone, email, password, nickname, is_anonymous, role)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [fullName, phone, email, password, nickname, isAnonymous, role],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    getUserByEmail(email) {
        return new Promise((resolve, reject) => {
            this.#DB.get(
                'SELECT * FROM users WHERE LOWER(email) = LOWER(?)',
                [email],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    getUserByPhone(phone) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM users WHERE phone = ?', [phone], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    getUserById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    // --- mood_entries ---
    createMoodEntry(idUser, mood, comment) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'INSERT INTO mood_entries (id_user, mood, comment) VALUES (?, ?, ?)',
                [idUser, mood, comment],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    getMoodEntriesByUser(idUser) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                'SELECT * FROM mood_entries WHERE id_user = ? ORDER BY published_at DESC',
                [idUser],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    // --- specialists ---
    getAllSpecialists(filters = {}) {
        return new Promise((resolve, reject) => {
            let sql = 'SELECT * FROM specialists WHERE 1=1';
            const params = [];

            if (filters.specialization) {
                sql += ' AND specialization LIKE ?';
                params.push(`%${filters.specialization}%`);
            }

            if (filters.min_rating !== undefined && filters.min_rating !== null) {
                sql += ' AND rating >= ?';
                params.push(filters.min_rating);
            }

            if (filters.verified === 'true') {
                sql += ' AND is_verified = 1';
            }

            if (filters.search) {
                sql += ' AND full_name LIKE ?';
                params.push(`%${filters.search}%`);
            }

            sql += ' ORDER BY rating DESC';

            this.#DB.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    getSpecialistById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM specialists WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    createSpecialist(fullName, education, specialization, rating, isVerified = 0) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO specialists (full_name, education, specialization, rating, is_verified)
                 VALUES (?, ?, ?, ?, ?)`,
                [fullName, education, specialization, rating, isVerified],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }


    // --- guides ---
    getAllGuides() {
        return new Promise((resolve, reject) => {
            this.#DB.all('SELECT * FROM guides', (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    getGuideById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM guides WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    getChecklistsByGuide(idGuide) {
        return new Promise((resolve, reject) => {
            this.#DB.all('SELECT * FROM checklists WHERE id_guide = ?', [idGuide], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    getChecklistById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM checklists WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }


    // --- exercises ---
    getAllExercises() {
        return new Promise((resolve, reject) => {
            this.#DB.all('SELECT * FROM self_help_exercises', (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    getExerciseById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM self_help_exercises WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    getExercisesByType(type) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                'SELECT * FROM self_help_exercises WHERE exercise_type = ?',
                [type],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }


    // --- support_groups ---
    getAllGroups() {
        return new Promise((resolve, reject) => {
            this.#DB.all('SELECT * FROM support_groups', (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    getGroupById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM support_groups WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    // --- messages ---
    getMessagesByGroup(idGroup) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                `SELECT m.id, m.content, m.published_at,
                        u.nickname AS sender_nickname
                 FROM messages m
                 JOIN users u ON m.id_sender = u.id
                 WHERE m.id_group = ?
                 ORDER BY m.published_at ASC`,
                [idGroup],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    createMessage(idGroup, idSender, content) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'INSERT INTO messages (id_group, id_sender, content) VALUES (?, ?, ?)',
                [idGroup, idSender, content],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    getAllMessages({ groupId = null, limit = 100 } = {}) {
        return new Promise((resolve, reject) => {
            let sql = `SELECT m.id, m.id_group, g.title AS group_title,
                              m.id_sender, u.nickname AS sender_nickname,
                              m.content, m.published_at
                       FROM messages m
                       JOIN users u ON u.id = m.id_sender
                       JOIN support_groups g ON g.id = m.id_group`;
            const params = [];

            if (groupId) {
                sql += ' WHERE m.id_group = ?';
                params.push(groupId);
            }

            sql += ' ORDER BY m.published_at DESC, m.id DESC LIMIT ?';
            params.push(limit);

            this.#DB.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    getMessageById(id) {
        return this.#get('SELECT * FROM messages WHERE id = ?', [id]);
    }
    

    // --- comments ---
    getCommentsByMessage(idMessage) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                `SELECT c.id, c.content, c.published_at,
                        u.nickname AS sender_nickname
                 FROM comments c
                 JOIN users u ON c.id_sender = u.id
                 WHERE c.id_message = ?
                 ORDER BY c.published_at ASC`,
                [idMessage],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    createComment(idMessage, idSender, content) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'INSERT INTO comments (id_message, id_sender, content) VALUES (?, ?, ?)',
                [idMessage, idSender, content],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    // --- reactions ---
    getReactionsByMessage(idMessage) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                `SELECT r.id, r.reaction_type, r.published_at,
                        u.nickname AS sender_nickname
                 FROM reactions r
                 JOIN users u ON r.id_sender = u.id
                 WHERE r.id_message = ?
                 ORDER BY r.published_at ASC`,
                [idMessage],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    createReaction(idMessage, idSender, reactionType) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'INSERT INTO reactions (id_message, id_sender, reaction_type) VALUES (?, ?, ?)',
                [idMessage, idSender, reactionType],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }
    

    // --- appointments ---
    createAppointment(idUser, idSpecialist, date, format) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO appointments (id_user, id_specialist, date, format, status)
                 VALUES (?, ?, ?, ?, 'scheduled')`,
                [idUser, idSpecialist, date, format],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    getAppointmentsByUser(idUser) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                `SELECT a.id, a.date, a.format, a.status, a.created_at,
                        s.full_name AS specialist_name,
                        s.specialization AS specialist_specialization
                 FROM appointments a
                 JOIN specialists s ON a.id_specialist = s.id
                 WHERE a.id_user = ?
                 ORDER BY a.date DESC`,
                [idUser],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    getAppointmentById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM appointments WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    updateAppointment(id, date, format) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'UPDATE appointments SET date = ?, format = ? WHERE id = ?',
                [date, format, id],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    cancelAppointment(id) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `UPDATE appointments SET status = 'cancelled' WHERE id = ?`,
                [id],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }


    // --- checklist_progress ---
    getChecklistProgress(idUser, idChecklist) {
        return new Promise((resolve, reject) => {
            this.#DB.get(
                'SELECT * FROM checklist_progress WHERE id_user = ? AND id_checklist = ?',
                [idUser, idChecklist],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    getAllProgressByUser(idUser) {
        return new Promise((resolve, reject) => {
            this.#DB.all(
                `SELECT cp.id, cp.id_checklist, cp.is_completed, cp.completed_at,
                        c.title AS checklist_title,
                        c.category AS checklist_category
                 FROM checklist_progress cp
                 JOIN checklists c ON cp.id_checklist = c.id
                 WHERE cp.id_user = ?
                 ORDER BY cp.completed_at DESC`,
                [idUser],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    markChecklistCompleted(idUser, idChecklist) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO checklist_progress (id_user, id_checklist, is_completed, completed_at)
                 VALUES (?, ?, 1, CURRENT_TIMESTAMP)
                 ON CONFLICT (id_user, id_checklist)
                 DO UPDATE SET is_completed = 1, completed_at = CURRENT_TIMESTAMP`,
                [idUser, idChecklist],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID || this.changes);
                }
            );
        });
    }

    unmarkChecklistCompleted(idUser, idChecklist) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `UPDATE checklist_progress
                 SET is_completed = 0, completed_at = NULL
                 WHERE id_user = ? AND id_checklist = ?`,
                [idUser, idChecklist],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }


    // --- mood stats ---
    getMoodStats(idUser, period) {
        return new Promise((resolve, reject) => {
            let dateFilter = '';

            if (period === 'week') {
                dateFilter = "AND published_at >= datetime('now', '-7 days')";
            } else if (period === 'month') {
                dateFilter = "AND published_at >= datetime('now', '-30 days')";
            }

            // 1. Общее количество записей
            this.#DB.get(
                `SELECT COUNT(*) AS total FROM mood_entries
                 WHERE id_user = ? ${dateFilter}`,
                [idUser],
                (err, totalRow) => {
                    if (err) return reject(err);

                    // 2. Количество по каждой эмоции
                    this.#DB.all(
                        `SELECT mood, COUNT(*) AS count FROM mood_entries
                         WHERE id_user = ? ${dateFilter}
                         GROUP BY mood
                         ORDER BY count DESC`,
                        [idUser],
                        (err, byMood) => {
                            if (err) return reject(err);

                            // 3. Записи по дням
                            this.#DB.all(
                                `SELECT DATE(published_at) AS date, mood, comment
                                 FROM mood_entries
                                 WHERE id_user = ? ${dateFilter}
                                 ORDER BY published_at ASC`,
                                [idUser],
                                (err, byDay) => {
                                    if (err) return reject(err);

                                    resolve({
                                        period: period || 'all',
                                        total: totalRow.total,
                                        by_mood: byMood,
                                        entries: byDay
                                    });
                                }
                            );
                        }
                    );
                }
            );
        });
    }


    // --- profile & privacy ---
    getUserById(id) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    updateProfile(id, fullName, nickname) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'UPDATE users SET full_name = ?, nickname = ? WHERE id = ?',
                [fullName, nickname, id],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    updatePrivacy(id, isAnonymous, showName, showPosts, hideActivity) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `UPDATE users
                 SET is_anonymous = ?,
                     show_name_in_community = ?,
                     show_posts_in_feed = ?,
                     hide_activity = ?
                 WHERE id = ?`,
                [isAnonymous, showName, showPosts, hideActivity, id],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    // --- favorites ---
    addFavorite(idUser, itemType, itemId) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO favorites (id_user, item_type, item_id)
                 VALUES (?, ?, ?)
                 ON CONFLICT (id_user, item_type, item_id) DO NOTHING`,
                [idUser, itemType, itemId],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID || this.changes);
                }
            );
        });
    }

    removeFavorite(idUser, itemType, itemId) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                'DELETE FROM favorites WHERE id_user = ? AND item_type = ? AND item_id = ?',
                [idUser, itemType, itemId],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    getFavorites(idUser, itemType) {
        return new Promise((resolve, reject) => {
            let sql = 'SELECT * FROM favorites WHERE id_user = ?';
            const params = [idUser];

            if (itemType) {
                sql += ' AND item_type = ?';
                params.push(itemType);
            }

            sql += ' ORDER BY created_at DESC';

            this.#DB.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    // --- reports ---
    createReport(idMessage, idSender, reason, comment) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO reports (id_message, id_sender, reason, comment)
                 VALUES (?, ?, ?, ?)`,
                [idMessage, idSender, reason, comment || null],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    // ============================================
    // Новый проект: опросы, ответы, назначения, график, записи
    // ============================================

    // --- психологи и клиенты ---
    getPsychologists() {
        return this.#all(
            `SELECT id, full_name, nickname, email, specialization, rating, is_verified
             FROM users
             WHERE role = 'psychologist'
             ORDER BY rating DESC, id ASC`
        );
    }

    getClientsWithStats(psychologistId) {
        return this.#all(
            `SELECT u.id, u.full_name, u.nickname, u.email,
                    (SELECT COUNT(*) FROM survey_assignments a
                     JOIN surveys s ON s.id = a.survey_id
                     WHERE a.client_id = u.id AND s.psychologist_id = ?) AS assigned_count,
                    (SELECT COUNT(*) FROM responses r
                     JOIN surveys s2 ON s2.id = r.survey_id
                     WHERE r.client_id = u.id AND s2.psychologist_id = ?) AS completed_count
             FROM users u
             WHERE u.role = 'client'
               AND EXISTS (
                   SELECT 1 FROM survey_assignments a
                   JOIN surveys s ON s.id = a.survey_id
                   WHERE a.client_id = u.id AND s.psychologist_id = ?
               )
             ORDER BY u.id ASC`,
            [psychologistId, psychologistId, psychologistId]
        );
    }

    getAllClients() {
        return this.#all(
            `SELECT id, full_name, nickname, email
             FROM users
             WHERE role = 'client'
             ORDER BY id ASC`
        );
    }

    async updatePsychologistInfo(id, specialization, education, rating, isVerified) {
        const { changes } = await this.#run(
            `UPDATE users
             SET specialization = ?, education = ?, rating = ?, is_verified = ?
             WHERE id = ?`,
            [specialization, education, rating, isVerified ? 1 : 0, id]
        );
        return changes;
    }

    // --- surveys ---
    async createSurvey(psychologistId, title, description, linkCode, shuffleQuestions, questions = []) {
        const { lastID } = await this.#run(
            `INSERT INTO surveys (psychologist_id, title, description, link_code, shuffle_questions)
             VALUES (?, ?, ?, ?, ?)`,
            [psychologistId, title, description || null, linkCode, shuffleQuestions ? 1 : 0]
        );

        try {
            await this.#insertQuestions(lastID, questions);
        } catch (err) {
            await this.#run('DELETE FROM questions WHERE survey_id = ?', [lastID]);
            await this.#run('DELETE FROM surveys WHERE id = ?', [lastID]);
            throw err;
        }

        return lastID;
    }

    async #insertQuestions(surveyId, questions) {
        for (let index = 0; index < questions.length; index += 1) {
            const question = questions[index] || {};
            await this.#run(
                `INSERT INTO questions
                    (survey_id, type, text, options, is_required, order_index, min_value, max_value)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    surveyId,
                    question.type,
                    question.text,
                    question.options ? JSON.stringify(question.options) : null,
                    question.required ? 1 : 0,
                    index,
                    question.min === undefined ? null : question.min,
                    question.max === undefined ? null : question.max
                ]
            );
        }
    }

    getSurveyById(id) {
        return this.#get('SELECT * FROM surveys WHERE id = ?', [id]);
    }

    getSurveyByCode(linkCode) {
        return this.#get(
            `SELECT * FROM surveys
             WHERE link_code = ? AND is_active = 1 AND is_archived = 0`,
            [linkCode]
        );
    }

    getSurveyByLinkCode(linkCode) {
        return this.#get('SELECT * FROM surveys WHERE link_code = ?', [linkCode]);
    }

    getSurveysByPsychologist(psychologistId) {
        return this.#all(
            `SELECT s.*,
                    (SELECT COUNT(*) FROM responses r WHERE r.survey_id = s.id) AS response_count
             FROM surveys s
             WHERE s.psychologist_id = ?
             ORDER BY s.is_archived ASC, s.created_at DESC, s.id DESC`,
            [psychologistId]
        );
    }

    getQuestionsBySurvey(surveyId) {
        return this.#all(
            `SELECT * FROM questions
             WHERE survey_id = ?
             ORDER BY order_index ASC, id ASC`,
            [surveyId]
        );
    }

    async updateSurvey(id, fields) {
        const columnMap = {
            title: 'title',
            description: 'description',
            linkCode: 'link_code',
            shuffleQuestions: 'shuffle_questions',
            isActive: 'is_active',
            isArchived: 'is_archived'
        };

        const sets = [];
        const params = [];

        for (const [key, column] of Object.entries(columnMap)) {
            if (fields[key] === undefined) continue;
            let value = fields[key];
            if (key === 'shuffleQuestions' || key === 'isActive' || key === 'isArchived') {
                value = value ? 1 : 0;
            }
            sets.push(`${column} = ?`);
            params.push(value);
        }

        if (sets.length === 0) return 0;

        sets.push('updated_at = CURRENT_TIMESTAMP');
        params.push(id);

        const { changes } = await this.#run(
            `UPDATE surveys SET ${sets.join(', ')} WHERE id = ?`,
            params
        );

        return changes;
    }

    async replaceQuestions(surveyId, questions) {
        await this.#run('DELETE FROM questions WHERE survey_id = ?', [surveyId]);
        await this.#insertQuestions(surveyId, questions);
    }

    async countResponsesBySurvey(surveyId) {
        const row = await this.#get(
            'SELECT COUNT(*) AS total FROM responses WHERE survey_id = ?',
            [surveyId]
        );
        return row ? row.total : 0;
    }

    async deleteSurvey(id) {
        await this.#run('DELETE FROM survey_assignments WHERE survey_id = ?', [id]);
        await this.#run('DELETE FROM questions WHERE survey_id = ?', [id]);
        const { changes } = await this.#run('DELETE FROM surveys WHERE id = ?', [id]);
        return changes;
    }

    // --- assignments ---
    getAssignmentsBySurvey(surveyId) {
        return this.#all(
            'SELECT client_id FROM survey_assignments WHERE survey_id = ? ORDER BY client_id ASC',
            [surveyId]
        );
    }

    async setAssignments(surveyId, clientIds) {
        await this.#run('DELETE FROM survey_assignments WHERE survey_id = ?', [surveyId]);
        for (const clientId of clientIds) {
            await this.#run(
                'INSERT OR IGNORE INTO survey_assignments (survey_id, client_id) VALUES (?, ?)',
                [surveyId, clientId]
            );
        }
    }

    getAssignedSurveys(clientId) {
        return this.#all(
            `SELECT s.*,
                    (SELECT COUNT(*) FROM responses r
                     WHERE r.survey_id = s.id AND r.client_id = ?) AS completed_count,
                    (SELECT MAX(r2.submitted_at) FROM responses r2
                     WHERE r2.survey_id = s.id AND r2.client_id = ?) AS completed_at
             FROM surveys s
             JOIN survey_assignments a ON a.survey_id = s.id
             WHERE a.client_id = ? AND s.is_active = 1 AND s.is_archived = 0
             ORDER BY s.created_at DESC, s.id DESC`,
            [clientId, clientId, clientId]
        );
    }

    // --- responses ---
    async createResponse(surveyId, clientId, clientName, answers) {
        const { lastID } = await this.#run(
            `INSERT INTO responses (survey_id, client_id, client_name, answers)
             VALUES (?, ?, ?, ?)`,
            [surveyId, clientId, clientName, JSON.stringify(answers || {})]
        );
        return lastID;
    }

    async getResponsesBySurvey(surveyId) {
        const rows = await this.#all(
            `SELECT * FROM responses
             WHERE survey_id = ?
             ORDER BY submitted_at DESC, id DESC`,
            [surveyId]
        );
        return rows.map(row => this.#mapResponse(row));
    }

    async getResponsesByPsychologist(psychologistId) {
        const rows = await this.#all(
            `SELECT r.*, s.title AS survey_title
             FROM responses r
             JOIN surveys s ON s.id = r.survey_id
             WHERE s.psychologist_id = ?
             ORDER BY r.submitted_at DESC, r.id DESC`,
            [psychologistId]
        );
        return rows.map(row => this.#mapResponse(row));
    }

    async getResponsesByClient(clientId) {
        const rows = await this.#all(
            `SELECT r.*, s.title AS survey_title
             FROM responses r
             JOIN surveys s ON s.id = r.survey_id
             WHERE r.client_id = ?
             ORDER BY r.submitted_at DESC, r.id DESC`,
            [clientId]
        );
        return rows.map(row => this.#mapResponse(row));
    }

    // --- schedules ---
    getSchedule(userId) {
        return this.#get('SELECT * FROM schedules WHERE user_id = ?', [userId]);
    }

    async saveSchedule(userId, workDays, startHour, endHour, slotMinutes) {
        await this.#run(
            `INSERT INTO schedules (user_id, work_days, start_hour, end_hour, slot_minutes, updated_at)
             VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id) DO UPDATE SET
                 work_days = excluded.work_days,
                 start_hour = excluded.start_hour,
                 end_hour = excluded.end_hour,
                 slot_minutes = excluded.slot_minutes,
                 updated_at = CURRENT_TIMESTAMP`,
            [userId, JSON.stringify(workDays), startHour, endHour, slotMinutes]
        );
    }

    // --- bookings ---
    async createBooking(data) {
        // Атомарное резервирование слота: вставка выполняется только если
        // активной записи на это время ещё нет. Уникальный индекс ниже — вторая линия защиты.
        const { lastID, changes } = await this.#run(
            `INSERT INTO bookings
                (specialist_id, client_id, client_name, specialist_name, date, time, format, created_by)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?
             WHERE NOT EXISTS (
                 SELECT 1 FROM bookings
                 WHERE specialist_id = ? AND date = ? AND time = ? AND status != 'cancelled'
             )`,
            [
                data.specialistId,
                data.clientId,
                data.clientName,
                data.specialistName,
                data.date,
                data.time,
                data.format,
                data.createdBy,
                data.specialistId,
                data.date,
                data.time
            ]
        );
        return changes ? lastID : null;
    }

    getBookingById(id) {
        return this.#get('SELECT * FROM bookings WHERE id = ?', [id]);
    }

    getBookingsForUser(userId, role) {
        if (role === 'psychologist') {
            return this.#all(
                `SELECT * FROM bookings
                 WHERE specialist_id = ? OR created_by = ?
                 ORDER BY date ASC, time ASC, id ASC`,
                [userId, userId]
            );
        }

        return this.#all(
            `SELECT * FROM bookings
             WHERE client_id = ?
             ORDER BY date ASC, time ASC, id ASC`,
            [userId]
        );
    }

    getBusyBookings(specialistId) {
        return this.#all(
            `SELECT date, time FROM bookings
             WHERE specialist_id = ? AND status != 'cancelled'
             ORDER BY date ASC, time ASC`,
            [specialistId]
        );
    }

    async updateBooking(id, date, time) {
        const { changes } = await this.#run(
            'UPDATE bookings SET date = ?, time = ? WHERE id = ?',
            [date, time, id]
        );
        return changes;
    }

    async cancelBooking(id) {
        const { changes } = await this.#run(
            `UPDATE bookings SET status = 'cancelled' WHERE id = ?`,
            [id]
        );
        return changes;
    }

    findBookingConflict(specialistId, date, time, excludeId = null) {
        let sql = `SELECT id FROM bookings
                   WHERE specialist_id = ? AND date = ? AND time = ? AND status != 'cancelled'`;
        const params = [specialistId, date, time];

        if (excludeId) {
            sql += ' AND id != ?';
            params.push(excludeId);
        }

        return this.#get(sql, params);
    }

    // --- checklists with progress ---
    getChecklistsWithProgress(userId) {
        return this.#all(
            `SELECT c.id, c.title, c.category,
                    COALESCE(cp.is_completed, 0) AS is_completed,
                    cp.completed_at
             FROM checklists c
             LEFT JOIN checklist_progress cp
                 ON cp.id_checklist = c.id AND cp.id_user = ?
             ORDER BY c.id ASC`,
            [userId]
        );
    }
}

module.exports = DataStorage;
