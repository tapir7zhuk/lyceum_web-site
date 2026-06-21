const request = require('supertest');
const app = require('./backend/server');

// ===== ТОКЕНИ =====
let adminToken = '';
let teacherToken = '';
let studentToken = '';

// ID для CRUD тестів
let createdNewsId = null;
let createdMaterialId = null;
let createdVersionId = null;
let createdUserId = null;

// ============================================================
// 1. АВТОРИЗАЦІЯ
// ============================================================
describe('1. Авторизація', () => {

  test('1.1 Логін адміна — успішно', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.role).toBe('admin');
    adminToken = res.body.token;
  });

  test('1.2 Логін з невірним паролем — 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrongpassword' });
    expect(res.statusCode).toBe(401);
    expect(res.body.error).toBeDefined();
  });

  test('1.3 Логін з неіснуючим логіном — 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: '123' });
    expect(res.statusCode).toBe(401);
  });

  test('1.4 Самостійна реєстрація учня', async () => {
    const res = await request(app)
      .post('/api/auth/register-self')
      .send({ username: 'test_student_' + Date.now(), password: 'pass123', full_name: 'Тестовий Учень' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('1.5 Реєстрація з дублікатом логіну — помилка', async () => {
    const res = await request(app)
      .post('/api/auth/register-self')
      .send({ username: 'admin', password: 'pass123', full_name: 'Дублікат' });
    expect(res.statusCode).toBe(400);
  });

  test('1.6 Реєстрація без обов\'язкових полів — 400', async () => {
    const res = await request(app)
      .post('/api/auth/register-self')
      .send({ username: 'nopass' });
    expect(res.statusCode).toBe(400);
  });
});

// ============================================================
// 2. РОЛІ ТА ДОСТУП
// ============================================================
describe('2. Ролі та доступ', () => {

  test('2.1 Адмін створює вчителя', async () => {
    const username = 'teacher_test_' + Date.now();
    const res = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username, password: 'teach123', full_name: 'Тест Вчитель', role: 'teacher' });
    expect(res.statusCode).toBe(200);

    // Логінимось як вчитель
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username, password: 'teach123' });
    expect(login.body.role).toBe('teacher');
    teacherToken = login.body.token;
    createdUserId = login.body.id;
  });

  test('2.2 Незареєстрований запит до захищеного ресурсу — 401', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.statusCode).toBe(401);
  });

  test('2.3 Вчитель не може зайти в панель адміна', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(403);
  });

  test('2.4 Адмін може зайти в панель адміна', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.visits).toBeDefined();
    expect(res.body.users).toBeDefined();
  });

  test('2.5 Адмін може переглянути список користувачів', async () => {
    const res = await request(app)
      .get('/api/auth/users-list')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('2.6 Адмін підвищує роль користувача', async () => {
    if (!createdUserId) return;
    const res = await request(app)
      .put(`/api/auth/promote/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'student' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ============================================================
// 3. НОВИНИ (CRUD)
// ============================================================
describe('3. Новини', () => {

  test('3.1 Публічне читання новин', async () => {
    const res = await request(app).get('/api/news');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('3.2 Адмін додає новину', async () => {
    const res = await request(app)
      .post('/api/news')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Тестова новина', content: 'Вміст тестової новини для автотестів', image_url: '' });
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBeDefined();
    createdNewsId = res.body.id;
  });

  test('3.3 Читання конкретної новини', async () => {
    if (!createdNewsId) return;
    const res = await request(app).get(`/api/news/${createdNewsId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.title).toBe('Тестова новина');
  });

  test('3.4 Вчитель редагує новину', async () => {
    if (!createdNewsId) return;
    const res = await request(app)
      .put(`/api/news/${createdNewsId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ title: 'Оновлена новина', content: 'Оновлений вміст', image_url: '' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('3.5 Після редагування назва оновилась', async () => {
    if (!createdNewsId) return;
    const res = await request(app).get(`/api/news/${createdNewsId}`);
    expect(res.body.title).toBe('Оновлена новина');
  });

  test('3.6 Учень не може додати новину — 401/403', async () => {
    const res = await request(app)
      .post('/api/news')
      .send({ title: 'Хак', content: 'Зломлено' });
    expect([401, 403]).toContain(res.statusCode);
  });

  test('3.7 Запит неіснуючої новини — 404', async () => {
    const res = await request(app).get('/api/news/999999');
    expect(res.statusCode).toBe(404);
  });

  test('3.8 Адмін видаляє новину', async () => {
    if (!createdNewsId) return;
    const res = await request(app)
      .delete(`/api/news/${createdNewsId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('3.9 Видалена новина недоступна', async () => {
    if (!createdNewsId) return;
    const res = await request(app).get(`/api/news/${createdNewsId}`);
    expect(res.statusCode).toBe(404);
  });
});

// ============================================================
// 4. НАВЧАЛЬНІ МАТЕРІАЛИ (CRUD)
// ============================================================
describe('4. Навчальні матеріали', () => {

  test('4.1 Публічне читання матеріалів', async () => {
    const res = await request(app).get('/api/materials');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('4.2 Отримання списку розділів', async () => {
    const res = await request(app).get('/api/materials/sections');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('4.3 Адмін додає матеріал', async () => {
    const res = await request(app)
      .post('/api/materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Тестовий матеріал',
        description: 'Опис тестового матеріалу',
        section: 'Тест',
        file_url: 'uploads/test.pdf',
        file_type: 'pdf'
      });
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBeDefined();
    createdMaterialId = res.body.id;
  });

  test('4.4 Пошук матеріалів за текстом', async () => {
    const res = await request(app).get('/api/materials?search=Тестовий');
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].title).toContain('Тестовий');
  });

  test('4.5 Пошук матеріалів за розділом', async () => {
    const res = await request(app).get('/api/materials?section=Тест');
    expect(res.statusCode).toBe(200);
    expect(res.body.every(m => m.section === 'Тест')).toBe(true);
  });

  test('4.6 Вчитель редагує матеріал', async () => {
    if (!createdMaterialId) return;
    const res = await request(app)
      .put(`/api/materials/${createdMaterialId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ title: 'Оновлений матеріал', description: 'Новий опис', section: 'Тест', file_type: 'pdf', file_url: 'uploads/test.pdf' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('4.7 Додавання матеріалу без авторизації — 401', async () => {
    const res = await request(app)
      .post('/api/materials')
      .send({ title: 'Хак', file_url: 'hack.pdf' });
    expect(res.statusCode).toBe(401);
  });

  test('4.8 Вчитель видаляє матеріал', async () => {
    if (!createdMaterialId) return;
    const res = await request(app)
      .delete(`/api/materials/${createdMaterialId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ============================================================
// 5. РОЗКЛАД
// ============================================================
describe('5. Розклад', () => {

  test('5.1 Публічне читання активного розкладу', async () => {
    const res = await request(app).get('/api/schedule');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('5.2 Отримання списку класів активного розкладу', async () => {
    const res = await request(app).get('/api/schedule/classes');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('5.3 Фільтрація розкладу за класом', async () => {
    const classesRes = await request(app).get('/api/schedule/classes');
    if (!classesRes.body.length) return;
    const className = classesRes.body[0];
    const res = await request(app).get(`/api/schedule?class_name=${encodeURIComponent(className)}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.every(r => r.class_name === className)).toBe(true);
  });

  test('5.4 Фільтрація розкладу за днем тижня', async () => {
    const res = await request(app).get('/api/schedule?day=1');
    expect(res.statusCode).toBe(200);
    expect(res.body.every(r => r.day_of_week === 1)).toBe(true);
  });

  test('5.5 Адмін переглядає список версій розкладу', async () => {
    const res = await request(app)
      .get('/api/schedule/versions')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('5.6 Учень не може переглядати версії розкладу — 401', async () => {
    const res = await request(app).get('/api/schedule/versions');
    expect(res.statusCode).toBe(401);
  });

  test('5.7 Адмін активує версію розкладу', async () => {
    const versionsRes = await request(app)
      .get('/api/schedule/versions')
      .set('Authorization', `Bearer ${adminToken}`);
    if (!versionsRes.body.length) return;
    const versionId = versionsRes.body[0].id;
    const res = await request(app)
      .put(`/api/schedule/versions/${versionId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ============================================================
// 6. АДМІН ПАНЕЛЬ
// ============================================================
describe('6. Адмін панель', () => {

  test('6.1 Статистика — структура відповіді', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('visits');
    expect(res.body).toHaveProperty('users');
    expect(res.body).toHaveProperty('total_visits');
  });

  test('6.2 SQL-запит SELECT через адмін панель', async () => {
    const res = await request(app)
      .post('/api/admin/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sql: 'SELECT id, username, role FROM users LIMIT 5' });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.rows)).toBe(true);
  });

  test('6.3 Невалідний SQL — повертає помилку', async () => {
    const res = await request(app)
      .post('/api/admin/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sql: 'SELECT * FROM nonexistent_table_xyz' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('6.4 Вчитель не може виконувати SQL', async () => {
    const res = await request(app)
      .post('/api/admin/query')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ sql: 'SELECT * FROM users' });
    expect(res.statusCode).toBe(403);
  });
});
