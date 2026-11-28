// lib/db.js - Database SQLite Engine untuk Sistem CPL OBE (20 Tabel Standar)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'cpl_obe.db');
const db = new DatabaseSync(DB_PATH);

// Aktifkan foreign key constraint & mode WAL untuk performa dan integritas
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function initDatabase() {
  db.exec(`
    -- 1. users
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT CHECK(role IN ('superadmin','kaprodi','dosen','admin_prodi','mahasiswa')) NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    -- 2. study_programs
    CREATE TABLE IF NOT EXISTS study_programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      faculty_id INTEGER NULL,
      degree_level TEXT CHECK(degree_level IN ('D3','S1','S2','S3')) NOT NULL,
      accreditation_status TEXT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    -- 3. curricula
    CREATE TABLE IF NOT EXISTS curricula (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      study_program_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      academic_year_start INTEGER NOT NULL,
      academic_year_end INTEGER NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (study_program_id) REFERENCES study_programs(id) ON DELETE CASCADE
    );

    -- 4. cpls
    CREATE TABLE IF NOT EXISTS cpls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      curricula_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT CHECK(category IN ('pengetahuan','keterampilan_umum','keterampilan_khusus','sikap','kemandirian')) NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (curricula_id) REFERENCES curricula(id) ON DELETE CASCADE,
      UNIQUE(curricula_id, code)
    );

    -- 5. courses
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      curricula_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      sks INTEGER NOT NULL,
      semester INTEGER NOT NULL,
      course_type TEXT CHECK(course_type IN ('wajib','pilihan','praktikum','mkwu')) NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (curricula_id) REFERENCES curricula(id) ON DELETE CASCADE,
      UNIQUE(curricula_id, code)
    );

    -- 6. cpmks
    CREATE TABLE IF NOT EXISTS cpmks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE(course_id, code)
    );

    -- 7. sub_cpmks
    CREATE TABLE IF NOT EXISTS sub_cpmks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cpmk_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cpmk_id) REFERENCES cpmks(id) ON DELETE CASCADE,
      UNIQUE(cpmk_id, code)
    );

    -- 8. cpl_course_mappings
    CREATE TABLE IF NOT EXISTS cpl_course_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cpl_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      contribution_weight REAL NOT NULL DEFAULT 0.00,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cpl_id) REFERENCES cpls(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE(cpl_id, course_id)
    );

    -- 9. cpl_cpmk_mappings
    CREATE TABLE IF NOT EXISTS cpl_cpmk_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cpl_id INTEGER NOT NULL,
      cpmk_id INTEGER NOT NULL,
      contribution_weight REAL NOT NULL DEFAULT 0.00,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cpl_id) REFERENCES cpls(id) ON DELETE CASCADE,
      FOREIGN KEY (cpmk_id) REFERENCES cpmks(id) ON DELETE CASCADE,
      UNIQUE(cpl_id, cpmk_id)
    );

    -- 10. cpmk_sub_cpmk_mappings
    CREATE TABLE IF NOT EXISTS cpmk_sub_cpmk_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cpmk_id INTEGER NOT NULL,
      sub_cpmk_id INTEGER NOT NULL,
      contribution_weight REAL NOT NULL DEFAULT 0.00,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cpmk_id) REFERENCES cpmks(id) ON DELETE CASCADE,
      FOREIGN KEY (sub_cpmk_id) REFERENCES sub_cpmks(id) ON DELETE CASCADE,
      UNIQUE(cpmk_id, sub_cpmk_id)
    );

    -- 11. students
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      study_program_id INTEGER NOT NULL,
      curricula_id INTEGER NOT NULL,
      nim TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      gender TEXT CHECK(gender IN ('L','P')) NULL,
      entry_year INTEGER NOT NULL,
      status TEXT CHECK(status IN ('aktif','cuti','lulus','do','wisuda')) DEFAULT 'aktif',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (study_program_id) REFERENCES study_programs(id),
      FOREIGN KEY (curricula_id) REFERENCES curricula(id)
    );

    -- 12. lecturers
    CREATE TABLE IF NOT EXISTS lecturers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      nidn TEXT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NULL,
      phone TEXT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- 13. classes
    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      lecturer_id INTEGER NULL,
      academic_year TEXT NOT NULL,
      semester TEXT CHECK(semester IN ('ganjil','genap')) NOT NULL,
      class_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (lecturer_id) REFERENCES lecturers(id) ON DELETE SET NULL,
      UNIQUE(course_id, academic_year, semester, class_name)
    );

    -- 14. class_students
    CREATE TABLE IF NOT EXISTS class_students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE(class_id, student_id)
    );

    -- 15. assessment_components
    CREATE TABLE IF NOT EXISTS assessment_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      sub_cpmk_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      component_type TEXT CHECK(component_type IN ('tugas','kuis','uts','uas','praktikum','proyek','portofolio','presentasi','lainnya')) NOT NULL,
      max_score REAL NOT NULL DEFAULT 100.00,
      weight REAL NOT NULL DEFAULT 0.00,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (sub_cpmk_id) REFERENCES sub_cpmks(id) ON DELETE CASCADE
    );

    -- 16. student_assessment_scores
    CREATE TABLE IF NOT EXISTS student_assessment_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assessment_component_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      score REAL NOT NULL DEFAULT 0.00,
      feedback TEXT NULL,
      graded_by INTEGER NULL,
      graded_at TEXT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (assessment_component_id) REFERENCES assessment_components(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(assessment_component_id, student_id)
    );

    -- 17. student_cpmk_attainments
    CREATE TABLE IF NOT EXISTS student_cpmk_attainments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      cpmk_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      attainment_score REAL NOT NULL DEFAULT 0.00,
      attainment_percentage REAL NOT NULL DEFAULT 0.00,
      calculated_at TEXT DEFAULT (datetime('now','localtime')),
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (cpmk_id) REFERENCES cpmks(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      UNIQUE(student_id, cpmk_id, class_id)
    );

    -- 18. student_cpl_attainments
    CREATE TABLE IF NOT EXISTS student_cpl_attainments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      cpl_id INTEGER NOT NULL,
      curricula_id INTEGER NOT NULL,
      attainment_score REAL NOT NULL DEFAULT 0.00,
      attainment_percentage REAL NOT NULL DEFAULT 0.00,
      achievement_category TEXT CHECK(achievement_category IN ('sangat_baik','baik','cukup','kurang')) NULL,
      calculated_at TEXT DEFAULT (datetime('now','localtime')),
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (cpl_id) REFERENCES cpls(id) ON DELETE CASCADE,
      FOREIGN KEY (curricula_id) REFERENCES curricula(id) ON DELETE CASCADE,
      UNIQUE(student_id, cpl_id, curricula_id)
    );

    -- 19. cpl_reports
    CREATE TABLE IF NOT EXISTS cpl_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      study_program_id INTEGER NOT NULL,
      curricula_id INTEGER NOT NULL,
      academic_year TEXT NOT NULL,
      semester TEXT CHECK(semester IN ('ganjil','genap')) NULL,
      report_type TEXT CHECK(report_type IN ('per_mahasiswa','per_kelas','per_angkatan','per_prodi')) NOT NULL,
      generated_by INTEGER NULL,
      generated_at TEXT DEFAULT (datetime('now','localtime')),
      file_path TEXT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (study_program_id) REFERENCES study_programs(id),
      FOREIGN KEY (curricula_id) REFERENCES curricula(id),
      FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    -- 20. cpl_improvement_actions
    CREATE TABLE IF NOT EXISTS cpl_improvement_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cpl_report_id INTEGER NOT NULL,
      cpl_id INTEGER NOT NULL,
      issue_description TEXT NOT NULL,
      improvement_plan TEXT NOT NULL,
      responsible_person INTEGER NULL,
      target_date TEXT NULL,
      status TEXT CHECK(status IN ('direncanakan','berjalan','selesai','ditunda')) DEFAULT 'direncanakan',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cpl_report_id) REFERENCES cpl_reports(id) ON DELETE CASCADE,
      FOREIGN KEY (cpl_id) REFERENCES cpls(id) ON DELETE CASCADE,
      FOREIGN KEY (responsible_person) REFERENCES users(id) ON DELETE SET NULL
    );
  `);
}

module.exports = {
  db,
  initDatabase,
  DB_PATH
};
