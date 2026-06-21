USE lyceum;

-- Таблиця версій розкладу
CREATE TABLE schedule_versions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  uploaded_by INT,
  is_active TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Додаємо version_id до існуючого розкладу
ALTER TABLE schedule ADD COLUMN version_id INT AFTER id;
ALTER TABLE schedule ADD FOREIGN KEY (version_id) REFERENCES schedule_versions(id) ON DELETE CASCADE;

-- Створюємо версію для існуючих даних і прив'язуємо їх
INSERT INTO schedule_versions (name, uploaded_by, is_active) VALUES ('Початковий розклад (seed)', 1, 1);
UPDATE schedule SET version_id = (SELECT id FROM schedule_versions WHERE name='Початковий розклад (seed)') WHERE version_id IS NULL;
