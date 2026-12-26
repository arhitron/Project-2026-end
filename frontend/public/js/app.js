// js/app.js — Календарь, график работы, слоты, перенос записи и доступность

(function () {
    const MONTH_NAMES = [
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
    ];
    const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

    const DEFAULT_SCHEDULE = {
        workDays: [1, 2, 3, 4, 5],
        startHour: '09:00',
        endHour: '18:00',
        slotMinutes: 60
    };

    const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
    const now = new Date();
    let viewYear = now.getFullYear();
    let viewMonth = now.getMonth();
    let reschedulingId = null;

    let specialists = [];
    let appointments = [];
    let busySlots = [];
    let busySpecialistId = null;
    const scheduleCache = new Map();

    async function loadSpecialists() {
        if (!window.PsyAPI) {
            specialists = [];
            return;
        }
        try {
            specialists = await PsyAPI.getSpecialists();
        } catch {
            specialists = [];
        }
    }

    function getSpecialists() {
        return specialists;
    }

    async function loadAppointments() {
        try {
            appointments = await PsyAPI.getBookings();
        } catch {
            appointments = [];
        }
    }

    function getAppointments() {
        return appointments;
    }

    function selectedSpecialistId() {
        const select = document.getElementById('booking-specialist');
        if (select && select.value) return Number(select.value);
        if (currentUser && currentUser.role === 'psychologist') return currentUser.id;
        return null;
    }

    async function loadBusySlots(specialistId, force = false) {
        if (!specialistId) {
            busySlots = [];
            busySpecialistId = null;
            return;
        }
        if (!force && busySpecialistId === specialistId) return;

        try {
            busySlots = await PsyAPI.getBusySlots(specialistId);
            busySpecialistId = specialistId;
        } catch {
            busySlots = [];
            busySpecialistId = specialistId;
        }
    }

    async function loadScheduleFor(userId) {
        if (!userId) return { ...DEFAULT_SCHEDULE };
        if (scheduleCache.has(userId)) return scheduleCache.get(userId);

        try {
            const schedule = await PsyAPI.getSchedule(userId);
            scheduleCache.set(userId, schedule);
            return schedule;
        } catch {
            return { ...DEFAULT_SCHEDULE };
        }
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

        let list = getSpecialists();
        if (specFilter !== 'all') {
            list = list.filter(s => s.specialization === specFilter);
        }

        if (sortBy === 'name') {
            list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        } else {
            list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        }

        const prevValue = select.value;
        select.innerHTML = '';

        if (list.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'Нет специалистов по фильтру';
            select.appendChild(opt);
            return;
        }

        list.forEach(spec => {
            const option = document.createElement('option');
            option.value = String(spec.id);
            option.textContent = spec.specialization
                ? `${spec.name} — ${spec.specialization}`
                : spec.name;
            select.appendChild(option);
        });

        if (prevValue && list.some(s => String(s.id) === prevValue)) {
            select.value = prevValue;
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

    async function updateDaySlotsInfo() {
        const infoEl = document.getElementById('day-slots-info');
        const dateInput = document.getElementById('booking-date');
        const timeEl = document.getElementById('booking-time');
        if (!dateInput || !dateInput.value) return;

        const date = dateInput.value;
        const specialistId = selectedSpecialistId();

        await loadBusySlots(specialistId);

        const busy = busySlots.filter(item => item.date === date);

        const busySet = new Set(busy.map(b => b.time));
        const formatted = new Date(date + 'T00:00:00').toLocaleDateString('ru-RU');

        // Если #booking-time это <select> (кабинет клиента) — формируем слоты по графику
        if (timeEl && timeEl.tagName === 'SELECT') {
            const schedule = specialistId
                ? await loadScheduleFor(specialistId)
                : { ...DEFAULT_SCHEDULE };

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

    async function renderCalendar() {
        const calendarEl = document.getElementById('calendar-container');
        if (!calendarEl || typeof Booking_calendars !== 'function') return;

        const label = document.getElementById('cal-current-label');
        if (label) {
            label.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
        }

        await loadBusySlots(selectedSpecialistId());

        const bookedDates = busySlots
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(item => ({ date_start: item.date, date_end: item.date }));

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

        let list = getAppointments();

        if (currentUser && currentUser.role === 'client') {
            list = list.filter(
                a => a.clientId === currentUser.id || a.clientName === currentUser.name
            );
        }

        list = list.slice().sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

        if (list.length === 0) {
            listEl.innerHTML = '<p class="empty-state">Записей пока нет</p>';
            return;
        }

        listEl.innerHTML = '';
        list.forEach(item => {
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
            btn.addEventListener('click', async () => {
                const id = Number(btn.dataset.id);
                try {
                    await PsyAPI.cancelBooking(id);
                    await refreshViews();
                    if (typeof showToast === 'function') {
                        showToast('Запись отменена', 'info');
                    }
                } catch (err) {
                    if (typeof showToast === 'function') {
                        showToast(err.message || 'Не удалось отменить запись', 'warning');
                    }
                }
            });
        });
    }

    async function refreshViews() {
        await loadAppointments();
        await loadBusySlots(selectedSpecialistId(), true);
        scheduleCache.clear();
        await renderCalendar();
        renderAppointmentsList();
    }

    async function initScheduleForm() {
        const form = document.getElementById('schedule-form');
        if (!form || !window.PsyAPI) return;

        if (!currentUser) return;

        let saved = { ...DEFAULT_SCHEDULE, workDays: [...DEFAULT_SCHEDULE.workDays] };
        try {
            saved = await PsyAPI.getSchedule(currentUser.id);
        } catch {
            saved = { ...DEFAULT_SCHEDULE, workDays: [...DEFAULT_SCHEDULE.workDays] };
        }

        form.querySelectorAll('#schedule-days input[type="checkbox"]').forEach(cb => {
            cb.checked = saved.workDays.includes(Number(cb.value));
        });
        document.getElementById('sched-start').value = saved.startHour;
        document.getElementById('sched-end').value = saved.endHour;
        document.getElementById('sched-slot').value = String(saved.slotMinutes);

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const workDays = Array.from(form.querySelectorAll('#schedule-days input:checked')).map(cb => Number(cb.value));
            const startHour = document.getElementById('sched-start').value;
            const endHour = document.getElementById('sched-end').value;
            const slotMinutes = Number(document.getElementById('sched-slot').value);

            try {
                await PsyAPI.saveSchedule({ workDays, startHour, endHour, slotMinutes });
                scheduleCache.delete(currentUser.id);
                await loadBusySlots(selectedSpecialistId(), true);
                await renderCalendar();
                if (typeof showToast === 'function') {
                    showToast('График приёма сохранён', 'success');
                }
            } catch (err) {
                if (typeof showToast === 'function') {
                    showToast(err.message || 'Не удалось сохранить график', 'warning');
                }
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

    document.addEventListener('DOMContentLoaded', async () => {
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
            prevBtn.addEventListener('click', async () => {
                viewMonth -= 1;
                if (viewMonth < 0) {
                    viewMonth = 11;
                    viewYear -= 1;
                }
                await renderCalendar();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', async () => {
                viewMonth += 1;
                if (viewMonth > 11) {
                    viewMonth = 0;
                    viewYear += 1;
                }
                await renderCalendar();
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
            dateInput.addEventListener('change', () => renderCalendar());
        }
        if (specSelect) {
            specSelect.addEventListener('change', async () => {
                busySpecialistId = null;
                await loadBusySlots(selectedSpecialistId(), true);
                await updateDaySlotsInfo();
            });
        }
        if (specFilter) {
            specFilter.addEventListener('change', async () => {
                populateSpecialistsSelect();
                busySpecialistId = null;
                await loadBusySlots(selectedSpecialistId(), true);
                await updateDaySlotsInfo();
            });
        }
        if (specSort) {
            specSort.addEventListener('change', async () => {
                populateSpecialistsSelect();
                busySpecialistId = null;
                await loadBusySlots(selectedSpecialistId(), true);
                await updateDaySlotsInfo();
            });
        }

        if (bookingForm) {
            bookingForm.addEventListener('submit', async (e) => {
                e.preventDefault();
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

                if (currentUser && currentUser.role === 'client' && !specialistId) {
                    if (typeof showToast === 'function') {
                        showToast('Выберите специалиста', 'warning');
                    }
                    return;
                }

                await loadBusySlots(specialistId, true);
                const conflict = busySlots.some(item =>
                    item.date === date && item.time === time
                );

                if (conflict) {
                    if (typeof showToast === 'function') {
                        showToast('Это время уже занято, выберите другое', 'warning');
                    }
                    return;
                }

                const payload = currentUser && currentUser.role === 'psychologist'
                    ? { clientName, date, time, format }
                    : { specialistId, date, time, format };

                try {
                    await PsyAPI.createBooking(payload);
                    if (clientInput) clientInput.value = '';
                    await refreshViews();
                    if (typeof showToast === 'function') {
                        showToast('Запись успешно создана', 'success');
                    }
                } catch (err) {
                    if (typeof showToast === 'function') {
                        showToast(err.message || 'Не удалось создать запись', 'warning');
                    }
                }
            });
        }

        const rescheduleCancel = document.getElementById('reschedule-cancel');
        const rescheduleForm = document.getElementById('reschedule-form');

        if (rescheduleCancel) {
            rescheduleCancel.addEventListener('click', closeRescheduleModal);
        }

        if (rescheduleForm) {
            rescheduleForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!reschedulingId) return;

                const newDate = document.getElementById('reschedule-date').value;
                const newTime = document.getElementById('reschedule-time').value;
                if (!newDate || !newTime) return;

                try {
                    await PsyAPI.updateBooking(reschedulingId, newDate, newTime);
                    closeRescheduleModal();
                    await refreshViews();
                    if (typeof showToast === 'function') {
                        showToast('Запись перенесена', 'success');
                    }
                } catch (err) {
                    if (typeof showToast === 'function') {
                        showToast(err.message || 'Не удалось перенести запись', 'warning');
                    }
                }
            });
        }

        await loadSpecialists();
        populateSpecializationFilter();
        populateSpecialistsSelect();
        await initScheduleForm();
        await refreshViews();
    });
})();
