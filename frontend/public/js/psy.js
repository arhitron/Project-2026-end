const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser || currentUser.role !== 'psychologist') {
    window.location.href = 'login.html';
}

document.getElementById('user-name').textContent = currentUser.name;

// Переключение секций
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        
        link.classList.add('active');
        const section = link.dataset.section;
        document.getElementById(`section-${section}`).classList.add('active');

        // Загружаем календарь при переходе
        if (section === 'calendar') initCalendar();
    });
});

// Статистика (имитация)
document.getElementById('stat-surveys').textContent = '3';
document.getElementById('stat-clients').textContent = '12';
document.getElementById('stat-responses').textContent = '47';

// Инициализация календаря
function initCalendar() {
    const container = document.getElementById('calendar-container');
    if (container.children.length > 0) return; // уже инициализирован

    const options = {
        year: 2026,
        names_months: ["Январь","Февраль","Март","Апрель","Май","Июнь",
                       "Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"],
        names_days: ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"],
        booked_dates: [
            { date_start: "2026-12-10", date_end: "2026-12-10" },
            { date_start: "2026-12-15", date_end: "2026-12-17" }
        ],
        months_range: [11, 0]
    };

    Booking_calendars(container, options);
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}