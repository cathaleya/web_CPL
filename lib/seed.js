// lib/seed.js - Seeder Data Riil OBE, Kurikulum, CPL, Pemetaan, dan Penilaian
const { db, initDatabase } = require('./db');
const { recalculateAll } = require('./obe-calculator');

function seed() {
  console.log('Menginisialisasi skema tabel...');
  initDatabase();

  // Bersihkan data lama jika ada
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

  console.log('Menanam data pengguna & master akademik...');

  // 1. Users
  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password, role, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insertUser.run(1, 'Administrator OBE', 'admin@universitas.ac.id', 'admin123', 'superadmin');
  insertUser.run(2, 'Dr. Bima Santoso, M.Pd., Kons.', 'kaprodi.bk@universitas.ac.id', 'kaprodi123', 'kaprodi');
  insertUser.run(3, 'Prof. Dr. Herlina, M.Si.', 'herlina@universitas.ac.id', 'dosen123', 'dosen');
  insertUser.run(4, 'Dr. Gusti Ngurah, Ph.D.', 'gusti@universitas.ac.id', 'dosen123', 'dosen');
  insertUser.run(5, 'Staf Administrasi Akademik', 'admin.prodi@universitas.ac.id', 'adminprodi123', 'admin_prodi');

  // 2. Study Programs
  const insertProdi = db.prepare(`
    INSERT INTO study_programs (id, code, name, degree_level, accreditation_status)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertProdi.run(1, 'BK-S1', 'Bimbingan dan Konseling', 'S1', 'Unggul (LAMDIK)');
  insertProdi.run(2, 'TIF-S1', 'Teknik Informatika', 'S1', 'Unggul (LAM-INFOKOM)');

  // 3. Curricula
  const insertCurricula = db.prepare(`
    INSERT INTO curricula (id, study_program_id, name, academic_year_start, academic_year_end, is_active)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCurricula.run(1, 1, 'Kurikulum OBE Bimbingan Konseling 2024', 2024, 2028, 1);
  insertCurricula.run(2, 2, 'Kurikulum OBE Teknik Informatika 2024', 2024, 2028, 1);

  // 4. CPLs untuk Kurikulum 1 (BK)
  const insertCpl = db.prepare(`
    INSERT INTO cpls (id, curricula_id, code, description, category)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertCpl.run(1, 1, 'CPL-01', 'Bertakwa kepada Tuhan YME dan menunjukkan etika moral akademik serta integritas konselor.', 'sikap');
  insertCpl.run(2, 1, 'CPL-02', 'Menguasai konsep teoretis psikologi perkembangan, asesmen individual, dan psikodiagnostik pendidikan.', 'pengetahuan');
  insertCpl.run(3, 1, 'CPL-03', 'Mampu menerapkan pemikiran logis, kritis, dan sistematis dalam analisis data empiris konseling.', 'keterampilan_umum');
  insertCpl.run(4, 1, 'CPL-04', 'Mampu merancang, mengadministrasikan, dan menginterpretasikan instrumen asesmen tes dan non-tes berbasis data.', 'keterampilan_khusus');
  insertCpl.run(5, 1, 'CPL-05', 'Mampu menyelenggarakan layanan bimbingan konseling individual dan kelompok berbasis bukti (evidence-based).', 'keterampilan_khusus');
  insertCpl.run(6, 1, 'CPL-06', 'Mampu mengambil keputusan secara mandiri, akuntabel, dan bertanggung jawab atas hasil evaluasi bimbingan.', 'kemandirian');

  // 5. Courses untuk Kurikulum 1
  const insertCourse = db.prepare(`
    INSERT INTO courses (id, curricula_id, code, name, sks, semester, course_type)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertCourse.run(1, 1, 'BK-301', 'Asesmen dan Evaluasi BK', 3, 3, 'wajib');
  insertCourse.run(2, 1, 'BK-302', 'Layanan Konseling Berbasis Data', 3, 3, 'wajib');
  insertCourse.run(3, 1, 'BK-401', 'Praktikum Asesmen Psikologis', 4, 4, 'praktikum');
  insertCourse.run(4, 1, 'BK-201', 'Teori Kepribadian dan Konseling', 3, 2, 'wajib');

  // 6. CPMKs untuk BK-301 (Asesmen dan Evaluasi BK)
  const insertCpmk = db.prepare(`
    INSERT INTO cpmks (id, course_id, code, description)
    VALUES (?, ?, ?, ?)
  `);
  insertCpmk.run(1, 1, 'CPMK-1', 'Menguasai konsep dasar asesmen, etika pengukuran, dan standarisasi instrumen konseling.');
  insertCpmk.run(2, 1, 'CPMK-2', 'Mampu merancang instrumen inventori dan pedoman wawancara asesmen kebutuhan peserta didik.');
  insertCpmk.run(3, 1, 'CPMK-3', 'Mampu mengolah, menganalisis, dan menyajikan profil data asesmen untuk formulasi program konseling.');

  // CPMKs untuk BK-302
  insertCpmk.run(4, 2, 'CPMK-1', 'Mampu merumuskan program bimbingan berdasarkan bukti empiris hasil asesmen kebutuhan.');
  insertCpmk.run(5, 2, 'CPMK-2', 'Mampu mengevaluasi ketercapaian program layanan konseling secara akuntabel.');

  // 7. Sub-CPMKs untuk BK-301
  const insertSubCpmk = db.prepare(`
    INSERT INTO sub_cpmks (id, cpmk_id, code, description)
    VALUES (?, ?, ?, ?)
  `);
  insertSubCpmk.run(1, 1, 'Sub-CPMK 1.1', 'Menjelaskan perbedaan asesmen tes dan non-tes serta kode etik asesmen.');
  insertSubCpmk.run(2, 1, 'Sub-CPMK 1.2', 'Menelaah validitas isi dan reliabilitas instrumen asesmen psikologis.');
  insertSubCpmk.run(3, 2, 'Sub-CPMK 2.1', 'Menyusun kisi-kisi instrumen asesmen masalah belajar dan karier.');
  insertSubCpmk.run(4, 2, 'Sub-CPMK 2.2', 'Menulis butir instrumen skala psikologis bebas bias.');
  insertSubCpmk.run(5, 3, 'Sub-CPMK 3.1', 'Melakukan skoring dan tabulasi hasil pengukuran kebutuhan konseli.');
  insertSubCpmk.run(6, 3, 'Sub-CPMK 3.2', 'Menyusun laporan profil psikologis individual dan sintesis kelas.');

  // Sub-CPMKs untuk BK-302 (CPMK 4 & 5)
  insertSubCpmk.run(7, 4, 'Sub-CPMK 4.1', 'Merumuskan rencana intervensi konseling berbasis profil hasil asesmen.');
  insertSubCpmk.run(8, 4, 'Sub-CPMK 4.2', 'Mengimplementasikan teknik konseling berbasis bukti empiris.');
  insertSubCpmk.run(9, 5, 'Sub-CPMK 5.1', 'Mengevaluasi efektivitas layanan konseling dengan instrumen evaluasi proses.');
  insertSubCpmk.run(10, 5, 'Sub-CPMK 5.2', 'Menyusun akuntabilitas laporan evaluasi hasil konseling individual.');

  // 8. Pemetaan CPL ke Mata Kuliah (cpl_course_mappings)
  const insertCplCourse = db.prepare(`
    INSERT INTO cpl_course_mappings (cpl_id, course_id, contribution_weight)
    VALUES (?, ?, ?)
  `);
  insertCplCourse.run(2, 1, 40.0); // CPL-02 didukung BK-301 bobot 40%
  insertCplCourse.run(4, 1, 60.0); // CPL-04 didukung BK-301 bobot 60%
  insertCplCourse.run(3, 1, 30.0);
  insertCplCourse.run(5, 2, 70.0);
  insertCplCourse.run(6, 2, 50.0);

  // 9. Pemetaan CPL ke CPMK (cpl_cpmk_mappings) - Total bobot = 100% per CPL!
  const insertCplCpmk = db.prepare(`
    INSERT INTO cpl_cpmk_mappings (cpl_id, cpmk_id, contribution_weight)
    VALUES (?, ?, ?)
  `);
  // Untuk CPL-02 (Pengetahuan Asesmen): didukung CPMK-1 (50%) dan CPMK-2 (50%) = 100%
  insertCplCpmk.run(2, 1, 50.0);
  insertCplCpmk.run(2, 2, 50.0);

  // Untuk CPL-04 (Keterampilan Khusus Merancang & Mengadministrasikan): didukung CPMK-2 (40%) dan CPMK-3 (60%) = 100%
  insertCplCpmk.run(4, 2, 40.0);
  insertCplCpmk.run(4, 3, 60.0);

  // Untuk CPL-03 (Pemikiran Kritis): didukung CPMK-3 (60%) dan CPMK-5 (40%) = 100%
  insertCplCpmk.run(3, 3, 60.0);
  insertCplCpmk.run(3, 5, 40.0);

  // Untuk CPL-05 (Layanan Berbasis Bukti): didukung CPMK-4 (60%) dan CPMK-5 (40%) = 100%
  insertCplCpmk.run(5, 4, 60.0);
  insertCplCpmk.run(5, 5, 40.0);

  // Untuk CPL-01 (Sikap & Etika): didukung CPMK-1 (100%) = 100%
  insertCplCpmk.run(1, 1, 100.0);

  // Untuk CPL-06 (Kemandirian): didukung CPMK-3 (50%) dan CPMK-5 (50%) = 100%
  insertCplCpmk.run(6, 3, 50.0);
  insertCplCpmk.run(6, 5, 50.0);

  // 10. Pemetaan CPMK ke Sub-CPMK (cpmk_sub_cpmk_mappings)
  const insertCpmkSub = db.prepare(`
    INSERT INTO cpmk_sub_cpmk_mappings (cpmk_id, sub_cpmk_id, contribution_weight)
    VALUES (?, ?, ?)
  `);
  insertCpmkSub.run(1, 1, 50.0);
  insertCpmkSub.run(1, 2, 50.0);
  insertCpmkSub.run(2, 3, 50.0);
  insertCpmkSub.run(2, 4, 50.0);
  insertCpmkSub.run(3, 5, 50.0);
  insertCpmkSub.run(3, 6, 50.0);
  insertCpmkSub.run(4, 7, 50.0);
  insertCpmkSub.run(4, 8, 50.0);
  insertCpmkSub.run(5, 9, 50.0);
  insertCpmkSub.run(5, 10, 50.0);

  // 11. Lecturers
  const insertLecturer = db.prepare(`
    INSERT INTO lecturers (id, user_id, nidn, name, email, phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertLecturer.run(1, 2, '0012057801', 'Dr. Bima Santoso, M.Pd., Kons.', 'kaprodi.bk@universitas.ac.id', '081234567890');
  insertLecturer.run(2, 3, '0018098202', 'Prof. Dr. Herlina, M.Si.', 'herlina@universitas.ac.id', '081234567891');
  insertLecturer.run(3, 4, '0024037503', 'Dr. Gusti Ngurah, Ph.D.', 'gusti@universitas.ac.id', '081234567892');

  // 12. Students (12 Mahasiswa angkatan 2023 & 2024)
  const insertStudent = db.prepare(`
    INSERT INTO students (id, user_id, study_program_id, curricula_id, nim, name, gender, entry_year, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const studentData = [
    [1, null, 1, 1, '230101001', 'Ahmad Fauzan Pratama', 'L', 2023, 'aktif'],
    [2, null, 1, 1, '230101002', 'Siti Nurhaliza Putri', 'P', 2023, 'aktif'],
    [3, null, 1, 1, '230101003', 'Rizky Maulana Hakim', 'L', 2023, 'aktif'],
    [4, null, 1, 1, '230101004', 'Dewa Ayu Saraswati', 'P', 2023, 'aktif'],
    [5, null, 1, 1, '230101005', 'Muhammad Fadhil Akbar', 'L', 2023, 'aktif'],
    [6, null, 1, 1, '230101006', 'Anisa Rahmawati Dewi', 'P', 2023, 'aktif'],
    [7, null, 1, 1, '240101001', 'Budi Santoso Wibowo', 'L', 2024, 'aktif'],
    [8, null, 1, 1, '240101002', 'Cantika Putri Maharani', 'P', 2024, 'aktif'],
    [9, null, 1, 1, '240101003', 'Dimas Anggara Yudha', 'L', 2024, 'aktif'],
    [10, null, 1, 1, '240101004', 'Eka Safitri Wulandari', 'P', 2024, 'aktif'],
    [11, null, 1, 1, '240101005', 'Farhan Maulana Yusuf', 'L', 2024, 'aktif'],
    [12, null, 1, 1, '240101006', 'Gita Permata Kusuma', 'P', 2024, 'aktif']
  ];
  for (const s of studentData) {
    insertStudent.run(...s);
  }

  // 13. Classes
  const insertClass = db.prepare(`
    INSERT INTO classes (id, course_id, lecturer_id, academic_year, semester, class_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertClass.run(1, 1, 1, '2024/2025', 'ganjil', 'Kelas A');
  insertClass.run(2, 1, 2, '2024/2025', 'ganjil', 'Kelas B');
  insertClass.run(3, 2, 3, '2024/2025', 'ganjil', 'Kelas A');

  // 14. Class Students (Enroll mahasiswa ke Kelas 1 dan Kelas 3)
  const insertClassStudent = db.prepare(`
    INSERT INTO class_students (class_id, student_id)
    VALUES (?, ?)
  `);
  // Kelas 1 (BK-301 A): mahasiswa 1 s/d 6 (angkatan 2023)
  for (let sid = 1; sid <= 6; sid++) {
    insertClassStudent.run(1, sid);
    insertClassStudent.run(3, sid);
  }
  // Kelas 2 (BK-301 B): mahasiswa 7 s/d 12 (angkatan 2024)
  for (let sid = 7; sid <= 12; sid++) {
    insertClassStudent.run(2, sid);
  }

  // 15. Assessment Components (Komponen Penilaian Kelas 1 - BK-301 A)
  const insertComponent = db.prepare(`
    INSERT INTO assessment_components (id, class_id, sub_cpmk_id, name, component_type, max_score, weight)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertComponent.run(1, 1, 1, 'Tugas 1: Telaah Kode Etik & Ragam Asesmen', 'tugas', 100.0, 15.0);
  insertComponent.run(2, 1, 2, 'Kuis 1: Pengujian Validitas & Reliabilitas', 'kuis', 100.0, 15.0);
  insertComponent.run(3, 1, 3, 'UTS: Desain Kisi-Kisi & Instrumen Non-Tes', 'uts', 100.0, 25.0);
  insertComponent.run(4, 1, 4, 'Praktik: Uji Keterbacaan Butir & Redaksi Skala', 'praktikum', 100.0, 20.0);
  insertComponent.run(5, 1, 5, 'Tugas 2: Skoring & Tabulasi Data Konseli', 'tugas', 100.0, 10.0);
  insertComponent.run(6, 1, 6, 'UAS: Portofolio Laporan Profil Asesmen Konseli', 'uas', 100.0, 15.0);

  // Komponen untuk Kelas 2 (BK-301 Kelas B)
  insertComponent.run(7, 2, 1, 'Tugas 1: Studi Kasus Etika Asesmen', 'tugas', 100.0, 20.0);
  insertComponent.run(8, 2, 3, 'UTS: Perancangan Instrumen Konseling', 'uts', 100.0, 30.0);
  insertComponent.run(9, 2, 4, 'Tugas 2: Penulisan Butir Skala', 'tugas', 100.0, 20.0);
  insertComponent.run(10, 2, 5, 'Praktik: Tabulasi Data Asesmen', 'praktikum', 100.0, 10.0);
  insertComponent.run(11, 2, 6, 'UAS: Laporan Analisis Kebutuhan', 'uas', 100.0, 20.0);

  // Komponen untuk Kelas 3 (BK-302 Layanan Konseling)
  insertComponent.run(12, 3, 7, 'Tugas 1: Rencana Intervensi Konseling', 'tugas', 100.0, 25.0);
  insertComponent.run(13, 3, 8, 'Praktik: Implementasi Teknik Konseling', 'praktikum', 100.0, 25.0);
  insertComponent.run(14, 3, 9, 'Kuis: Evaluasi Proses Layanan', 'kuis', 100.0, 20.0);
  insertComponent.run(15, 3, 10, 'UAS: Portofolio Akuntabilitas Evaluasi', 'uas', 100.0, 30.0);

  // 16. Student Assessment Scores (Nilai Mahasiswa)
  const insertScore = db.prepare(`
    INSERT INTO student_assessment_scores (assessment_component_id, student_id, score, feedback, graded_by, graded_at)
    VALUES (?, ?, ?, ?, 1, datetime('now','localtime'))
  `);

  // Nilai realistis mahasiswa 1 - 6 di Kelas 1 (BK-301 A)
  const scoresBatchClass1 = [
    // Ahmad Fauzan (High Achiever: 85-92)
    [1, 1, 88.0, 'Analisis kode etik sangat mendalam dan kontekstual.'],
    [2, 1, 90.0, 'Pemahaman formula reliabilitas sangat baik.'],
    [3, 1, 86.0, 'Kisi-kisi terdefinisi dengan indikator operasional.'],
    [4, 1, 89.0, 'Butir instrumen bebas dari pertanyaan mengarahkan.'],
    [5, 1, 88.0, 'Skoring tabulasi akurat.'],
    [6, 1, 92.0, 'Laporan komprehensif, rekomendasi sangat tepat.'],

    // Siti Nurhaliza (High Achiever: 82-88)
    [1, 2, 85.0, 'Penyajian komparasi tes vs non-tes runtut.'],
    [2, 2, 84.0, 'Hasil kuis baik.'],
    [3, 2, 88.0, 'Kisi-kisi instrumen lengkap dan valid.'],
    [4, 2, 86.0, 'Redaksi butir sangat komunikatif.'],
    [5, 2, 85.0, 'Skoring tabulasi tepat.'],
    [6, 2, 87.0, 'Profil konseli disajikan dengan visualisasi jelas.'],

    // Rizky Maulana (Medium High: 75-82)
    [1, 3, 78.0, 'Analisis cukup baik, perlu pengayaan contoh kasus.'],
    [2, 3, 76.0, 'Konsep dasar sudah dikuasai.'],
    [3, 3, 80.0, 'Struktur instrumen rapi.'],
    [4, 3, 75.0, 'Perhatikan butir bersayap (double-barrelled).'],
    [5, 3, 78.0, 'Tabulasi memadai.'],
    [6, 3, 82.0, 'Laporan memenuhi seluruh standar minimum.'],

    // Dewa Ayu Saraswati (Solid: 80-86)
    [1, 4, 82.0, 'Refleksi etika konselor sangat peka.'],
    [2, 4, 80.0, 'Tugas tepat waktu dan rapi.'],
    [3, 4, 85.0, 'Konstruk psikologis diturunkan secara logis.'],
    [4, 4, 84.0, 'Butir skala sudah melalui review sejawat.'],
    [5, 4, 83.0, 'Tabulasi teliti.'],
    [6, 4, 86.0, 'Interpretasi data akurat.'],

    // Muhammad Fadhil (Average: 68-75)
    [1, 5, 70.0, 'Cukup baik, tingkatkan ketepatan istilah.'],
    [2, 5, 68.0, 'Masih ada kerancuan antara reliabilitas dan validitas.'],
    [3, 5, 72.0, 'Kisi-kisi perlu dirinci per indikator.'],
    [4, 5, 74.0, 'Perbaiki opsi skala penilaian.'],
    [5, 5, 71.0, 'Tabulasi cukup baik.'],
    [6, 5, 75.0, 'Laporan profil konseli cukup lengkap.'],

    // Anisa Rahmawati (Need Attention: 60-70)
    [1, 6, 64.0, 'Analisis ringkas.'],
    [2, 6, 62.0, 'Pemahaman teori asesmen masih terbatas.'],
    [3, 6, 66.0, 'Format instrumen belum sepenuhnya baku.'],
    [4, 6, 65.0, 'Masih ditemukan butir yang ambigu.'],
    [5, 6, 67.0, 'Tabulasi perlu ketelitian.'],
    [6, 6, 70.0, 'Rekomendasi tindak lanjut perlu diperdalam.']
  ];

  for (const s of scoresBatchClass1) {
    insertScore.run(...s);
  }

  // Nilai Kelas 3 (BK-302 Layanan Konseling) untuk mahasiswa 1 - 6 (komponen 12 s/d 15)
  for (let sid = 1; sid <= 6; sid++) {
    const baseScore = 78 + (sid % 4) * 3;
    insertScore.run(12, sid, baseScore, 'Rencana intervensi konseling terstruktur.');
    insertScore.run(13, sid, baseScore + 2, 'Penerapan teknik konseling terampil.');
    insertScore.run(14, sid, baseScore - 1, 'Evaluasi proses dipahami.');
    insertScore.run(15, sid, baseScore + 3, 'Portofolio akuntabilitas lengkap.');
  }

  // Nilai Kelas 2 (BK-301 B) untuk mahasiswa 7 - 12 (Angkatan 2024, komponen 7 s/d 11)
  for (let sid = 7; sid <= 12; sid++) {
    const scoreVal = 72 + ((sid * 7) % 20);
    insertScore.run(7, sid, scoreVal, 'Tugas etika asesmen terselesaikan.');
    insertScore.run(8, sid, scoreVal + 1, 'Desain instrumen.');
    insertScore.run(9, sid, scoreVal - 2, 'Penulisan butir.');
    insertScore.run(10, sid, scoreVal + 2, 'Tabulasi data.');
    insertScore.run(11, sid, scoreVal + 1, 'Laporan UAS.');
  }

  console.log('Menjalankan engine kalkulasi otomatis OBE (Sub-CPMK, CPMK, CPL)...');
  recalculateAll();

  // 19. CPL Report Laporan Akreditasi
  const insertReport = db.prepare(`
    INSERT INTO cpl_reports (id, study_program_id, curricula_id, academic_year, semester, report_type, generated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertReport.run(1, 1, 1, '2024/2025', 'ganjil', 'per_prodi', 2);
  insertReport.run(2, 1, 1, '2024/2025', 'ganjil', 'per_angkatan', 2);

  // 20. CPL Improvement Action (Tindak Lanjut Mutu)
  const insertImprovement = db.prepare(`
    INSERT INTO cpl_improvement_actions (cpl_report_id, cpl_id, issue_description, improvement_plan, responsible_person, target_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertImprovement.run(
    1,
    4,
    'Sebagian mahasiswa (16.7%) masih kesulitan menyusun butir asesmen bebas bias dan mengoperasionalkan indikator instrumen pada CPL-04.',
    'Menyelenggarakan workshop penulisan butir instrumen tes & non-tes dengan bimbingan langsung dosen pakar psikometri pada pertengahan semester genap.',
    2,
    '2025-04-15',
    'direncanakan'
  );
  insertImprovement.run(
    1,
    2,
    'Ketercapaian teori validitas dan reliabilitas instrumen (CPL-02) berada pada batas rata-rata 78.4%.',
    'Pengayaan materi praktikum berbasis software asesmen dan evaluasi formatif berbantuan komputer.',
    3,
    '2025-05-30',
    'berjalan'
  );

  console.log('✅ Seeding data OBE berhasil 100%! Seluruh 20 tabel terisi dan terintegrasi.');
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
