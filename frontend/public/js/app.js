// js/app.js — Календарь, график работы, слоты, перенос записи и доступность

(function () {
    const MONTH_NAMES = [
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
    ];
    const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

    const now = new Date();
    let viewYear = now.getFullYear();
    let viewMonth = now.getMonth();
    let reschedulingId = null;

    function getSpecialists() {
        if (window.PsyAPI) return PsyAPI.getSpecialists();
        return [];
    }

    function populateSpecializationFilter() {
        const filterSelect = document.getElementById('specialist-filter-spec');
        if (!filterSelect) return;

        const specs = Array.from(new Set(getSpecialists().map(s => s.specialization).filter(Boolean)));
        filterSelect.innerHTML = '<option value="all">Все направления</option>';
        specs.forEach(sp => {
            const opt = document.createElement('option');
            opt.value = sp;
            opt.textContent = sp;
            filterSelect.appendChild(opt);
        });
    }

    function populateSpecialistsSelect() {
        const select = document.getElementById('booking-specialist');
        if (!select) return;

        const specFilter = document.getElementById('specialist-filter-spec')?.value || 'all';
        const sortBy = document.getElementById('specialist-sort')?.value || 'rating';

        let specialists = getSpecialists();
        if (specFilter !== 'all') {
            specialists = specialists.filter(s => s.specialization === specFilter);
        }

        if (sortBy === 'name') {
            specialists.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        } else {
            specialists.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        }

        const prevValue = select.value;
        select.innerHTML = '';

        if (specialists.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'Нет специалистов по фильтру';
            select.appendChild(opt);
            return;
        }

        specialists.forEach(spec => {
            const option = document.createElement('option');
            option.value = String(spec.id);
            option.textContent = spec.specialization
                ? `${spec.name} — ${spec.specialization}`
                : spec.name;
            select.appendChild(option);
        });

        if (prevValue && specialists.some(s => String(s.id) === prevValue)) {
            select.value = prevValue;
        }
    }

    function getAppointments() {
        const stored = window.PsyAPI ? PsyAPI.getAppointments() : JSON.parse(localStorage.getItem('appointments') || 'null');
        if (stored) return stored;

        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const initial = [
            {
                id: 1,
                clientName: 'Иванов Иван (пример)',
                specialistId: 2,
                specialistName: 'Петрова Анна Сергеевна',
                date: todayStr,
                time: '11:00',
                format: 'Онлайн',
                status: 'scheduled'
            }
        ];
        saveAppointments(initial);
        return initial;
    }

    function saveAppointments(list) {
        if (window.PsyAPI) {
            PsyAPI.saveAppointments(list);
        } else {
            localStorage.setItem('appointments', JSON.stringify(list));
        }
    }

    function generateTimeSlots(startHour, endHour, slotMinutes) {
        const [sh, sm] = startHour.split(':').map(Number);
        const [eh, em] = endHour.split(':').map(Number);
        let current = sh * 60 + sm;
        const end = eh * 60 + em;
        const slots = [];

        while (current + slotMinutes <= end) {
            const hh = String(Math.floor(current / 60)).padStart(2, '0');
            const mm = String(current % 60).padStart(2, '0');
            slots.push(`${hh}:${mm}`);
            current += slotMinutes;
        }
        return slots;
    }

    function updateDaySlotsInfo() {
        const infoEl = document.getElementById('day-slots-info');
        const dateInput = document.getElementById('booking-date');
        const timeEl = document.getElementById('booking-time');
        if (!dateInput || !dateInput.value) return;

        const date = dateInput.value;
        const specSelect = document.getElementById('booking-specialist');
        const specialistId = specSelect && specSelect.value ? Number(specSelect.value) : null;

        const busy = getAppointments().filter(a => {
            if (a.status === 'cancelled' || a.date !== date) return false;
            if (specialistId && a.specialistId) return a.specialistId === specialistId;
            return true;
        });

        const busySet = new Set(busy.map(b => b.time));
        const formatted = new Date(date + 'T00:00:00').toLocaleDateString('ru-RU');

        // Если #booking-time это <select> (кабинет клиента) — формируем слоты по графику
        if (timeEl && timeEl.tagName === 'SELECT') {
            const schedule = window.PsyAPI && specialistId
                ? PsyAPI.getSchedule(specialistId)
                : { workDays: [1, 2, 3, 4, 5], startHour: '09:00', endHour: '18:00', slotMinutes: 60 };

            const weekday = new Date(date + 'T00:00:00').getDay();
            const isWorkingDay = schedule.workDays.includes(weekday);

            timeEl.innerHTML = '';

            if (!isWorkingDay) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'Выходной день у специалиста';
                timeEl.appendChild(opt);
                timeEl.disabled = true;
                if (infoEl) {
                    infoEl.className = 'day-slots-info busy';
                    infoEl.textContent = `${formatted} — у специалиста выходной`;
                }
                return;
            }

            const allSlots = generateTimeSlots(schedule.startHour, schedule.endHour, Number(schedule.slotMinutes) || 60);
            const freeSlots = allSlots.filter(t => !busySet.has(t));

            if (freeSlots.length === 0) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'Нет свободных слотов';
                timeEl.appendChild(opt);
                timeEl.disabled = true;
            } else {
                timeEl.disabled = false;
                freeSlots.forEach(slot => {
                    const opt = document.createElement('option');
                    opt.value = slot;
                    opt.textContent = slot;
                    timeEl.appendChild(opt);
                });
            }
        }

        if (infoEl) {
            if (busy.length === 0) {
                infoEl.className = 'day-slots-info';
                infoEl.textContent = `На ${formatted} свободное время доступно`;
            } else {
                const times = busy.map(b => b.time).sort().join(', ');
                infoEl.className = 'day-slots-info busy';
                infoEl.textContent = `Занято на ${formatted}: ${times}`;
            }
        }
    }

    function renderCalendar() {
        const calendarEl = document.getElementById('calendar-container');
        if (!calendarEl || typeof Booking_calendars !== 'function') return;

        const label = document.getElementById('cal-current-label');
        if (label) {
            label.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
        }

        const appointments = getAppointments()
            .filter(a => a.status !== 'cancelled')
            .sort((a, b) => a.date.localeCompare(b.date));

        const bookedDates = appointments.map(a => ({
            date_start: a.date,
            date_end: a.date
        }));

        calendarEl.innerHTML = '';
        Booking_calendars(calendarEl, {
            year: viewYear,
            names_months: MONTH_NAMES,
            names_days: DAY_NAMES,
            booked_dates: bookedDates,
            months_range: [viewMonth, viewMonth]
        });

        const dateInput = document.getElementById('booking-date');
        const selectedDate = dateInput ? dateInput.value : '';

        calendarEl.querySelectorAll('.BC-day:not(.BC-day_left)').forEach(cell => {
            const day = String(parseInt(cell.textContent, 10)).padStart(2, '0');
            const month = String(viewMonth + 1).padStart(2, '0');
            const cellDate = `${viewYear}-${month}-${day}`;

            if (selectedDate === cellDate) {
                cell.classList.add('BC-selected');
            }

            cell.addEventListener('click', () => {
                if (dateInput) {
                    dateInput.value = cellDate;
                }
                calendarEl.querySelectorAll('.BC-day').forEach(c => c.classList.remove('BC-selected'));
                cell.classList.add('BC-selected');
                updateDaySlotsInfo();
            });
        });

        updateDaySlotsInfo();
    }

    function openRescheduleModal(id) {
        const item = getAppointments().find(a => a.id === id);
        if (!item) return;

        reschedulingId = id;
        const modal = document.getElementById('reschedule-modal');
        const dateEl = document.getElementById('reschedule-date');
        const timeEl = document.getElementById('reschedule-time');

        if (dateEl) dateEl.value = item.date;
        if (timeEl) timeEl.value = item.time;
        if (modal) modal.style.display = 'flex';
    }

    function closeRescheduleModal() {
        const modal = document.getElementById('reschedule-modal');
        if (modal) modal.style.display = 'none';
        reschedulingId = null;
    }

    function renderAppointmentsList() {
        const listEl = document.getElementById('appointments-list');
        if (!listEl) return;

        const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        let appointments = getAppointments();

        if (currentUser && currentUser.role === 'client') {
            appointments = appointments.filter(
                a => a.clientId === currentUser.id || a.clientName === currentUser.name
            );
        }

        appointments.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

        if (appointments.length === 0) {
            listEl.innerHTML = '<p class="empty-state">Записей пока нет</p>';
            return;
        }

        listEl.innerHTML = '';
        appointments.forEach(item => {
            const row = document.createElement('div');
            row.className = 'appointment-item' + (item.status === 'cancelled' ? ' cancelled' : '');

            const formattedDate = new Date(item.date + 'T00:00:00').toLocaleDateString('ru-RU');
            const statusText = item.status === 'cancelled' ? ' (отменена)' : '';

            row.innerHTML = `
                <div>
                    <strong>${item.clientName || 'Консультация'}${statusText}</strong>
                    <div class="appointment-meta">📅 ${formattedDate} в ${item.time} • ${item.format}</div>
                    ${item.specialistName ? `<div class="appointment-meta">👨‍⚕️ Специалист: ${item.specialistName}</div>` : ''}
                </div>
                ${item.status !== 'cancelled'
                    ? `<div class="appointment-actions">
                        <button type="button" class="btn-reschedule-booking" data-id="${item.id}">Перенести</button>
                        <button type="button" class="btn-cancel-booking" data-id="${item.id}">Отменить</button>
                       </div>`
                    : ''}
            `;

            listEl.appendChild(row);
        });

        listEl.querySelectorAll('.btn-reschedule-booking').forEach(btn => {
            btn.addEventListener('click', () => openRescheduleModal(Number(btn.dataset.id)));
        });

        listEl.querySelectorAll('.btn-cancel-booking').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = Number(btn.dataset.id);
                const updated = getAppointments().map(a =>
                    a.id === id ? { ...a, status: 'cancelled' } : a
                );
                saveAppointments(updated);
                renderCalendar();
                renderAppointmentsList();
                if (typeof showToast === 'function') {
                    showToast('Запись отменена', 'info');
                }
            });
        });
    }

    function initScheduleForm() {
        const form = document.getElementById('schedule-form');
        if (!form || !window.PsyAPI) return;

        const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        if (!currentUser) return;

        const saved = PsyAPI.getSchedule(currentUser.id);
        form.querySelectorAll('#schedule-days input[type="checkbox"]').forEach(cb => {
            cb.checked = saved.workDays.includes(Number(cb.value));
        });
        document.getElementById('sched-start').value = saved.startHour;
        document.getElementById('sched-end').value = saved.endHour;
        document.getElementById('sched-slot').value = String(saved.slotMinutes);

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const workDays = Array.from(form.querySelectorAll('#schedule-days input:checked')).map(cb => Number(cb.value));
            const startHour = document.getElementById('sched-start').value;
            const endHour = document.getElementById('sched-end').value;
            const slotMinutes = Number(document.getElementById('sched-slot').value);

            PsyAPI.saveSchedule(currentUser.id, { workDays, startHour, endHour, slotMinutes });
            if (typeof showToast === 'function') {
                showToast('График приёма сохранён', 'success');
            }
        });
    }

    const BRAILLE_MAP = {
        'а': '⠁', 'б': '⠃', 'в': '⠺', 'г': '⠛', 'д': '⠙', 'е': '⠑', 'ё': '⠡', 'ж': '⠚', 'з': '⠵',
        'и': '⠊', 'й': '⠯', 'к': '⠅', 'л': '⠇', 'м': '⠍', 'н': '⠝', 'о': '⠕', 'п': '⠏', 'р': '⠗',
        'с': '⠎', 'т': '⠞', 'у': '⠥', 'ф': '⠋', 'х': '⠓', 'ц': '⠉', 'ч': '⠟', 'ш': '⠱', 'щ': '⠭',
        'ъ': '⠷', 'ы': '⠮', 'ь': '⠾', 'э': '⠪', 'ю': '⠳', 'я': '⠫',
        'a': '⠁', 'b': '⠃', 'c': '⠉', 'd': '⠙', 'e': '⠑', 'f': '⠋', 'g': '⠛', 'h': '⠓', 'i': '⠊',
        'j': '⠚', 'k': '⠅', 'l': '⠇', 'm': '⠍', 'n': '⠝', 'o': '⠕', 'p': '⠏', 'q': '⠟', 'r': '⠗',
        's': '⠎', 't': '⠞', 'u': '⠥', 'v': '⠧', 'w': '⠺', 'x': '⠭', 'y': '⠽', 'z': '⠵',
        '0': '⠚', '1': '⠁', '2': '⠃', '3': '⠉', '4': '⠙', '5': '⠑', '6': '⠋', '7': '⠛', '8': '⠓', '9': '⠊',
        '.': '⠲', ',': '⠂', '!': '⠖', '?': '⠦', '-': '⠤', ':': '⠒', ';': '⠆'
    };

    const originalTextNodes = new WeakMap();
    let isBrailleActive = false;

    function toBraille(str) {
        return Array.from(str).map(ch => {
            const lower = ch.toLowerCase();
            return BRAILLE_MAP[lower] || (ch === ' ' ? '⠀' : ch);
        }).join('');
    }

    function toggleBrailleMode(forceState) {
        isBrailleActive = typeof forceState === 'boolean' ? forceState : !isBrailleActive;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            const parentTag = node.parentElement ? node.parentElement.tagName : '';
            if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue;
            if (node.parentElement && node.parentElement.classList.contains('btn-braille-secret')) continue;
            if (!node.nodeValue || !node.nodeValue.trim()) continue;

            if (isBrailleActive) {
                if (!originalTextNodes.has(node)) {
                    originalTextNodes.set(node, node.nodeValue);
                }
                node.nodeValue = toBraille(originalTextNodes.get(node));
            } else if (originalTextNodes.has(node)) {
                node.nodeValue = originalTextNodes.get(node);
            }
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const accessBtn = document.querySelector('.btn-accessibility');
        if (accessBtn) {
            let isLargeFont = localStorage.getItem('largeFont') === 'true';
            if (isLargeFont) {
                document.body.classList.add('large-font');
                accessBtn.textContent = '👁️ Обычный шрифт';
            } else {
                accessBtn.textContent = '👁️ Шрифт для слабовидящих';
            }

            accessBtn.addEventListener('click', () => {
                isLargeFont = !isLargeFont;
                document.body.classList.toggle('large-font', isLargeFont);
                localStorage.setItem('largeFont', String(isLargeFont));
                accessBtn.textContent = isLargeFont ? '👁️ Обычный шрифт' : '👁️ Шрифт для слабовидящих';
            });
        }

        const brailleBtn = document.querySelector('.btn-braille-secret');
        if (brailleBtn) {
            brailleBtn.addEventListener('click', () => {
                toggleBrailleMode();
                brailleBtn.classList.toggle('active', isBrailleActive);
            });
        }

        const prevBtn = document.getElementById('cal-prev-month');
        const nextBtn = document.getElementById('cal-next-month');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                viewMonth -= 1;
                if (viewMonth < 0) {
                    viewMonth = 11;
                    viewYear -= 1;
                }
                renderCalendar();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                viewMonth += 1;
                if (viewMonth > 11) {
                    viewMonth = 0;
                    viewYear += 1;
                }
                renderCalendar();
            });
        }

        const bookingForm = document.getElementById('booking-form');
        const dateInput = document.getElementById('booking-date');
        const specSelect = document.getElementById('booking-specialist');
        const specFilter = document.getElementById('specialist-filter-spec');
        const specSort = document.getElementById('specialist-sort');

        if (dateInput && !dateInput.value) {
            dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        }
        if (dateInput) {
            dateInput.addEventListener('change', renderCalendar);
        }
        if (specSelect) {
            specSelect.addEventListener('change', updateDaySlotsInfo);
        }
        if (specFilter) {
            specFilter.addEventListener('change', () => {
                populateSpecialistsSelect();
                updateDaySlotsInfo();
            });
        }
        if (specSort) {
            specSort.addEventListener('change', () => {
                populateSpecialistsSelect();
                updateDaySlotsInfo();
            });
        }

        if (bookingForm) {
            bookingForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
                const clientInput = document.getElementById('booking-client');
                const clientName = clientInput
                    ? clientInput.value.trim()
                    : (currentUser ? currentUser.name : 'Клиент');
                const date = document.getElementById('booking-date').value;
                const time = document.getElementById('booking-time').value;
                const format = document.getElementById('booking-format').value;
                let specialistId = null;
                let specialistName = currentUser && currentUser.role === 'psychologist'
                    ? currentUser.name
                    : null;

                if (specSelect && specSelect.value) {
                    specialistId = Number(specSelect.value);
                    const matched = getSpecialists().find(s => s.id === specialistId);
                    specialistName = matched ? matched.name : specSelect.options[specSelect.selectedIndex]?.textContent;
                }

                if (!date || !time || !clientName) {
                    if (typeof showToast === 'function') {
                        showToast('Выберите свободное время и дату', 'warning');
                    }
                    return;
                }

                const appointments = getAppointments();
                const conflict = appointments.some(a =>
                    a.status !== 'cancelled' &&
                    a.date === date &&
                    a.time === time &&
                    (!specialistId || !a.specialistId || a.specialistId === specialistId)
                );

                if (conflict) {
                    if (typeof showToast === 'function') {
                        showToast('Это время уже занято, выберите другое', 'warning');
                    }
                    return;
                }

                appointments.push({
                    id: Date.now(),
                    clientId: currentUser && currentUser.role === 'client' ? currentUser.id : null,
                    clientName,
                    specialistId,
                    specialistName,
                    date,
                    time,
                    format,
                    status: 'scheduled',
                    createdAt: new Date().toISOString()
                });

                saveAppointments(appointments);
                if (clientInput) clientInput.value = '';
                renderCalendar();
                renderAppointmentsList();
                if (typeof showToast === 'function') {
                    showToast('Запись успешно создана', 'success');
                }
            });
        }

        const rescheduleCancel = document.getElementById('reschedule-cancel');
        const rescheduleForm = document.getElementById('reschedule-form');

        if (rescheduleCancel) {
            rescheduleCancel.addEventListener('click', closeRescheduleModal);
        }

        if (rescheduleForm) {
            rescheduleForm.addEventListener('submit', (e) => {
                e.preventDefault();
                if (!reschedulingId) return;

                const newDate = document.getElementById('reschedule-date').value;
                const newTime = document.getElementById('reschedule-time').value;
                if (!newDate || !newTime) return;

                const updated = getAppointments().map(a =>
                    a.id === reschedulingId ? { ...a, date: newDate, time: newTime } : a
                );
                saveAppointments(updated);
                closeRescheduleModal();
                renderCalendar();
                renderAppointmentsList();
                if (typeof showToast === 'function') {
                    showToast('Запись перенесена', 'success');
                }
            });
        }

        populateSpecializationFilter();
        populateSpecialistsSelect();
        initScheduleForm();
        renderCalendar();
        renderAppointmentsList();
    });
})();
