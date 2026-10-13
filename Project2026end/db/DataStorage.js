const sqlite3 = require('sqlite3');

class DataStorage {
    #connectionDB = '';
    #DB = null;

    constructor(connection) {
        this.#connectionDB = connection;
        this.#DB = this.#connectToDB();
    }

    #connectToDB() {
        return new sqlite3.Database(this.#connectionDB, (err) => {
            if (err) console.error('Ошибка при открытии БД:', err.message);
            else console.log('Подключение к SQLite установлено.');
        });
    }

    // --- users ---
    createUser(fullName, phone, email, password, nickname, isAnonymous = 0) {
        return new Promise((resolve, reject) => {
            this.#DB.run(
                `INSERT INTO users (full_name, phone, email, password, nickname, is_anonymous)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [fullName, phone, email, password, nickname, isAnonymous],
                function (err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
    }

    getUserByEmail(email) {
        return new Promise((resolve, reject) => {
            this.#DB.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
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

            if (filters.min_rating) {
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
}

module.exports = DataStorage;