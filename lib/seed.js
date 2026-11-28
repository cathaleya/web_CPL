// lib/seed.js - Seeder Data Riil OBE untuk 3 Program Studi (Pendidikan Seni, PEP, dan PGSD)
const { db, initDatabase } = require('./db');
const { recalculateAll } = require('./obe-calculator');

function seed() {
  console.log('Menginisialisasi skema tabel...');
  initDatabase();

  // Bersihkan seluruh data lama agar ID & relasi konsisten
  db.exec(`
    DELETE FROM cpl_improvement_actions;
    DELETE FROM cpl_reports;
    DELETE FROM student_cpl_attainments;
    DELETE FROM student_cpmk_attainments;
    DELETE FROM student_assessment_scores;
    DELETE FROM assessment_components;
    DELETE FROM class_students;
    DELETE FROM classes;
    DELETE FROM lecturers;
    DELETE FROM students;
    DELETE FROM cpmk_sub_cpmk_mappings;
    DELETE FROM cpl_cpmk_mappings;
    DELETE FROM cpl_course_mappings;
    DELETE FROM sub_cpmks;
    DELETE FROM cpmks;
    DELETE FROM courses;
    DELETE FROM cpls;
    DELETE FROM curricula;
    DELETE FROM study_programs;
    DELETE FROM users;
  `);

  console.log('Menanam data pengguna & 3 Program Studi (Seni, PEP, PGSD)...');

  // 1. Users (Akun Demo & Operasional)
  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password, role, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insertUser.run(1, 'Administrator OBE', 'admin@universitas.ac.id', 'admin123', 'superadmin');
  insertUser.run(2, 'Dr. Bima Santoso, M.Pd.', 'kaprodi@universitas.ac.id', 'kaprodi123', 'kaprodi');
  insertUser.run(3, 'Prof. Dr. Herlina, M.Si.', 'herlina@universitas.ac.id', 'dosen123', 'dosen');
  insertUser.run(4, 'Dr. Gusti Ngurah, M.Sn.', 'gusti@universitas.ac.id', 'dosen123', 'dosen');
  insertUser.run(5, 'Staf Administrasi Akademik', 'admin.prodi@universitas.ac.id', 'adminprodi123', 'admin_prodi');

  // 2. Lecturers
  const insertLecturer = db.prepare(`
    INSERT INTO lecturers (id, user_id, nidn, name, email, phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertLecturer.run(1, 2, '0012057801', 'Dr. Bima Santoso, M.Pd.', 'kaprodi@universitas.ac.id', '081234567890');
  insertLecturer.run(2, 3, '0018098202', 'Prof. Dr. Herlina, M.Si.', 'herlina@universitas.ac.id', '081234567891');
  insertLecturer.run(3, 4, '0024037503', 'Dr. Gusti Ngurah, M.Sn.', 'gusti@universitas.ac.id', '081234567892');

  // Prepared statements untuk seeding modular per Prodi
  const stmtProdi = db.prepare(`INSERT INTO study_programs (id, code, name, degree_level, accreditation_status) VALUES (?, ?, ?, ?, ?)`);
  const stmtCurr = db.prepare(`INSERT INTO curricula (id, study_program_id, name, academic_year_start, academic_year_end, is_active) VALUES (?, ?, ?, ?, ?, 1)`);
  const stmtCpl = db.prepare(`INSERT INTO cpls (id, curricula_id, code, description, category) VALUES (?, ?, ?, ?, ?)`);
  const stmtCourse = db.prepare(`INSERT INTO courses (id, curricula_id, code, name, sks, semester, course_type) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const stmtCpmk = db.prepare(`INSERT INTO cpmks (id, course_id, code, description) VALUES (?, ?, ?, ?)`);
  const stmtSubCpmk = db.prepare(`INSERT INTO sub_cpmks (id, cpmk_id, code, description) VALUES (?, ?, ?, ?)`);
  const stmtCplCourse = db.prepare(`INSERT INTO cpl_course_mappings (cpl_id, course_id, contribution_weight) VALUES (?, ?, ?)`);
  const stmtCplCpmk = db.prepare(`INSERT INTO cpl_cpmk_mappings (cpl_id, cpmk_id, contribution_weight) VALUES (?, ?, ?)`);
  const stmtCpmkSub = db.prepare(`INSERT INTO cpmk_sub_cpmk_mappings (cpmk_id, sub_cpmk_id, contribution_weight) VALUES (?, ?, ?)`);
  const stmtStudent = db.prepare(`INSERT INTO students (id, user_id, study_program_id, curricula_id, nim, name, gender, entry_year, status) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'aktif')`);
  const stmtClass = db.prepare(`INSERT INTO classes (id, course_id, lecturer_id, academic_year, semester, class_name) VALUES (?, ?, ?, '2024/2025', 'ganjil', ?)`);
  const stmtClassStudent = db.prepare(`INSERT INTO class_students (class_id, student_id) VALUES (?, ?)`);
  const stmtComp = db.prepare(`INSERT INTO assessment_components (id, class_id, sub_cpmk_id, name, component_type, max_score, weight) VALUES (?, ?, ?, ?, ?, 100.0, ?)`);
  const stmtScore = db.prepare(`INSERT INTO student_assessment_scores (assessment_component_id, student_id, score, feedback, graded_by, graded_at) VALUES (?, ?, ?, ?, 1, datetime('now','localtime'))`);
  const stmtReport = db.prepare(`INSERT INTO cpl_reports (id, study_program_id, curricula_id, academic_year, semester, report_type, generated_by) VALUES (?, ?, ?, '2024/2025', 'ganjil', 'per_prodi', 2)`);
  const stmtAction = db.prepare(`INSERT INTO cpl_improvement_actions (cpl_report_id, cpl_id, issue_description, improvement_plan, responsible_person, target_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)`);

  // Counter ID unik lintas seluruh prodi
  let seq = { cpl: 1, course: 1, cpmk: 1, sub: 1, student: 1, cls: 1, comp: 1, report: 1 };

  function seedProgram(cfg) {
    stmtProdi.run(cfg.id, cfg.code, cfg.name, cfg.degree, cfg.accreditation);
    stmtCurr.run(cfg.id, cfg.id, cfg.curriculumName, 2024, 2028);

    const cplIds = [];
    for (const c of cfg.cpls) {
      const id = seq.cpl++;
      stmtCpl.run(id, cfg.id, c.code, c.description, c.category);
      cplIds.push(id);
    }

    const courseIds = [];
    for (const cr of cfg.courses) {
      const id = seq.course++;
      stmtCourse.run(id, cfg.id, cr.code, cr.name, cr.sks, cr.semester, cr.type);
      courseIds.push(id);
    }

    const cpmkIds = [];
    for (const cm of cfg.cpmks) {
      const id = seq.cpmk++;
      stmtCpmk.run(id, courseIds[cm.courseIdx], cm.code, cm.description);
      cpmkIds.push(id);
    }

    const subIds = [];
    for (const sb of cfg.subCpmks) {
      const id = seq.sub++;
      stmtSubCpmk.run(id, cpmkIds[sb.cpmkIdx], sb.code, sb.description);
      stmtCpmkSub.run(cpmkIds[sb.cpmkIdx], id, sb.weight);
      subIds.push(id);
    }

    for (const m of cfg.cplCourseMappings) {
      stmtCplCourse.run(cplIds[m[0]], courseIds[m[1]], m[2]);
    }

    for (const m of cfg.cplCpmkMappings) {
      stmtCplCpmk.run(cplIds[m[0]], cpmkIds[m[1]], m[2]);
    }

    const studentIds = [];
    for (const st of cfg.students) {
      const id = seq.student++;
      stmtStudent.run(id, cfg.id, cfg.id, st.nim, st.name, st.gender, st.year);
      studentIds.push(id);
    }

    // Kelas & komponen asesmen per kelas
    for (const cl of cfg.classes) {
      const clsId = seq.cls++;
      stmtClass.run(clsId, courseIds[cl.courseIdx], cl.lecturerId, cl.name);

      for (const stIdx of cl.studentIndices) {
        stmtClassStudent.run(clsId, studentIds[stIdx]);
      }

      const compIds = [];
      for (const cp of cl.components) {
        const compId = seq.comp++;
        stmtComp.run(compId, clsId, subIds[cp.subIdx], cp.name, cp.type, cp.weight);
        compIds.push(compId);
      }

      // Isi nilai realistis untuk setiap mahasiswa di kelas
      cl.studentIndices.forEach((stIdx, pos) => {
        const base = cl.baseScores[pos] || 78;
        compIds.forEach((compId, cPos) => {
          const offset = ((pos * 3 + cPos * 5) % 9) - 3;
          const score = Math.min(96, Math.max(58, base + offset));
          stmtScore.run(compId, studentIds[stIdx], score, 'Asesmen terverifikasi rubrik OBE.');
        });
      });
    }

    // Laporan & CQI Prodi
    const repId = seq.report++;
    stmtReport.run(repId, cfg.id, cfg.id);
    for (const act of cfg.actions) {
      stmtAction.run(repId, cplIds[act.cplIdx], act.issue, act.plan, act.picId, act.targetDate, act.status);
    }
  }

  // =========================================================================
  // PROGRAM STUDI 1: PENDIDIKAN SENI (S1)
  // =========================================================================
  seedProgram({
    id: 1,
    code: 'SENI-S1',
    name: 'Pendidikan Seni',
    degree: 'S1',
    accreditation: 'Unggul (LAMDIK)',
    curriculumName: 'Kurikulum OBE Pendidikan Seni 2024',
    cpls: [
      { code: 'CPL-01', category: 'sikap', description: 'Menunjukkan sikap etis, kepekaan estetis, dan penghargaan terhadap keberagaman seni budaya Nusantara dalam berkarya dan mendidik.' },
      { code: 'CPL-02', category: 'pengetahuan', description: 'Menguasai konsep teoretis estetika, sejarah seni, semiotika karya, dan metodologi penciptaan serta pengkajian seni.' },
      { code: 'CPL-03', category: 'keterampilan_umum', description: 'Mampu menerapkan pemikiran logis, kritis, dan inovatif dalam riset artistik, kuratorial, serta publikasi ilmiah atau pertunjukan seni.' },
      { code: 'CPL-04', category: 'keterampilan_khusus', description: 'Mampu merancang, mengeksekusi, dan menyajikan karya seni orisinal berbasis teknik studio, media digital, serta pedagogi seni.' },
      { code: 'CPL-05', category: 'kemandirian', description: 'Mampu berkolaborasi lintas disiplin dalam ekosistem industri kreatif, kewirausahaan seni, dan manajemen pameran/pertunjukan.' }
    ],
    courses: [
      { code: 'SNR-201', name: 'Estetika, Sejarah & Kritik Seni', sks: 3, semester: 2, type: 'wajib' },
      { code: 'SNR-301', name: 'Praktik Studio & Penciptaan Karya', sks: 4, semester: 3, type: 'praktikum' },
      { code: 'SNR-401', name: 'Kuratorial, Pameran & Pedagogi Seni', sks: 3, semester: 4, type: 'wajib' }
    ],
    cpmks: [
      { courseIdx: 0, code: 'CPMK-1', description: 'Menganalisis aliran estetika klasik, modern, dan kontemporer dalam karya seni Nusantara dan global.' },
      { courseIdx: 1, code: 'CPMK-2', description: 'Mengeksplorasi teknik, medium, dan komposisi artistik untuk menghasilkan rancangan karya orisinal.' },
      { courseIdx: 1, code: 'CPMK-3', description: 'Mewujudkan karya seni utuh berbasis konsep riset artistik dengan standar teknik studio yang matang.' },
      { courseIdx: 2, code: 'CPMK-4', description: 'Menyusun naskah kuratorial, kritik seni berbasis bukti, serta mengelola pameran/pertunjukan edukatif.' }
    ],
    subCpmks: [
      { cpmkIdx: 0, code: 'Sub-CPMK 1.1', weight: 50, description: 'Menelaah konsep estetika dan nilai budaya dalam karya seni.' },
      { cpmkIdx: 0, code: 'Sub-CPMK 1.2', weight: 50, description: 'Menyusun kritik seni deskriptif dan interpretatif.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.1', weight: 50, description: 'Membuat studi sketsa, eksplorasi medium, dan konsep karya.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.2', weight: 50, description: 'Mempresentasikan proposal gagasan artistik secara logis.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.1', weight: 60, description: 'Mengeksekusi karya akhir studio/pertunjukan sesuai rubrik mutu.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.2', weight: 40, description: 'Mendokumentasikan proses penciptaan dalam portofolio karya.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.1', weight: 50, description: 'Menulis teks kuratorial pameran/pertunjukan.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.2', weight: 50, description: 'Mengelola tata pamer dan presentasi publik karya seni.' }
    ],
    cplCourseMappings: [
      [0, 0, 50], [0, 2, 50],
      [1, 0, 70], [1, 2, 30],
      [2, 0, 40], [2, 2, 60],
      [3, 1, 100],
      [4, 1, 40], [4, 2, 60]
    ],
    cplCpmkMappings: [
      [0, 0, 100],
      [1, 0, 70], [1, 3, 30],
      [2, 0, 40], [2, 3, 60],
      [3, 1, 40], [3, 2, 60],
      [4, 2, 40], [4, 3, 60]
    ],
    students: [
      { nim: '230201001', name: 'Raka Pratama Wijaya', gender: 'L', year: 2023 },
      { nim: '230201002', name: 'Nadia Kirana Larasati', gender: 'P', year: 2023 },
      { nim: '230201003', name: 'Bagas Adhi Nugroho', gender: 'L', year: 2023 },
      { nim: '240201001', name: 'Sekar Ayu Puspita', gender: 'P', year: 2024 },
      { nim: '240201002', name: 'Dimas Arya Saputra', gender: 'L', year: 2024 },
      { nim: '240201003', name: 'Citra Dewi Lestari', gender: 'P', year: 2024 }
    ],
    classes: [
      {
        courseIdx: 1, lecturerId: 3, name: 'SNR-301 Kelas A (Studio)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [87, 84, 77, 85, 72, 69],
        components: [
          { subIdx: 2, name: 'Tugas Proses: Sketsa & Eksplorasi Medium', type: 'tugas', weight: 20 },
          { subIdx: 3, name: 'UTS: Presentasi Konsep & Proposal Karya', type: 'uts', weight: 25 },
          { subIdx: 4, name: 'UAS: Karya Utama Studio / Pertunjukan', type: 'uas', weight: 40 },
          { subIdx: 5, name: 'Portofolio & Refleksi Proses Kreatif', type: 'praktikum', weight: 15 }
        ]
      },
      {
        courseIdx: 0, lecturerId: 3, name: 'SNR-201 Kelas A (Estetika)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [85, 82, 74, 80, 70, 67],
        components: [
          { subIdx: 0, name: 'Kuis & Telaah Estetika Nusantara', type: 'kuis', weight: 40 },
          { subIdx: 1, name: 'UAS: Esai Kritik Seni Berbasis Bukti', type: 'uas', weight: 60 }
        ]
      },
      {
        courseIdx: 2, lecturerId: 2, name: 'SNR-401 Kelas A (Kuratorial)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [86, 83, 76, 81, 73, 68],
        components: [
          { subIdx: 6, name: 'Tugas Naskah Kuratorial Pameran', type: 'tugas', weight: 50 },
          { subIdx: 7, name: 'UAS: Manajemen Pameran & Apresiasi Publik', type: 'uas', weight: 50 }
        ]
      }
    ],
    actions: [
      {
        cplIdx: 2,
        issue: 'Kemampuan penulisan naskah kuratorial dan kritik seni analitis (CPL-03) masih perlu penguatan struktur argumentasi.',
        plan: 'Mengadakan klinik penulisan esai kritik seni dan bedah katalog pameran bersama kurator tamu.',
        picId: 4, targetDate: '2025-05-15', status: 'berjalan'
      }
    ]
  });

  // =========================================================================
  // PROGRAM STUDI 2: PENELITIAN DAN EVALUASI PENDIDIKAN / PEP (S2)
  // =========================================================================
  seedProgram({
    id: 2,
    code: 'PEP-S2',
    name: 'Penelitian dan Evaluasi Pendidikan (PEP)',
    degree: 'S2',
    accreditation: 'Unggul (LAMDIK)',
    curriculumName: 'Kurikulum OBE Magister PEP 2024',
    cpls: [
      { code: 'CPL-01', category: 'sikap', description: 'Menjunjung tinggi etika penelitian, integritas akademik, dan objektivitas dalam pengukuran serta evaluasi pendidikan.' },
      { code: 'CPL-02', category: 'pengetahuan', description: 'Menguasai teori pengukuran modern (CTT, IRT, dan Model Rasch) serta kerangka evaluasi program dan kebijakan pendidikan.' },
      { code: 'CPL-03', category: 'keterampilan_umum', description: 'Mampu merancang penelitian kuantitatif, kualitatif, dan mixed-methods dengan analisis statistik multivariat yang akurat.' },
      { code: 'CPL-04', category: 'keterampilan_khusus', description: 'Mampu mengembangkan, mengkalibrasi, dan memvalidasi instrumen asesmen kognitif dan non-kognitif bebas bias (DIF).' },
      { code: 'CPL-05', category: 'kemandirian', description: 'Mampu menghasilkan publikasi ilmiah bereputasi dan rekomendasi kebijakan berbasis bukti untuk peningkatan mutu pendidikan.' }
    ],
    courses: [
      { code: 'PEP-601', name: 'Teori Pengukuran & Psikometri (CTT, IRT, Rasch)', sks: 3, semester: 1, type: 'wajib' },
      { code: 'PEP-602', name: 'Evaluasi Program & Kebijakan Pendidikan', sks: 3, semester: 2, type: 'wajib' },
      { code: 'PEP-603', name: 'Analisis Multivariat & Pemodelan SEM', sks: 3, semester: 2, type: 'wajib' }
    ],
    cpmks: [
      { courseIdx: 0, code: 'CPMK-1', description: 'Membandingkan asumsi teori tes klasik (CTT) dan teori respon butir (IRT/Rasch) secara matematis.' },
      { courseIdx: 0, code: 'CPMK-2', description: 'Mengkalibrasi butir instrumen, menganalisis fit statistic, Wright Map, dan Differential Item Functioning (DIF).' },
      { courseIdx: 1, code: 'CPMK-3', description: 'Merancang model evaluasi program pendidikan (CIPP, Kirkpatrick, Stake) untuk pengambilan keputusan.' },
      { courseIdx: 2, code: 'CPMK-4', description: 'Mengoperasikan analisis CFA/SEM dan menyusun manuskrip artikel ilmiah siap publikasi.' }
    ],
    subCpmks: [
      { cpmkIdx: 0, code: 'Sub-CPMK 1.1', weight: 50, description: 'Menelaah keterbatasan CTT dan keunggulan invariansi pengukuran Rasch.' },
      { cpmkIdx: 0, code: 'Sub-CPMK 1.2', weight: 50, description: 'Menguji reliabilitas alpha, omega, dan person/item separation.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.1', weight: 50, description: 'Mengestimasi parameter butir dan membaca Infit/Outfit MNSQ.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.2', weight: 50, description: 'Mendeteksi bias butir (DIF) lintas gender atau wilayah.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.1', weight: 50, description: 'Menyusun matrik kriteria dan instrumen evaluasi program.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.2', weight: 50, description: 'Menyajikan laporan eksekutif rekomendasi evaluasi.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.1', weight: 50, description: 'Menguji kecocokan model CFA/SEM pada data empiris.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.2', weight: 50, description: 'Menulis artikel ilmiah hasil analisis psikometri/evaluasi.' }
    ],
    cplCourseMappings: [
      [0, 0, 50], [0, 1, 50],
      [1, 0, 70], [1, 1, 30],
      [2, 0, 40], [2, 2, 60],
      [3, 0, 60], [3, 1, 40],
      [4, 1, 40], [4, 2, 60]
    ],
    cplCpmkMappings: [
      [0, 0, 100],
      [1, 0, 60], [1, 2, 40],
      [2, 1, 40], [2, 3, 60],
      [3, 1, 70], [3, 2, 30],
      [4, 2, 40], [4, 3, 60]
    ],
    students: [
      { nim: '230502001', name: 'Andi Kurniawan, S.Pd.', gender: 'L', year: 2023 },
      { nim: '230502002', name: 'Ratna Sari Dewi, S.Pd.', gender: 'P', year: 2023 },
      { nim: '230502003', name: 'Hendra Wijaya, S.Si.', gender: 'L', year: 2023 },
      { nim: '240502001', name: 'Maya Putri Anggraini, S.Pd.', gender: 'P', year: 2024 },
      { nim: '240502002', name: 'Faisal Rahman, S.Pd.', gender: 'L', year: 2024 },
      { nim: '240502003', name: 'Novianti Kusuma, S.Psi.', gender: 'P', year: 2024 }
    ],
    classes: [
      {
        courseIdx: 0, lecturerId: 2, name: 'PEP-601 Kelas A (Psikometri)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [89, 86, 80, 84, 75, 78],
        components: [
          { subIdx: 0, name: 'Tugas 1: Komparasi Teori CTT vs Rasch', type: 'tugas', weight: 20 },
          { subIdx: 1, name: 'Kuis 1: Estimasi Reliabilitas Alpha & Omega', type: 'kuis', weight: 20 },
          { subIdx: 2, name: 'UTS: Kalibrasi Rasch & Wright Map (R/Winsteps)', type: 'uts', weight: 30 },
          { subIdx: 3, name: 'UAS: Audit DIF & Validitas Konstruk Instrumen', type: 'uas', weight: 30 }
        ]
      },
      {
        courseIdx: 1, lecturerId: 1, name: 'PEP-602 Kelas A (Evaluasi)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [86, 84, 78, 82, 74, 76],
        components: [
          { subIdx: 4, name: 'UTS: Desain Matriks Evaluasi Program CIPP', type: 'uts', weight: 50 },
          { subIdx: 5, name: 'UAS: Laporan Rekomendasi Kebijakan', type: 'uas', weight: 50 }
        ]
      },
      {
        courseIdx: 2, lecturerId: 2, name: 'PEP-603 Kelas A (SEM)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [88, 85, 79, 81, 72, 74],
        components: [
          { subIdx: 6, name: 'Praktikum: Pengujian Goodness of Fit SEM', type: 'praktikum', weight: 50 },
          { subIdx: 7, name: 'UAS: Draf Manuskrip Artikel Scopus/Sinta', type: 'uas', weight: 50 }
        ]
      }
    ],
    actions: [
      {
        cplIdx: 2,
        issue: 'Sebagian mahasiswa angkatan 2024 memerlukan pendampingan tambahan dalam sintaks R untuk pemodelan SEM dan pengujian invariansi.',
        plan: 'Menyelenggarakan klinik analisis data menggunakan R (lavaan & TAM) selama 4 sesi praktikum intensif.',
        picId: 3, targetDate: '2025-04-30', status: 'direncanakan'
      }
    ]
  });

  // =========================================================================
  // PROGRAM STUDI 3: PENDIDIKAN GURU SEKOLAH DASAR / PGSD (S1)
  // =========================================================================
  seedProgram({
    id: 3,
    code: 'PGSD-S1',
    name: 'Pendidikan Guru Sekolah Dasar (PGSD)',
    degree: 'S1',
    accreditation: 'Unggul (LAMDIK)',
    curriculumName: 'Kurikulum OBE PGSD 2024',
    cpls: [
      { code: 'CPL-01', category: 'sikap', description: 'Menunjukkan keteladanan pendidik, akhlak mulia, serta komitmen terhadap nilai Profil Pelajar Pancasila di Sekolah Dasar.' },
      { code: 'CPL-02', category: 'pengetahuan', description: 'Menguasai konsep keilmuan bidang studi SD (Bahasa, Matematika, IPA, IPS, PPKn) dan pedagogi perkembangan anak usia dini-dasar.' },
      { code: 'CPL-03', category: 'keterampilan_umum', description: 'Mampu memanfaatkan literasi digital, teknologi pembelajaran, dan pemikiran kritis untuk memecahkan masalah pembelajaran di SD.' },
      { code: 'CPL-04', category: 'keterampilan_khusus', description: 'Mampu merancang modul ajar/RPP tematik, melaksanakan pembelajaran aktif, dan melakukan asesmen formatif/diagnostik siswa SD.' },
      { code: 'CPL-05', category: 'kemandirian', description: 'Mampu mengelola kelas inklusif secara mandiri, reflektif, dan berkolaborasi efektif dengan orang tua serta komite sekolah.' }
    ],
    courses: [
      { code: 'PGSD-201', name: 'Pembelajaran Tematik Terpadu SD', sks: 3, semester: 3, type: 'wajib' },
      { code: 'PGSD-301', name: 'Asesmen Pembelajaran & Diagnostik SD', sks: 3, semester: 4, type: 'wajib' },
      { code: 'PGSD-302', name: 'Pengembangan Media & Bahan Ajar Digital SD', sks: 3, semester: 5, type: 'praktikum' }
    ],
    cpmks: [
      { courseIdx: 0, code: 'CPMK-1', description: 'Mengintegrasikan materi lintas mata pelajaran SD ke dalam skenario pembelajaran tematik terpadu.' },
      { courseIdx: 1, code: 'CPMK-2', description: 'Merancang instrumen asesmen formatif, sumatif, dan rubrik penilaian autentik siswa SD.' },
      { courseIdx: 1, code: 'CPMK-3', description: 'Menganalisis hasil asesmen diagnostik kesulitan belajar membaca, menulis, dan berhitung (Calistung).' },
      { courseIdx: 2, code: 'CPMK-4', description: 'Mengembangkan media pembelajaran interaktif berbasis digital yang ramah anak dan inklusif.' }
    ],
    subCpmks: [
      { cpmkIdx: 0, code: 'Sub-CPMK 1.1', weight: 50, description: 'Memetakan capaian pembelajaran lintas mapel SD.' },
      { cpmkIdx: 0, code: 'Sub-CPMK 1.2', weight: 50, description: 'Menyusun modul ajar tematik berbasis Kurikulum Merdeka.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.1', weight: 50, description: 'Menyusun kisi-kisi soal HOTS dan rubrik unjuk kerja siswa SD.' },
      { cpmkIdx: 1, code: 'Sub-CPMK 2.2', weight: 50, description: 'Melaksanakan simulasi asesmen autentik di kelas mikro.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.1', weight: 50, description: 'Mengidentifikasi profil kesulitan belajar siswa melalui tes diagnostik.' },
      { cpmkIdx: 2, code: 'Sub-CPMK 3.2', weight: 50, description: 'Merancang program pembelajaran remedial dan pengayaan.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.1', weight: 50, description: 'Merancang prototipe media belajar interaktif SD.' },
      { cpmkIdx: 3, code: 'Sub-CPMK 4.2', weight: 50, description: 'Menguji kelayakan media pembelajaran pada siswa SD.' }
    ],
    cplCourseMappings: [
      [0, 0, 50], [0, 1, 50],
      [1, 0, 70], [1, 1, 30],
      [2, 1, 40], [2, 2, 60],
      [3, 0, 40], [3, 1, 60],
      [4, 1, 50], [4, 2, 50]
    ],
    cplCpmkMappings: [
      [0, 0, 100],
      [1, 0, 60], [1, 1, 40],
      [2, 2, 40], [2, 3, 60],
      [3, 1, 50], [3, 2, 50],
      [4, 2, 50], [4, 3, 50]
    ],
    students: [
      { nim: '230301001', name: 'Putri Amelia Sari', gender: 'P', year: 2023 },
      { nim: '230301002', name: 'Rizki Ramadhan', gender: 'L', year: 2023 },
      { nim: '230301003', name: 'Aulia Zahra Khairunnisa', gender: 'P', year: 2023 },
      { nim: '240301001', name: 'Bayu Segara Putra', gender: 'L', year: 2024 },
      { nim: '240301002', name: 'Indah Permatasari', gender: 'P', year: 2024 },
      { nim: '240301003', name: 'Taufik Hidayat', gender: 'L', year: 2024 }
    ],
    classes: [
      {
        courseIdx: 1, lecturerId: 1, name: 'PGSD-301 Kelas A (Asesmen SD)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [86, 78, 88, 80, 83, 71],
        components: [
          { subIdx: 2, name: 'Tugas 1: Kisi-Kisi Soal HOTS & Rubrik SD', type: 'tugas', weight: 25 },
          { subIdx: 3, name: 'UTS: Praktik Asesmen Autentik Microteaching', type: 'uts', weight: 25 },
          { subIdx: 4, name: 'Praktikum: Tes Diagnostik Kesulitan Calistung', type: 'praktikum', weight: 25 },
          { subIdx: 5, name: 'UAS: Rancangan Program Remedial & Pengayaan', type: 'uas', weight: 25 }
        ]
      },
      {
        courseIdx: 0, lecturerId: 1, name: 'PGSD-201 Kelas A (Tematik SD)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [84, 77, 86, 79, 82, 73],
        components: [
          { subIdx: 0, name: 'Tugas Pemetaan CP Lintas Mapel', type: 'tugas', weight: 40 },
          { subIdx: 1, name: 'UAS: Modul Ajar Tematik Terpadu', type: 'uas', weight: 60 }
        ]
      },
      {
        courseIdx: 2, lecturerId: 2, name: 'PGSD-302 Kelas A (Media Digital)',
        studentIndices: [0, 1, 2, 3, 4, 5],
        baseScores: [85, 79, 87, 82, 84, 74],
        components: [
          { subIdx: 6, name: 'UTS: Prototipe Media Digital Interaktif', type: 'uts', weight: 50 },
          { subIdx: 7, name: 'UAS: Uji Kelayakan Media di SD Mitra', type: 'uas', weight: 50 }
        ]
      }
    ],
    actions: [
      {
        cplIdx: 3,
        issue: 'Kemampuan merancang instrumen diagnostik kesulitan belajar numerasi awal (CPL-04) masih bervariasi pada mahasiswa angkatan 2024.',
        plan: 'Penambahan studi kasus asesmen diagnostik langsung di sekolah dasar mitra pada pertengahan semester.',
        picId: 2, targetDate: '2025-05-20', status: 'berjalan'
      }
    ]
  });

  console.log('Menjalankan engine kalkulasi otomatis OBE untuk 3 Program Studi (Seni, PEP, PGSD)...');
  recalculateAll();
  console.log('✅ Seeding data OBE 3 Prodi (Pendidikan Seni, PEP, PGSD) berhasil 100%!');
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
