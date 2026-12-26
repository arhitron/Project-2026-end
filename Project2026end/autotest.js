// Запуск: node autotest.js (сервер должен работать на http://localhost:3000).

const BASE = 'http://localhost:3000';

async function req(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  let data = null;
  try {
    data = await res.json();
  } catch {}

  return { status: res.status, data };
}

(async () => {
  const results = [];
  const check = (name, ok, info) => {
    results.push({ name, ok });
    console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${info ? ` (${info})` : ''}`);
  };

  // 1. Корневой маршрут
  let r = await req('GET', '/');
  check('GET /', r.status === 200, r.status);

  // 2. Регистрация нового пользователя с уникальным email
  const email = `qa_${Date.now()}@example.com`;
  r = await req('POST', '/api/auth/register', {
    name: 'QA Test',
    email,
    password: '123456',
    role: 'client'
  });
  check('POST /api/auth/register', r.status === 200, r.status);

  // 3. Вход под только что созданным пользователем
  r = await req('POST', '/api/auth/login', {
    email,
    password: '123456'
  });
  check('POST /api/auth/login', r.status === 200, r.status);
  const token = r.data?.token;

  // 4. Профиль с токеном
  r = await req('GET', '/api/auth/profile', null, token);
  check('GET /api/auth/profile (с токеном)', r.status === 200, r.status);

  // 5. Профиль без токена
  r = await req('GET', '/api/auth/profile');
  check('GET /api/auth/profile (без токена)', r.status === 401, r.status);

  // 6. Дневник настроения: создание и чтение
  r = await req('POST', '/api/mood', { mood: 'good', comment: 'autotest' }, token);
  check('POST /api/mood', r.status === 200, r.status);

  r = await req('GET', '/api/mood', null, token);
  check('GET /api/mood', r.status === 200, r.status);

  // 7. Справочники
  r = await req('GET', '/api/specialists');
  check('GET /api/specialists', r.status === 200, r.status);

  r = await req('GET', '/api/sos');
  check('GET /api/sos', r.status === 200, r.status);

  // 8. Чек-листы
  r = await req('GET', '/api/checklists', null, token);
  check('GET /api/checklists', r.status === 200, r.status);

  // 9. Избранное
  r = await req('POST', '/api/favorites', { item_type: 'guide', item_id: 1 }, token);
  check('POST /api/favorites', r.status === 200, r.status);

  // 10. Несуществующий адрес
  r = await req('GET', '/api/unknown');
  check('GET /api/unknown (404)', r.status === 404, r.status);

  const pass = results.filter(x => x.ok).length;
  console.log(`\nИтого: ${pass} / ${results.length} Pass`);
  process.exitCode = pass === results.length ? 0 : 1;
})();
