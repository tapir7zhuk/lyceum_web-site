const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const multer = require('multer');
const iconv = require('iconv-lite');
const XLSX = require('xlsx');

const upload = multer({ storage: multer.memoryStorage() });

// ===== HEADER NORMALIZATION =====
// Мапа всіх можливих варіантів назв колонок (укр/англ, різний регістр, з пробілами) -> канонічна назва поля
const HEADER_ALIASES = {
  class_name: ['клас', 'class', 'className', 'клас_назва'],
  day_of_week: ['день', 'день тижня', 'day', 'dayofweek', 'день_тижня'],
  lesson_number: ['№', 'номер', 'номер уроку', 'урок', 'lesson', 'lessonnumber', '№ уроку'],
  subject: ['предмет', 'subject', 'дисципліна'],
  teacher: ['вчитель', 'teacher', 'викладач'],
  room: ['кабінет', 'room', 'аудиторія', 'клас приміщення'],
  start_time: ['початок', 'start', 'starttime', 'час початку'],
  end_time: ['кінець', 'end', 'endtime', 'час кінця', 'час закінчення'],
  break_minutes: ['перерва', 'break', 'breakminutes', 'перерва(хв)', 'перерва хв']
};

function normalizeHeader(h) {
  return (h || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
}

// Будує мапу: індекс колонки -> канонічне ім'я поля, на основі рядка заголовків
function buildColumnMap(headerRow) {
  const map = {};
  headerRow.forEach((rawHeader, idx) => {
    const norm = normalizeHeader(rawHeader);
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.some(a => normalizeHeader(a) === norm)) {
        map[field] = idx;
        break;
      }
    }
  });
  return map;
}

const REQUIRED_FIELDS = ['class_name', 'day_of_week', 'lesson_number', 'subject'];

const DAY_MAP = {
  'понеділок': 1, 'пн': 1, 'mon': 1, 'monday': 1, '1': 1,
  'вівторок': 2, 'вт': 2, 'tue': 2, 'tuesday': 2, '2': 2,
  'середа': 3, 'ср': 3, 'wed': 3, 'wednesday': 3, '3': 3,
  'четвер': 4, 'чт': 4, 'thu': 4, 'thursday': 4, '4': 4,
  "п'ятниця": 5, 'пятниця': 5, 'пт': 5, 'fri': 5, 'friday': 5, '5': 5
};

function parseDay(raw) {
  const norm = (raw || '').toString().trim().toLowerCase();
  if (DAY_MAP[norm] !== undefined) return DAY_MAP[norm];
  const asNum = parseInt(norm);
  return isNaN(asNum) ? null : asNum;
}

// ===== CSV PARSING =====

function decodeCSVBuffer(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    return buffer.slice(3).toString('utf8');
  }
  const asUtf8 = buffer.toString('utf8');
  if (!asUtf8.includes('\uFFFD')) return asUtf8;
  return iconv.decode(buffer, 'win1251');
}

function detectDelimiter(headerLine) {
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const tabCount = (headerLine.match(/\t/g) || []).length;
  if (tabCount > commaCount && tabCount > semicolonCount) return '\t';
  return semicolonCount > commaCount ? ';' : ',';
}

function parseCSVLine(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === delimiter && !inQuotes) { result.push(current.trim()); current = ''; continue; }
    current += ch;
  }
  result.push(current.trim());
  return result;
}

function rowsFromCSV(buffer) {
  const text = decodeCSVBuffer(buffer);
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return null;
  const delimiter = detectDelimiter(lines[0]);
  return lines.map(line => parseCSVLine(line, delimiter));
}

// ===== EXCEL PARSING =====

function rowsFromExcel(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  // raw rows as arrays, formatted strings for times etc
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
  return rows.filter(r => r.some(cell => (cell || '').toString().trim() !== ''));
}

// Конвертує час із Excel-формату (може бути число-частка доби або вже текст HH:MM) у текст HH:MM
function normalizeTime(val) {
  if (val === null || val === undefined || val === '') return null;
  const str = val.toString().trim();
  if (/^\d{1,2}:\d{2}/.test(str)) return str.slice(0, 5);
  const asNum = parseFloat(str);
  if (!isNaN(asNum) && asNum > 0 && asNum < 1) {
    const totalMinutes = Math.round(asNum * 24 * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return str || null;
}

// ===== MAIN PARSE FUNCTION =====

function parseScheduleFile(buffer, filename) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  let rows;

  if (ext === 'xlsx' || ext === 'xls') {
    rows = rowsFromExcel(buffer);
  } else {
    rows = rowsFromCSV(buffer);
  }

  if (!rows || rows.length < 2) {
    return { error: 'Файл порожній або містить лише заголовок', parsedRows: [] };
  }

  const headerRow = rows[0];
  const colMap = buildColumnMap(headerRow);

  const missing = REQUIRED_FIELDS.filter(f => colMap[f] === undefined);
  if (missing.length) {
    return {
      error: `Не вдалося розпізнати колонки: ${missing.join(', ')}. Перевірте заголовки першого рядка.`,
      parsedRows: [],
      debug: { detectedHeaders: headerRow, columnMap: colMap }
    };
  }

  const parsedRows = [];
  const skipped = [];

  for (const row of rows.slice(1)) {
    const get = (field) => colMap[field] !== undefined ? row[colMap[field]] : '';

    const className = (get('class_name') || '').toString().trim();
    const dayNum = parseDay(get('day_of_week'));
    const lessonNumParsed = parseInt(get('lesson_number'));
    const subject = (get('subject') || '').toString().trim();

    if (!className || !dayNum || isNaN(lessonNumParsed) || !subject) {
      skipped.push(row);
      continue;
    }

    const teacher = (get('teacher') || '').toString().trim() || null;
    const room = (get('room') || '').toString().trim() || null;
    const startTime = normalizeTime(get('start_time'));
    const endTime = normalizeTime(get('end_time'));
    const breakRaw = get('break_minutes');
    const breakMinutes = breakRaw ? (parseInt(breakRaw) || 10) : 10;

    parsedRows.push([className, dayNum, lessonNumParsed, subject, teacher, room, startTime, endTime, breakMinutes]);
  }

  return { parsedRows, skipped, error: null };
}

// ===== VERSIONS =====

router.get('/versions', auth(['admin', 'teacher']), async (req, res) => {
  const [rows] = await db.query(
    `SELECT sv.*, u.full_name as uploader_name
     FROM schedule_versions sv LEFT JOIN users u ON sv.uploaded_by = u.id
     ORDER BY sv.created_at DESC`
  );
  res.json(rows);
});

router.post('/versions/upload', auth(['admin', 'teacher']), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передано' });

  let result;
  try {
    result = parseScheduleFile(req.file.buffer, req.file.originalname);
  } catch (e) {
    return res.status(400).json({ error: 'Не вдалося прочитати файл: ' + e.message });
  }

  if (result.error) {
    return res.status(400).json({ error: result.error, debug: result.debug });
  }

  if (!result.parsedRows.length) {
    return res.status(400).json({
      error: 'Не вдалося розпізнати жодного рядка у файлі. Перевірте, що заповнені колонки Клас, День, № уроку, Предмет.'
    });
  }

  // multer декодує originalname як latin1 за умовчанням навіть якщо клієнт надіслав UTF-8 ім'я.
  // Перекодовуємо назад в UTF-8, щоб кирилиця у назві файлу не ламалась.
  const fixedOriginalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  const versionName = req.body.name?.trim() || fixedOriginalName.replace(/\.(csv|xlsx|xls)$/i, '');

  try {
    const [verResult] = await db.query(
      'INSERT INTO schedule_versions (name, uploaded_by, is_active) VALUES (?, ?, 0)',
      [versionName, req.user.id]
    );
    const versionId = verResult.insertId;

    for (const row of result.parsedRows) {
      await db.query(
        `INSERT INTO schedule (version_id, class_name, day_of_week, lesson_number, subject, teacher, room, start_time, end_time, break_minutes)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [versionId, ...row]
      );
    }

    res.json({ id: versionId, name: versionName, rows: result.parsedRows.length, skipped: result.skipped.length });
  } catch (e) {
    res.status(500).json({ error: 'Помилка збереження: ' + e.message });
  }
});

router.put('/versions/:id/activate', auth(['admin', 'teacher']), async (req, res) => {
  try {
    await db.query('UPDATE schedule_versions SET is_active=0');
    await db.query('UPDATE schedule_versions SET is_active=1 WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Помилка сервера' });
  }
});

router.delete('/versions/:id', auth(['admin', 'teacher']), async (req, res) => {
  try {
    await db.query('DELETE FROM schedule_versions WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Помилка видалення' });
  }
});

router.get('/versions/:id/rows', auth(['admin', 'teacher']), async (req, res) => {
  const [rows] = await db.query(
    'SELECT * FROM schedule WHERE version_id=? ORDER BY class_name, day_of_week, lesson_number',
    [req.params.id]
  );
  res.json(rows);
});

// ===== STUDENT-FACING: only active version =====

router.get('/', async (req, res) => {
  const { class_name, day, teacher, subject } = req.query;
  let sql = `SELECT s.* FROM schedule s
             JOIN schedule_versions sv ON s.version_id = sv.id
             WHERE sv.is_active = 1`;
  const params = [];
  if (class_name) { sql += ' AND s.class_name=?'; params.push(class_name); }
  if (day) { sql += ' AND s.day_of_week=?'; params.push(day); }
  if (teacher) { sql += ' AND s.teacher LIKE ?'; params.push(`%${teacher}%`); }
  if (subject) { sql += ' AND s.subject LIKE ?'; params.push(`%${subject}%`); }
  sql += ' ORDER BY s.class_name, s.day_of_week, s.lesson_number';
  const [rows] = await db.query(sql, params);
  res.json(rows);
});

router.get('/classes', async (req, res) => {
  const [rows] = await db.query(
    `SELECT DISTINCT s.class_name FROM schedule s
     JOIN schedule_versions sv ON s.version_id = sv.id
     WHERE sv.is_active = 1 ORDER BY s.class_name`
  );
  res.json(rows.map(r => r.class_name));
});

module.exports = router;