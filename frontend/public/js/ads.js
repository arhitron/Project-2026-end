// js/ads.js — Простой модуль рекламы (легко менять в конфиге или через интерфейс)

(function () {
    // Чтобы поменять рекламу в коде — просто отредактируйте этот массив:
    const DEFAULT_ADS = [
        {
            id: 'contract-ad',
            badge: 'Спецпредложение',
            title: 'Служба по контракту',
            text: 'Стабильные выплаты, социальные гарантии и поддержка семьи. Узнайте подробные условия и льготы.',
            ctaText: 'Подробнее',
            ctaUrl: '#contract',
            accent: 'primary'
        },
        {
            id: 'platform-ad',
            badge: 'Партнёр платформы',
            title: 'PsySupport Профи',
            text: 'Подключите расширенную аналитику опросов и автоматические напоминания клиентам о сессиях.',
            ctaText: 'Подключить',
            ctaUrl: '#platform',
            accent: 'accent'
        }
    ];

    function getAds() {
        try {
            const raw = localStorage.getItem('customAds');
            return raw ? JSON.parse(raw) : DEFAULT_ADS;
        } catch {
            return DEFAULT_ADS;
        }
    }

    function saveAds(ads) {
        localStorage.setItem('customAds', JSON.stringify(ads));
    }

    function ensureAdModal() {
        if (document.getElementById('ad-editor-modal')) return;

        const modal = document.createElement('div');
        modal.id = 'ad-editor-modal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-card">
                <h2>Добавить / изменить рекламу</h2>
                <form id="ad-editor-form">
                    <div class="form-group">
                        <label for="ad-badge">Метка (бейдж)</label>
                        <input type="text" id="ad-badge" placeholder="Например: Реклама" value="Реклама" required>
                    </div>
                    <div class="form-group">
                        <label for="ad-title">Заголовок *</label>
                        <input type="text" id="ad-title" placeholder="Например: Контрактная служба" required>
                    </div>
                    <div class="form-group">
                        <label for="ad-text">Текст объявления *</label>
                        <textarea id="ad-text" rows="3" placeholder="Краткое описание..." required></textarea>
                    </div>
                    <div class="form-group">
                        <label for="ad-cta">Текст кнопки</label>
                        <input type="text" id="ad-cta" value="Узнать больше" required>
                    </div>
                    <div class="form-group">
                        <label for="ad-url">Ссылка (URL)</label>
                        <input type="text" id="ad-url" value="https://example.com" required>
                    </div>
                    <div class="modal-actions">
                        <button type="button" class="btn-secondary" id="ad-reset-btn">Сбросить</button>
                        <button type="button" class="btn-secondary" id="ad-cancel-btn">Отмена</button>
                        <button type="submit" class="btn-primary">Добавить</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('ad-cancel-btn').addEventListener('click', () => {
            modal.style.display = 'none';
        });

        document.getElementById('ad-reset-btn').addEventListener('click', () => {
            localStorage.removeItem('customAds');
            modal.style.display = 'none';
            renderAds();
            if (typeof showToast === 'function') showToast('Реклама сброшена к стандартной', 'info');
        });

        document.getElementById('ad-editor-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const ads = getAds();
            ads.unshift({
                id: 'ad-' + Date.now(),
                badge: document.getElementById('ad-badge').value.trim() || 'Реклама',
                title: document.getElementById('ad-title').value.trim(),
                text: document.getElementById('ad-text').value.trim(),
                ctaText: document.getElementById('ad-cta').value.trim() || 'Перейти',
                ctaUrl: document.getElementById('ad-url').value.trim() || '#',
                accent: 'primary'
            });
            saveAds(ads);
            modal.style.display = 'none';
            e.target.reset();
            renderAds();
            if (typeof showToast === 'function') showToast('Рекламный блок добавлен', 'success');
        });
    }

    function renderAds() {
        const container = document.getElementById('ad-sidebar');
        if (!container) return;

        ensureAdModal();
        const ads = getAds();

        container.innerHTML = `
            <div class="ad-sidebar-header">
                <span>Полезное и партнёры</span>
                <button type="button" class="ad-manage-btn" id="open-ad-editor" title="Добавить свою рекламу">+ Своя</button>
            </div>
            <div class="ad-cards-stack"></div>
        `;

        const stack = container.querySelector('.ad-cards-stack');

        ads.forEach(ad => {
            const card = document.createElement('div');
            card.className = `ad-card ad-${ad.accent || 'primary'}`;
            card.innerHTML = `
                <div class="ad-card-top">
                    <span class="ad-badge">${ad.badge}</span>
                    <button type="button" class="ad-remove-btn" data-id="${ad.id}" title="Скрыть">×</button>
                </div>
                <h3>${ad.title}</h3>
                <p>${ad.text}</p>
                <a href="${ad.ctaUrl}" target="_blank" rel="noopener noreferrer" class="ad-cta-btn">${ad.ctaText} →</a>
            `;
            stack.appendChild(card);
        });

        container.querySelector('#open-ad-editor').addEventListener('click', () => {
            document.getElementById('ad-editor-modal').style.display = 'flex';
        });

        container.querySelectorAll('.ad-remove-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const updated = getAds().filter(a => a.id !== btn.dataset.id);
                saveAds(updated);
                renderAds();
            });
        });
    }

    document.addEventListener('DOMContentLoaded', renderAds);
})();
