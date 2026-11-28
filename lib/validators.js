// lib/validators.js - Validasi Aturan Bisnis OBE & Integritas Data Penilaian
const { db } = require('./db');

/**
 * Validasi total bobot kontribusi CPMK ke CPL (harus 100% atau toleransi floating point)
 */
function validateCplCpmkWeights(cplId) {
  const stmt = db.prepare(`
    SELECT SUM(contribution_weight) as total_weight, COUNT(*) as total_items
    FROM cpl_cpmk_mappings
    WHERE cpl_id = ?
  `);
  const row = stmt.get(cplId);
  const total = row && row.total_weight ? Number(row.total_weight) : 0;
  const count = row ? Number(row.total_items) : 0;
  
  return {
    cplId,
    totalWeight: total,
    itemCount: count,
    isValid: count > 0 && Math.abs(total - 100.0) < 0.01,
    message: count === 0 
      ? 'Belum ada CPMK yang dipetakan ke CPL ini.' 
      : (Math.abs(total - 100.0) < 0.01 
          ? 'Total bobot valid (100%).' 
          : `Total bobot saat ini ${total.toFixed(2)}%, harus tepat 100%.`)
  };
}

/**
 * Validasi total bobot komponen penilaian pada suatu kelas & Sub-CPMK
 */
function validateAssessmentWeights(classId, subCpmkId) {
  const stmt = db.prepare(`
    SELECT SUM(weight) as total_weight, COUNT(*) as total_items
    FROM assessment_components
    WHERE class_id = ? AND sub_cpmk_id = ?
  `);
  const row = stmt.get(classId, subCpmkId);
  const total = row && row.total_weight ? Number(row.total_weight) : 0;
  const count = row ? Number(row.total_items) : 0;

  return {
    classId,
    subCpmkId,
    totalWeight: total,
    itemCount: count,
    isValid: count > 0 && Math.abs(total - 100.0) < 0.01,
    message: count === 0
      ? 'Belum ada komponen penilaian untuk Sub-CPMK ini.'
      : (Math.abs(total - 100.0) < 0.01
          ? 'Total bobot komponen valid (100%).'
          : `Total bobot komponen saat ini ${total.toFixed(2)}%, harus tepat 100%.`)
  };
}

/**
 * Validasi skor input nilai mahasiswa
 */
function validateScoreInput(score, maxScore = 100) {
  const s = Number(score);
  const m = Number(maxScore);
  if (isNaN(s)) {
    return { isValid: false, message: 'Nilai harus berupa angka numerik.' };
  }
  if (s < 0) {
    return { isValid: false, message: 'Nilai tidak boleh bernilai negatif.' };
  }
  if (s > m) {
    return { isValid: false, message: `Nilai (${s}) tidak boleh melebihi skor maksimal (${m}).` };
  }
  return { isValid: true, message: 'Nilai valid.' };
}

module.exports = {
  validateCplCpmkWeights,
  validateAssessmentWeights,
  validateScoreInput
};
