// LIFE CSV出力ユーティリティ（仕様3.00版準拠）

import { Resident, LifeAssessment, BarthelIndex, ScientificCareData } from '../types';

function escapeField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return '"' + value + '"';
}

function toLifeDate(isoDate: string): string {
  // LIFE形式: YYYY/MM/DD
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[0]}/${parts[1]}/${parts[2]}`;
}

// 利用者情報CSV生成
function generateResidentCsv(
  resident: Resident,
  facilityNumber: string,
  serviceTypeCode: string
): string {
  const headers = [
    '事業所番号', 'サービス種類コード', '被保険者番号',
    '利用者氏名', 'フリガナ', '性別', '生年月日',
    '要介護度', '認定有効期間開始日', '認定有効期間終了日'
  ];

  const row = [
    facilityNumber,
    serviceTypeCode,
    resident.insuredNumber,
    resident.name,
    resident.furigana,
    String(resident.gender),
    toLifeDate(resident.birthDate),
    resident.careLevel,
    toLifeDate(resident.certStartDate),
    toLifeDate(resident.certEndDate)
  ];

  return headers.map(escapeField).join(',') + '\r\n' +
         row.map(escapeField).join(',') + '\r\n';
}

// ADL維持等加算（Barthel Index）CSV生成
function generateBarthelIndexCsv(
  resident: Resident,
  assessment: LifeAssessment,
  facilityNumber: string
): string {
  const headers = [
    '事業所番号', '被保険者番号', '評価日',
    'Barthel Index合計点', '食事', '車椅子からベッドへの移乗',
    '整容', 'トイレ動作', '入浴', '歩行',
    '階段昇降', '着替え', '排便コントロール', '排尿コントロール'
  ];

  const data = assessment.data as BarthelIndex;
  const row = [
    facilityNumber,
    resident.insuredNumber,
    toLifeDate(assessment.assessmentDate),
    String(data.total),
    String(data.feeding),
    String(data.transfer),
    String(data.grooming),
    String(data.toilet),
    String(data.bathing),
    String(data.walking),
    String(data.stairs),
    String(data.dressing),
    String(data.bowelControl),
    String(data.bladderControl)
  ];

  return headers.map(escapeField).join(',') + '\r\n' +
         row.map(escapeField).join(',') + '\r\n';
}

// 科学的介護推進体制加算CSV生成
function generateScientificCareCsv(
  resident: Resident,
  assessment: LifeAssessment,
  facilityNumber: string
): string {
  const headers = [
    '事業所番号', '被保険者番号', '評価日',
    '障害高齢者の日常生活自立度', '認知症高齢者の日常生活自立度',
    '身長', '体重', '栄養補給法',
    '嚥下調整食の必要性', '誤嚥性肺炎の既往', '服薬情報'
  ];

  const data = assessment.data as ScientificCareData;
  const row = [
    facilityNumber,
    resident.insuredNumber,
    toLifeDate(assessment.assessmentDate),
    data.adlIndependenceLevel,
    data.dementiaIndependenceLevel,
    String(data.height),
    String(data.weight),
    data.nutritionMethod,
    data.swallowingDietNeeded ? '1' : '0',
    data.aspirationPneumoniaHistory ? '1' : '0',
    data.medications
  ];

  return headers.map(escapeField).join(',') + '\r\n' +
         row.map(escapeField).join(',') + '\r\n';
}

function downloadCsv(content: string, filename: string): void {
  const bom = '\uFEFF';
  const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLifeCsv(
  residents: Resident[],
  assessments: LifeAssessment[],
  facilityNumber: string,
  serviceTypeCode: string
): void {
  // 1. 利用者情報CSV（先に取込が必要）
  const residentRows = residents.map(r =>
    generateResidentCsv(r, facilityNumber, serviceTypeCode)
  );
  if (residentRows.length > 0) {
    const headers = residentRows[0].split('\r\n')[0];
    const dataRows = residentRows.map(r => r.split('\r\n')[1]).join('\r\n');
    downloadCsv(headers + '\r\n' + dataRows + '\r\n', '01_利用者情報.csv');
  }

  // 2. 様式情報CSV（後に取込）
  const barthelAssessments = assessments.filter(a => a.additionType === 'adl_maintenance');
  const scientificAssessments = assessments.filter(a => a.additionType === 'scientific_care');

  if (barthelAssessments.length > 0) {
    const first = barthelAssessments[0];
    const resident = residents.find(r => r.id === first.residentId);
    if (resident) {
      const headers = generateBarthelIndexCsv(resident, first, facilityNumber).split('\r\n')[0];
      const rows = barthelAssessments.map(a => {
        const r = residents.find(res => res.id === a.residentId);
        if (!r) return '';
        return generateBarthelIndexCsv(r, a, facilityNumber).split('\r\n')[1];
      }).filter(Boolean).join('\r\n');
      downloadCsv(headers + '\r\n' + rows + '\r\n', '02_様式情報_ADL維持等加算.csv');
    }
  }

  if (scientificAssessments.length > 0) {
    const first = scientificAssessments[0];
    const resident = residents.find(r => r.id === first.residentId);
    if (resident) {
      const headers = generateScientificCareCsv(resident, first, facilityNumber).split('\r\n')[0];
      const rows = scientificAssessments.map(a => {
        const r = residents.find(res => res.id === a.residentId);
        if (!r) return '';
        return generateScientificCareCsv(r, a, facilityNumber).split('\r\n')[1];
      }).filter(Boolean).join('\r\n');
      downloadCsv(headers + '\r\n' + rows + '\r\n', '02_様式情報_科学的介護推進体制加算.csv');
    }
  }
}

export { toLifeDate, generateResidentCsv };
