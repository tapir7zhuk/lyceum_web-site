-- ============================================================
-- Люботинський ліцей №2 — повна структура бази даних MySQL
-- ============================================================
-- Цей файл створює базу даних та всі таблиці проєкту з нуля.
-- Виконати: mysql -u root -p < database/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS lyceum CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lyceum;

-- ============================================================
-- 1. Користувачі (адміни, вчителі, учні)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role ENUM('admin','teacher','student') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 2. Новини та оголошення
-- ============================================================
CREATE TABLE IF NOT EXISTS news (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  image_url VARCHAR(500),
  author_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- 3. Версії розкладу (кожне завантаження CSV/Excel створює нову версію)
-- ============================================================
CREATE TABLE IF NOT EXISTS schedule_versions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  uploaded_by INT,
  is_active TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- 4. Розклад уроків (прив'язаний до конкретної версії)
-- ============================================================
CREATE TABLE IF NOT EXISTS schedule (
  id INT AUTO_INCREMENT PRIMARY KEY,
  version_id INT,
  class_name VARCHAR(20) NOT NULL,
  day_of_week TINYINT NOT NULL COMMENT '1=Пн 2=Вт 3=Ср 4=Чт 5=Пт',
  lesson_number TINYINT NOT NULL,
  subject VARCHAR(100) NOT NULL,
  teacher VARCHAR(100),
  room VARCHAR(20),
  start_time TIME,
  end_time TIME,
  break_minutes TINYINT DEFAULT 10,
  FOREIGN KEY (version_id) REFERENCES schedule_versions(id) ON DELETE CASCADE
);

-- ============================================================
-- 5. Навчальні матеріали
-- ============================================================
CREATE TABLE IF NOT EXISTS materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  file_url VARCHAR(500) NOT NULL,
  file_type ENUM('pdf','doc','xls','video','other') DEFAULT 'other',
  section VARCHAR(100),
  uploaded_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- 6. Статистика відвідувань сайту
-- ============================================================
CREATE TABLE IF NOT EXISTS visits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  page VARCHAR(100),
  ip_address VARCHAR(45)
);

-- ============================================================
-- Тестовий адміністратор
-- Логін: admin
-- Пароль: admin123
-- (хеш згенеровано через bcryptjs, 10 раундів)
-- ============================================================
INSERT INTO users (username, password_hash, full_name, role)
VALUES ('admin', '$2b$10$UptUHAIXsDgdU8RILk6unerCnk.Z00gjNHUZ3D.agqxBk4HbQZeSy', 'Адміністратор', 'admin')
ON DUPLICATE KEY UPDATE username=username;
