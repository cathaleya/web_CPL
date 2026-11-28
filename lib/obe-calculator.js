// lib/obe-calculator.js - Engine Kalkulasi Capaian CPL, CPMK, dan Sub-CPMK Sesuai Standar OBE
const { db } = require('./db');

function determineCategory(score) {
  if (score >= 80) return 'sangat_baik';
  if (score >= 70) return 'baik';
  if (score >= 55) return 'cukup';
  return 'kurang';
}

/**
 * Hitung capaian Sub-CPMK seorang mahasiswa pada suatu kelas
 * Rumus: sum(nilai * bobot) / sum(bobot)
 */
function calculateSubCpmkAttainment(studentId, subCpmkId, classId) {
  const stmt = db.prepare(`
    SELECT ac.id as component_id, ac.weight, ac.max_score, COALESCE(sas.score, 0) as score
    FROM assessment_components ac
    LEFT JOIN student_assessment_scores sas 
      ON sas.assessment_component_id = ac.id AND sas.student_id = ?
    WHERE ac.class_id = ? AND ac.sub_cpmk_id = ?
  `);
  
  const components = stmt.all(studentId, classId, subCpmkId);
  if (!components || components.length === 0) return 0;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const c of components) {
    const weight = Number(c.weight);
    const maxScore = Number(c.max_score) || 100;
    const rawScore = Number(c.score);
    // Normalisasi nilai ke basis 100
    const normalizedScore = maxScore > 0 ? (rawScore / maxScore) * 100 : 0;

    weightedSum += normalizedScore * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? (weightedSum / totalWeight) : 0;
}

/**
 * Hitung capaian CPMK seorang mahasiswa pada suatu kelas
 * Mengambil seluruh Sub-CPMK yang terpetakan ke CPMK ini
 * Rumus: sum(capaian_sub_cpmk * bobot) / sum(bobot)
 */
function calculateCpmkAttainment(studentId, cpmkId, classId) {
  // Ambil pemetaan CPMK ke Sub-CPMK
  const mappingsStmt = db.prepare(`
    SELECT m.sub_cpmk_id, m.contribution_weight
    FROM cpmk_sub_cpmk_mappings m
    WHERE m.cpmk_id = ?
  `);
  let mappings = mappingsStmt.all(cpmkId);

  // Jika tidak ada di tabel mapping relasi eksplisit, fallback ke Sub-CPMK langsung milik CPMK
  if (!mappings || mappings.length === 0) {
    const directStmt = db.prepare(`
      SELECT sc.id as sub_cpmk_id, 100.0 as contribution_weight
      FROM sub_cpmks sc
      WHERE sc.cpmk_id = ?
    `);
    mappings = directStmt.all(cpmkId);
  }

  if (!mappings || mappings.length === 0) return 0;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const m of mappings) {
    const subCpmkScore = calculateSubCpmkAttainment(studentId, m.sub_cpmk_id, classId);
    const weight = Number(m.contribution_weight) || 1;
    weightedSum += subCpmkScore * weight;
    totalWeight += weight;
  }

  const attainment = totalWeight > 0 ? (weightedSum / totalWeight) : 0;

  // Simpan / Update ke student_cpmk_attainments
  const upsertStmt = db.prepare(`
    INSERT INTO student_cpmk_attainments (student_id, cpmk_id, class_id, attainment_score, attainment_percentage, calculated_at, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))
    ON CONFLICT(student_id, cpmk_id, class_id) DO UPDATE SET
      attainment_score = excluded.attainment_score,
      attainment_percentage = excluded.attainment_percentage,
      calculated_at = datetime('now','localtime'),
      updated_at = datetime('now','localtime')
  `);
  upsertStmt.run(studentId, cpmkId, classId, attainment, attainment);

  return attainment;
}

/**
 * Hitung capaian CPL seorang mahasiswa berdasarkan kurikulumnya
 * Rumus: sum(capaian_CPMK * bobot_kontribusi) / sum(bobot_kontribusi)
 */
function calculateCplAttainment(studentId, cplId, curriculumId) {
  // Ambil CPMK yang terpetakan ke CPL ini
  const cpmkMappingsStmt = db.prepare(`
    SELECT m.cpmk_id, m.contribution_weight, c.course_id
    FROM cpl_cpmk_mappings m
    JOIN cpmks c ON c.id = m.cpmk_id
    WHERE m.cpl_id = ?
  `);
  const cpmkMappings = cpmkMappingsStmt.all(cplId);

  if (!cpmkMappings || cpmkMappings.length === 0) return 0;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const map of cpmkMappings) {
    const cpmkId = map.cpmk_id;
    const weight = Number(map.contribution_weight) || 1;

    // Cari kelas yang pernah diikuti mahasiswa untuk mata kuliah ini
    const classStmt = db.prepare(`
      SELECT cs.class_id
      FROM class_students cs
      JOIN classes cls ON cls.id = cs.class_id
      WHERE cs.student_id = ? AND cls.course_id = ?
      ORDER BY cs.created_at DESC LIMIT 1
    `);
    const cls = classStmt.get(studentId, map.course_id);

    if (cls && cls.class_id) {
      // Hitung atau ambil capaian CPMK mahasiswa pada kelas tersebut
      let cpmkScore = 0;
      const cachedStmt = db.prepare(`
        SELECT attainment_score FROM student_cpmk_attainments
        WHERE student_id = ? AND cpmk_id = ? AND class_id = ?
      `);
      const cached = cachedStmt.get(studentId, cpmkId, cls.class_id);

      if (cached) {
        cpmkScore = Number(cached.attainment_score);
      } else {
        cpmkScore = calculateCpmkAttainment(studentId, cpmkId, cls.class_id);
      }

      weightedSum += cpmkScore * weight;
      totalWeight += weight;
    }
  }

  const finalCplScore = totalWeight > 0 ? (weightedSum / totalWeight) : 0;
  const category = determineCategory(finalCplScore);

  // Simpan / Update ke student_cpl_attainments
  const upsertStmt = db.prepare(`
    INSERT INTO student_cpl_attainments 
      (student_id, cpl_id, curricula_id, attainment_score, attainment_percentage, achievement_category, calculated_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))
    ON CONFLICT(student_id, cpl_id, curricula_id) DO UPDATE SET
      attainment_score = excluded.attainment_score,
      attainment_percentage = excluded.attainment_percentage,
      achievement_category = excluded.achievement_category,
      calculated_at = datetime('now','localtime'),
      updated_at = datetime('now','localtime')
  `);
  upsertStmt.run(studentId, cplId, curriculumId, finalCplScore, finalCplScore, category);

  return {
    score: finalCplScore,
    percentage: finalCplScore,
    category
  };
}

/**
 * Rekalkulasi seluruh capaian untuk satu kelas
 */
function recalculateClassAttainments(classId) {
  const clsStmt = db.prepare(`SELECT * FROM classes WHERE id = ?`);
  const cls = clsStmt.get(classId);
  if (!cls) return;

  const studentsStmt = db.prepare(`
    SELECT s.id, s.curricula_id 
    FROM class_students cs
    JOIN students s ON s.id = cs.student_id
    WHERE cs.class_id = ?
  `);
  const students = studentsStmt.all(classId);

  const cpmksStmt = db.prepare(`SELECT id FROM cpmks WHERE course_id = ?`);
  const cpmks = cpmksStmt.all(cls.course_id);

  for (const s of students) {
    for (const c of cpmks) {
      calculateCpmkAttainment(s.id, c.id, classId);
    }

    // Rekalkulasi CPL mahasiswa
    const cplsStmt = db.prepare(`SELECT id FROM cpls WHERE curricula_id = ?`);
    const cpls = cplsStmt.all(s.curricula_id);
    for (const cpl of cpls) {
      calculateCplAttainment(s.id, cpl.id, s.curricula_id);
    }
  }
}

/**
 * Rekalkulasi seluruh mahasiswa dan CPL di sistem
 */
function recalculateAll() {
  const classes = db.prepare(`SELECT id FROM classes`).all();
  for (const c of classes) {
    recalculateClassAttainments(c.id);
  }
}

module.exports = {
  determineCategory,
  calculateSubCpmkAttainment,
  calculateCpmkAttainment,
  calculateCplAttainment,
  recalculateClassAttainments,
  recalculateAll
};
