// js/app.js

document.addEventListener('DOMContentLoaded', () => {
    
    // Имитация данных, которые придут с бэкенда (занятые даты)
    // Формат строго: "YYYY-MM-DD"
    const mockBookedDates = [
        { date_start: "2026-12-10", date_end: "2026-12-10" }, // Один день
        { date_start: "2026-12-15", date_end: "2026-12-17" }, // Диапазон (например, отпуск или плотная запись)
        { date_start: "2026-12-25", date_end: "2026-12-25" }  // Один день
    ];

    // Настройки для календаря (русификация)
    const calendarOptions = {
        year: 2026, // Или new Date().getFullYear() для текущего года
        names_months: [
            "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
            "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
        ],
        names_days: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
        booked_dates: mockBookedDates,
        months_range: [0, 1] // Показать Декабрь (0) и Январь (1). 0 = Январь в JS, но здесь мы сопоставим с массивом выше. 
        // Внимание: в оригинальном скрипте months_range работает по индексам массива names_months. 
        // [11, 0] покажет Декабрь и Январь.
    };

    // Корректируем months_range для Декабря и Января
    calendarOptions.months_range = [11, 0]; // 11 = Декабрь, 0 = Январь

    // Находим элемент на странице
    const calendarElement = document.getElementById('calendar-container');

    // Запускаем календарь
    if (calendarElement) {
        Booking_calendars(calendarElement, calendarOptions);
    }

    // Пример логики для кнопки доступности (слабовидящие)
    const accessBtn = document.querySelector('.btn-accessibility');
    let isLargeFont = false;

    accessBtn.addEventListener('click', () => {
        isLargeFont = !isLargeFont;
        document.body.style.fontSize = isLargeFont ? '20px' : '16px';
        accessBtn.textContent = isLargeFont ? '👁️ Обычный шрифт' : '👁️ Крупный шрифт';
    });
});