// server.js - Master HTTP Server & REST API Gateway untuk Sistem CPL OBE
const http = require('http');
const fs = require('fs');
const path = require('path');
const { db, initDatabase } = require('./lib/db');
const { seed } = require('./lib/seed');

// Pastikan database dan seeder 3 Prodi (Seni, PEP, PGSD) aktif saat server dijalankan
initDatabase();
try {
  const seniCheck = db.prepare("SELECT count(*) as count FROM study_programs WHERE code = 'SENI-S1'").get();
  const pepCheck = db.prepare("SELECT count(*) as count FROM study_programs WHERE code = 'PEP-S2'").get();
  const pgsdCheck = db.prepare("SELECT count(*) as count FROM study_programs WHERE code = 'PGSD-S1'").get();
  if (!seniCheck.count || !pepCheck.count || !pgsdCheck.count) {
    console.log('Memperbarui database ke 3 Program Studi (Seni, PEP, PGSD)...');
    seed();
  }
} catch (e) {
  console.log('Inisialisasi awal database...');
  seed();
}
const { 
  determineCategory,
  calculateSubCpmkAttainment,
  calculateCpmkAttainment,
  calculateCplAttainment,
  recalculateClassAttainments,
  recalculateAll 
} = require('./lib/obe-calculator');
const { 
  validateCplCpmkWeights, 
  validateAssessmentWeights, 
  validateScoreInput 
} = require('./lib/validators');

const PORT = process.env.PORT || 8000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store, no-cache, must-revalidate'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) { // 5MB limit
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Security Headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  try {
    // ==========================================
    // API: AUTH LOGIN (DEMO & OPERASIONAL)
    // ==========================================
    if (pathname === '/api/login' && method === 'POST') {
      const body = await parseBody(req);
      const { username, password } = body;
      
      const cleanUser = (username || '').trim().toLowerCase();
      const cleanPass = (password || '').trim();

      if (!cleanUser) {
        return sendJSON(res, 400, { success: false, message: 'Username atau email wajib diisi.' });
      }

      // Cari user berdasarkan email persis, awalan email, atau role
      let user = db.prepare(`
        SELECT id, name, email, role, password, is_active FROM users
        WHERE LOWER(email) = ? 
           OR LOWER(email) LIKE ? 
           OR LOWER(role) = ?
        LIMIT 1
      `).get(cleanUser, cleanUser + '%', cleanUser);

      // Fallback pencarian role
      if (!user) {
        if (cleanUser === 'admin' || cleanUser === 'superadmin') {
          user = db.prepare(`SELECT id, name, email, role, password, is_active FROM users WHERE role = 'superadmin' LIMIT 1`).get();
        } else if (cleanUser === 'kaprodi' || cleanUser === 'bima') {
          user = db.prepare(`SELECT id, name, email, role, password, is_active FROM users WHERE role = 'kaprodi' LIMIT 1`).get();
        } else if (cleanUser === 'dosen' || cleanUser === 'herlina') {
          user = db.prepare(`SELECT id, name, email, role, password, is_active FROM users WHERE role = 'dosen' LIMIT 1`).get();
        }
      }

      if (!user) {
        return sendJSON(res, 401, { success: false, message: 'Akun dengan username tersebut tidak ditemukan.' });
      }

      // Validasi password: bisa password asli, atau password sementara '123' / role default
      const isValidPassword = 
        cleanPass === '123' ||
        cleanPass === user.password ||
        (cleanPass === 'admin123' && user.role === 'superadmin') ||
        (cleanPass === 'kaprodi123' && user.role === 'kaprodi') ||
        (cleanPass === 'dosen123' && user.role === 'dosen') ||
        (cleanPass === 'admin' && user.role === 'superadmin');

      if (!isValidPassword) {
        return sendJSON(res, 401, { success: false, message: 'Kata sandi tidak sesuai. Gunakan sandi 123 untuk akun sementara.' });
      }

      // Hapus password dari objek kembalian demi keamanan
      const { password: _p, ...safeUser } = user;
      return sendJSON(res, 200, { 
        success: true, 
        user: safeUser, 
        message: `Login berhasil sebagai ${safeUser.name}.` 
      });
    }

    // ==========================================
    // API: CURRICULA & STUDY PROGRAMS (SENI, PEP, PGSD)
    // ==========================================
    if (pathname === '/api/curricula' && method === 'GET') {
      const curricula = db.prepare(`
        SELECT 
          c.id, c.name as curriculum_name, c.academic_year_start, c.academic_year_end,
          sp.id as study_program_id, sp.code as prodi_code, sp.name as prodi_name,
          sp.degree_level, sp.accreditation_status
        FROM curricula c
        JOIN study_programs sp ON sp.id = c.study_program_id
        WHERE c.is_active = 1
        ORDER BY c.id ASC
      `).all();
      return sendJSON(res, 200, { success: true, data: curricula });
    }

    // ==========================================
    // API: DASHBOARD STATS
    // ==========================================
    if (pathname === '/api/dashboard/stats' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;

      const totalStudents = db.prepare(`SELECT count(*) as count FROM students WHERE curricula_id = ?`).get(curriculumId).count;
      const totalCpls = db.prepare(`SELECT count(*) as count FROM cpls WHERE curricula_id = ?`).get(curriculumId).count;
      const totalCourses = db.prepare(`SELECT count(*) as count FROM courses WHERE curricula_id = ?`).get(curriculumId).count;
      const totalClasses = db.prepare(`
        SELECT count(*) as count FROM classes cls
        JOIN courses cr ON cr.id = cls.course_id
        WHERE cr.curricula_id = ?
      `).get(curriculumId).count;

      // Capaian rata-rata per CPL
      const cplScores = db.prepare(`
        SELECT 
          c.id, c.code, c.description, c.category,
          COALESCE(AVG(sca.attainment_score), 0) as avg_score,
          COUNT(sca.id) as evaluated_count
        FROM cpls c
        LEFT JOIN student_cpl_attainments sca ON sca.cpl_id = c.id
        WHERE c.curricula_id = ?
        GROUP BY c.id, c.code, c.description, c.category
        ORDER BY c.code ASC
      `).all(curriculumId);

      // Distribusi Kategori Seluruh Mahasiswa
      const distribution = db.prepare(`
        SELECT 
          achievement_category,
          COUNT(*) as count
        FROM student_cpl_attainments
        WHERE curricula_id = ?
        GROUP BY achievement_category
      `).all(curriculumId);

      // Capaian Rata-rata per Angkatan (2023, 2024, dll)
      const cohortScores = db.prepare(`
        SELECT 
          s.entry_year,
          ROUND(AVG(sca.attainment_score), 2) as avg_score,
          COUNT(DISTINCT s.id) as student_count
        FROM students s
        JOIN student_cpl_attainments sca ON sca.student_id = s.id
        WHERE s.curricula_id = ?
        GROUP BY s.entry_year
        ORDER BY s.entry_year ASC
      `).all(curriculumId);

      // Tindak lanjut perbaikan mutu aktif per kurikulum
      const recentActions = db.prepare(`
        SELECT cia.*, c.code as cpl_code, u.name as pic_name
        FROM cpl_improvement_actions cia
        JOIN cpls c ON c.id = cia.cpl_id
        LEFT JOIN users u ON u.id = cia.responsible_person
        WHERE c.curricula_id = ?
        ORDER BY cia.id DESC LIMIT 5
      `).all(curriculumId);

      return sendJSON(res, 200, {
        success: true,
        data: {
          summary: {
            totalStudents,
            totalCpls,
            totalCourses,
            totalClasses,
            overallAverage: cplScores.length > 0 
              ? Number((cplScores.reduce((acc, cur) => acc + Number(cur.avg_score), 0) / cplScores.length).toFixed(2)) 
              : 0
          },
          cplScores,
          distribution,
          cohortScores,
          recentActions
        }
      });
    }

    // ==========================================
    // API: MASTER CPL
    // ==========================================
    if (pathname === '/api/cpls' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const cpls = db.prepare(`
        SELECT c.*,
          (SELECT COUNT(*) FROM cpl_course_mappings WHERE cpl_id = c.id) as mapped_courses_count,
          (SELECT COUNT(*) FROM cpl_cpmk_mappings WHERE cpl_id = c.id) as mapped_cpmks_count,
          (SELECT COALESCE(SUM(contribution_weight), 0) FROM cpl_cpmk_mappings WHERE cpl_id = c.id) as total_cpmk_weight
        FROM cpls c
        WHERE c.curricula_id = ?
        ORDER BY c.code ASC
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: cpls });
    }

    if (pathname === '/api/cpls' && method === 'POST') {
      const body = await parseBody(req);
      const { curricula_id = 1, code, description, category } = body;
      if (!code || !description || !category) {
        return sendJSON(res, 400, { success: false, message: 'Kode, deskripsi, dan kategori CPL wajib diisi.' });
      }

      const stmt = db.prepare(`
        INSERT INTO cpls (curricula_id, code, description, category)
        VALUES (?, ?, ?, ?)
      `);
      const info = stmt.run(curricula_id, code.trim(), description.trim(), category);
      return sendJSON(res, 201, { success: true, id: info.lastInsertRowid, message: 'CPL berhasil ditambahkan.' });
    }

    // ==========================================
    // API: COURSES & CPMK
    // ==========================================
    if (pathname === '/api/courses' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const courses = db.prepare(`
        SELECT c.*,
          (SELECT COUNT(*) FROM cpmks WHERE course_id = c.id) as cpmk_count
        FROM courses c
        WHERE c.curricula_id = ?
        ORDER BY c.semester ASC, c.code ASC
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: courses });
    }

    // ==========================================
    // API: MATRIKS PEMETAAN CPL - MK & CPL - CPMK
    // ==========================================
    if (pathname === '/api/matrix/cpl-course' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const cpls = db.prepare(`SELECT id, code, description, category FROM cpls WHERE curricula_id = ? ORDER BY code ASC`).all(curriculumId);
      const courses = db.prepare(`SELECT id, code, name, sks, semester FROM courses WHERE curricula_id = ? ORDER BY semester ASC, code ASC`).all(curriculumId);
      const mappings = db.prepare(`
        SELECT m.cpl_id, m.course_id, m.contribution_weight 
        FROM cpl_course_mappings m
        JOIN cpls c ON c.id = m.cpl_id
        WHERE c.curricula_id = ?
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: { cpls, courses, mappings } });
    }

    if (pathname === '/api/matrix/cpl-cpmk' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const cpls = db.prepare(`SELECT id, code, description, category FROM cpls WHERE curricula_id = ? ORDER BY code ASC`).all(curriculumId);
      const cpmks = db.prepare(`
        SELECT c.id, c.code, c.description, c.course_id, cr.code as course_code, cr.name as course_name
        FROM cpmks c
        JOIN courses cr ON cr.id = c.course_id
        WHERE cr.curricula_id = ?
        ORDER BY cr.code ASC, c.code ASC
      `).all(curriculumId);
      const mappings = db.prepare(`
        SELECT m.cpl_id, m.cpmk_id, m.contribution_weight
        FROM cpl_cpmk_mappings m
        JOIN cpls c ON c.id = m.cpl_id
        WHERE c.curricula_id = ?
      `).all(curriculumId);

      // Audit status bobot 100% per CPL
      const audit = {};
      for (const c of cpls) {
        audit[c.id] = validateCplCpmkWeights(c.id);
      }

      return sendJSON(res, 200, { success: true, data: { cpls, cpmks, mappings, audit } });
    }

    if (pathname === '/api/matrix/cpl-cpmk' && method === 'POST') {
      const body = await parseBody(req);
      const { cpl_id, cpmk_id, contribution_weight } = body;
      
      const weight = Number(contribution_weight);
      if (isNaN(weight) || weight < 0) {
        return sendJSON(res, 400, { success: false, message: 'Bobot kontribusi tidak valid.' });
      }

      if (weight === 0) {
        db.prepare(`DELETE FROM cpl_cpmk_mappings WHERE cpl_id = ? AND cpmk_id = ?`).run(cpl_id, cpmk_id);
      } else {
        db.prepare(`
          INSERT INTO cpl_cpmk_mappings (cpl_id, cpmk_id, contribution_weight, updated_at)
          VALUES (?, ?, ?, datetime('now','localtime'))
          ON CONFLICT(cpl_id, cpmk_id) DO UPDATE SET
            contribution_weight = excluded.contribution_weight,
            updated_at = datetime('now','localtime')
        `).run(cpl_id, cpmk_id, weight);
      }

      // Rekalkulasi CPL setelah update mapping
      recalculateAll();

      const validation = validateCplCpmkWeights(cpl_id);
      return sendJSON(res, 200, { 
        success: true, 
        message: 'Pemetaan CPL-CPMK berhasil diperbarui.',
        validation 
      });
    }

    // ==========================================
    // API: CLASSES & ASSESSMENT COMPONENTS
    // ==========================================
    if (pathname === '/api/classes' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const classes = db.prepare(`
        SELECT 
          cls.*,
          cr.code as course_code, cr.name as course_name, cr.sks,
          l.name as lecturer_name,
          (SELECT COUNT(*) FROM class_students WHERE class_id = cls.id) as student_count,
          (SELECT COUNT(*) FROM assessment_components WHERE class_id = cls.id) as component_count
        FROM classes cls
        JOIN courses cr ON cr.id = cls.course_id
        LEFT JOIN lecturers l ON l.id = cls.lecturer_id
        WHERE cr.curricula_id = ?
        ORDER BY cls.academic_year DESC, cr.code ASC
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: classes });
    }

    if (pathname.startsWith('/api/classes/') && pathname.endsWith('/grading') && method === 'GET') {
      const classId = Number(pathname.split('/')[3]);
      
      const cls = db.prepare(`
        SELECT cls.*, cr.code as course_code, cr.name as course_name 
        FROM classes cls
        JOIN courses cr ON cr.id = cls.course_id
        WHERE cls.id = ?
      `).get(classId);

      if (!cls) {
        return sendJSON(res, 404, { success: false, message: 'Kelas tidak ditemukan.' });
      }

      const components = db.prepare(`
        SELECT ac.*, sc.code as sub_cpmk_code, sc.description as sub_cpmk_desc
        FROM assessment_components ac
        JOIN sub_cpmks sc ON sc.id = ac.sub_cpmk_id
        WHERE ac.class_id = ?
        ORDER BY ac.id ASC
      `).all(classId);

      const students = db.prepare(`
        SELECT s.id, s.nim, s.name, s.entry_year, s.gender
        FROM class_students cs
        JOIN students s ON s.id = cs.student_id
        WHERE cs.class_id = ?
        ORDER BY s.nim ASC
      `).all(classId);

      const scores = db.prepare(`
        SELECT sas.* 
        FROM student_assessment_scores sas
        JOIN assessment_components ac ON ac.id = sas.assessment_component_id
        WHERE ac.class_id = ?
      `).all(classId);

      // Capaian CPMK dan CPL mahasiswa di kelas ini
      const cpmkAttainments = db.prepare(`
        SELECT sca.*, c.code as cpmk_code
        FROM student_cpmk_attainments sca
        JOIN cpmks c ON c.id = sca.cpmk_id
        WHERE sca.class_id = ?
      `).all(classId);

      return sendJSON(res, 200, {
        success: true,
        data: {
          class: cls,
          components,
          students,
          scores,
          cpmkAttainments
        }
      });
    }

    if (pathname.startsWith('/api/classes/') && pathname.endsWith('/grading') && method === 'POST') {
      const classId = Number(pathname.split('/')[3]);
      const body = await parseBody(req);
      const { assessment_component_id, student_id, score, feedback } = body;

      const comp = db.prepare(`SELECT max_score FROM assessment_components WHERE id = ?`).get(assessment_component_id);
      if (!comp) {
        return sendJSON(res, 404, { success: false, message: 'Komponen asesmen tidak ditemukan.' });
      }

      const val = validateScoreInput(score, comp.max_score);
      if (!val.isValid) {
        return sendJSON(res, 400, { success: false, message: val.message });
      }

      const upsert = db.prepare(`
        INSERT INTO student_assessment_scores (assessment_component_id, student_id, score, feedback, graded_by, graded_at, updated_at)
        VALUES (?, ?, ?, ?, 1, datetime('now','localtime'), datetime('now','localtime'))
        ON CONFLICT(assessment_component_id, student_id) DO UPDATE SET
          score = excluded.score,
          feedback = excluded.feedback,
          graded_at = datetime('now','localtime'),
          updated_at = datetime('now','localtime')
      `);
      upsert.run(assessment_component_id, student_id, Number(score), feedback || null);

      // Rekalkulasi nilai kelas ini secara otomatis
      recalculateClassAttainments(classId);

      return sendJSON(res, 200, { success: true, message: 'Nilai berhasil disimpan dan capaian OBE diperbarui otomatis.' });
    }

    // ==========================================
    // API: STUDENTS & INDIVIDUAL CPL RADAR
    // ==========================================
    if (pathname === '/api/students' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const students = db.prepare(`
        SELECT 
          s.*,
          sp.name as study_program_name,
          ROUND(AVG(sca.attainment_score), 2) as average_cpl_score
        FROM students s
        JOIN study_programs sp ON sp.id = s.study_program_id
        LEFT JOIN student_cpl_attainments sca ON sca.student_id = s.id
        WHERE s.curricula_id = ?
        GROUP BY s.id
        ORDER BY s.entry_year DESC, s.nim ASC
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: students });
    }

    if (pathname.startsWith('/api/students/') && pathname.endsWith('/analysis') && method === 'GET') {
      const studentId = Number(pathname.split('/')[3]);
      const student = db.prepare(`
        SELECT s.*, sp.name as study_program_name, c.name as curriculum_name
        FROM students s
        JOIN study_programs sp ON sp.id = s.study_program_id
        JOIN curricula c ON c.id = s.curricula_id
        WHERE s.id = ?
      `).get(studentId);

      if (!student) {
        return sendJSON(res, 404, { success: false, message: 'Mahasiswa tidak ditemukan.' });
      }

      // Capaian CPL Mahasiswa
      const cplAttainments = db.prepare(`
        SELECT 
          c.id as cpl_id, c.code, c.description, c.category,
          COALESCE(sca.attainment_score, 0) as attainment_score,
          COALESCE(sca.achievement_category, 'kurang') as achievement_category,
          sca.calculated_at
        FROM cpls c
        LEFT JOIN student_cpl_attainments sca 
          ON sca.cpl_id = c.id AND sca.student_id = ?
        WHERE c.curricula_id = ?
        ORDER BY c.code ASC
      `).all(studentId, student.curricula_id);

      // Detail Capaian CPMK Mahasiswa
      const cpmkAttainments = db.prepare(`
        SELECT 
          c.id, c.code, c.description,
          cr.code as course_code, cr.name as course_name,
          sca.attainment_score, sca.class_id, cls.class_name
        FROM student_cpmk_attainments sca
        JOIN cpmks c ON c.id = sca.cpmk_id
        JOIN courses cr ON cr.id = c.course_id
        JOIN classes cls ON cls.id = sca.class_id
        WHERE sca.student_id = ?
        ORDER BY cr.code ASC, c.code ASC
      `).all(studentId);

      return sendJSON(res, 200, {
        success: true,
        data: {
          student,
          cplAttainments,
          cpmkAttainments
        }
      });
    }

    // ==========================================
    // API: REPORTS & IMPROVEMENT ACTIONS
    // ==========================================
    if (pathname === '/api/reports' && method === 'GET') {
      const curriculumId = Number(parsedUrl.searchParams.get('curriculum_id')) || 1;
      const reports = db.prepare(`
        SELECT r.*, sp.name as prodi_name, u.name as author_name
        FROM cpl_reports r
        JOIN study_programs sp ON sp.id = r.study_program_id
        LEFT JOIN users u ON u.id = r.generated_by
        WHERE r.curricula_id = ?
        ORDER BY r.id DESC
      `).all(curriculumId);

      const actions = db.prepare(`
        SELECT cia.*, c.code as cpl_code, c.description as cpl_desc, u.name as pic_name
        FROM cpl_improvement_actions cia
        JOIN cpls c ON c.id = cia.cpl_id
        LEFT JOIN users u ON u.id = cia.responsible_person
        WHERE c.curricula_id = ?
        ORDER BY cia.id DESC
      `).all(curriculumId);

      return sendJSON(res, 200, { success: true, data: { reports, actions } });
    }

    if (pathname === '/api/reports/improvement' && method === 'POST') {
      const body = await parseBody(req);
      const { cpl_id, issue_description, improvement_plan, target_date, status = 'direncanakan' } = body;

      if (!cpl_id || !issue_description || !improvement_plan) {
        return sendJSON(res, 400, { success: false, message: 'CPL, deskripsi masalah, dan rencana perbaikan wajib diisi.' });
      }

      const cplRow = db.prepare(`SELECT curricula_id FROM cpls WHERE id = ?`).get(cpl_id);
      const reportRow = cplRow
        ? db.prepare(`SELECT id FROM cpl_reports WHERE curricula_id = ? ORDER BY id DESC LIMIT 1`).get(cplRow.curricula_id)
        : null;
      const reportId = reportRow ? reportRow.id : 1;

      const stmt = db.prepare(`
        INSERT INTO cpl_improvement_actions (cpl_report_id, cpl_id, issue_description, improvement_plan, responsible_person, target_date, status)
        VALUES (?, ?, ?, ?, 2, ?, ?)
      `);
      stmt.run(reportId, cpl_id, issue_description.trim(), improvement_plan.trim(), target_date || null, status);

      return sendJSON(res, 201, { success: true, message: 'Rencana perbaikan mutu CPL berhasil disimpan.' });
    }

    // ==========================================
    // SERVE STATIC FILES
    // ==========================================
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);

    // Prevent directory traversal
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      return res.end('403 Forbidden');
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const isVendor = pathname.startsWith('/vendor/');
      const cacheHeader = isVendor ? 'public, max-age=86400' : 'no-cache, must-revalidate';
      res.writeHead(200, { 
        'Content-Type': contentType,
        'Cache-Control': cacheHeader
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // Default SPA fallback to index.html if not an API route
    if (!pathname.startsWith('/api/')) {
      const indexPath = path.join(PUBLIC_DIR, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexPath).pipe(res);
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Endpoint tidak ditemukan.' }));

  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Terjadi kesalahan pada server.', error: err.message }));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(`🏛️ SISTEM PENGUKURAN CPL-OBE (STANDAR AKREDITASI)`);
  console.log(`🛡️ Keamanan: Port Host terisolasi di 127.0.0.1:8586 oleh Docker`);
  console.log(`🚀 Server aktif di internal container port: ${PORT}`);
  console.log(`=======================================================`);
});
