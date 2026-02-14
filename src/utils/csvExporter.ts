// ケアプランデータ連携 CSV出力ユーティリティ（V3/V4対応）

import { Resident, CarePlan, CarePlanTable2Item, CarePlanTable3Item } from '../types';

// Shift-JIS変換: ブラウザ環境ではTextEncoderが使えないため、
// ダウンロード時にBlobのcharsetを指定する簡易方式を採用
// 本番環境ではiconv-liteまたはencoding.jsを使用すること

function escapeField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return '"' + value + '"';
}

function toCarePlanDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function fromCarePlanDate(cpDate: string): string {
  if (cpDate.length !== 8) return cpDate;
  return `${cpDate.substring(0, 4)}-${cpDate.substring(4, 6)}-${cpDate.substring(6, 8)}`;
}

function generateFileName(
  identifier: string,
  senderFacilityId: string,
  senderServiceCode: string,
  receiverFacilityId: string,
  receiverServiceCode: string
): string {
  return `${identifier}_${senderFacilityId}_${senderServiceCode}_${receiverFacilityId}_${receiverServiceCode}.csv`;
}

// 第1表 CSV生成
function generateTable1Csv(resident: Resident, plan: CarePlan): string {
  const headers = [
    'レコード種別', '作成年月日', '利用者氏名', '利用者フリガナ',
    '生年月日', '住所', '認定済・申請中区分', '要介護状態区分',
    '認定年月日', '認定有効期間_開始', '認定有効期間_終了',
    '利用者及び家族の生活に対する意向', '介護認定審査会の意見及びサービスの種類の指定',
    '総合的な援助の方針', '生活援助中心型の算定理由'
  ];

  const certStatus = resident.careLevel === '申請中' ? '2' : '1';
  const row = [
    '1',
    toCarePlanDate(plan.createdDate),
    resident.name,
    resident.furigana,
    toCarePlanDate(resident.birthDate),
    resident.address,
    certStatus,
    resident.careLevel,
    toCarePlanDate(resident.certStartDate),
    toCarePlanDate(resident.certStartDate),
    toCarePlanDate(resident.certEndDate),
    plan.table1.userAndFamilyWishes,
    plan.table1.reviewOpinion,
    plan.table1.overallPolicy,
    plan.table1.dailyLifeAssistReason
  ];

  return headers.map(escapeField).join(',') + '\r\n' +
         row.map(escapeField).join(',') + '\r\n';
}

// 第2表 CSV生成
function generateTable2Csv(plan: CarePlan): string {
  const headers = [
    'レコード種別', '連番', '生活全般の解決すべき課題（ニーズ）',
    '目標_長期目標', '目標_長期目標_期間_開始', '目標_長期目標_期間_終了',
    '目標_短期目標', '目標_短期目標_期間_開始', '目標_短期目標_期間_終了',
    'サービス内容', 'サービス種別',
    '保険者確認欄_頻度', '保険者確認欄_期間_開始', '保険者確認欄_期間_終了'
  ];

  const rows = plan.table2.map((item: CarePlanTable2Item, index: number) => [
    '2',
    String(index + 1),
    item.needs,
    item.longTermGoal,
    toCarePlanDate(item.longTermGoalStart),
    toCarePlanDate(item.longTermGoalEnd),
    item.shortTermGoal,
    toCarePlanDate(item.shortTermGoalStart),
    toCarePlanDate(item.shortTermGoalEnd),
    item.serviceContent,
    item.serviceType,
    item.frequency,
    toCarePlanDate(item.periodStart),
    toCarePlanDate(item.periodEnd)
  ]);

  return headers.map(escapeField).join(',') + '\r\n' +
         rows.map(row => row.map(escapeField).join(',')).join('\r\n') + '\r\n';
}

// 第3表 CSV生成 (V4新規)
function generateTable3Csv(plan: CarePlan): string {
  const headers = [
    'レコード種別', '連番', '曜日', '時間帯_開始', '時間帯_終了',
    'サービス内容', '主な日常生活上の活動'
  ];

  const rows = plan.table3.map((item: CarePlanTable3Item, index: number) => [
    '3',
    String(index + 1),
    String(item.dayOfWeek),
    item.startTime.replace(':', ''),
    item.endTime.replace(':', ''),
    item.serviceContent,
    item.dailyActivity
  ]);

  return headers.map(escapeField).join(',') + '\r\n' +
         rows.map(row => row.map(escapeField).join(',')).join('\r\n') + '\r\n';
}

// 利用者基本情報 CSV生成 (V4新規)
function generateResidentInfoCsv(resident: Resident): string {
  const headers = [
    'レコード種別', '利用者氏名', '利用者フリガナ', '性別', '生年月日',
    '住所', '電話番号', '緊急連絡先_氏名', '緊急連絡先_続柄',
    '緊急連絡先_電話番号', '主治医_氏名', '主治医_医療機関名',
    '主治医_電話番号', '障害高齢者の日常生活自立度', '認知症高齢者の日常生活自立度'
  ];

  const row = [
    'UBI',
    resident.name,
    resident.furigana,
    String(resident.gender),
    toCarePlanDate(resident.birthDate),
    resident.address,
    resident.phoneNumber,
    resident.emergencyContact.name,
    resident.emergencyContact.relationship,
    resident.emergencyContact.phoneNumber,
    resident.primaryDoctor.name,
    resident.primaryDoctor.institution,
    resident.primaryDoctor.phoneNumber,
    resident.adlIndependenceLevel,
    resident.dementiaIndependenceLevel
  ];

  return headers.map(escapeField).join(',') + '\r\n' +
         row.map(escapeField).join(',') + '\r\n';
}

// ダウンロード処理
function downloadCsv(content: string, filename: string): void {
  // UTF-8 BOM付きでダウンロード（本番ではShift-JIS変換を行う）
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

// メインエクスポート関数
export function exportCarePlanCsv(
  resident: Resident,
  plan: CarePlan,
  senderFacilityId: string,
  senderServiceCode: string,
  receiverFacilityId: string,
  receiverServiceCode: string
): void {
  // 第1表
  const csv1 = generateTable1Csv(resident, plan);
  downloadCsv(csv1, generateFileName('CP1', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode));

  // 第2表
  if (plan.table2.length > 0) {
    const csv2 = generateTable2Csv(plan);
    downloadCsv(csv2, generateFileName('CP2', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode));
  }

  // V4: 第3表
  if (plan.version === 'v4' && plan.table3.length > 0) {
    const csv3 = generateTable3Csv(plan);
    downloadCsv(csv3, generateFileName('CP3', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode));
  }

  // V4: 利用者基本情報
  if (plan.version === 'v4') {
    const csvUbi = generateResidentInfoCsv(resident);
    downloadCsv(csvUbi, generateFileName('UBI', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode));
  }
}

// 単一CSVとしてまとめてエクスポート
export function exportAllCarePlanCsv(
  resident: Resident,
  plan: CarePlan,
  senderFacilityId: string,
  senderServiceCode: string,
  receiverFacilityId: string,
  receiverServiceCode: string
): { filename: string; content: string }[] {
  const files: { filename: string; content: string }[] = [];

  files.push({
    filename: generateFileName('CP1', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode),
    content: generateTable1Csv(resident, plan)
  });

  if (plan.table2.length > 0) {
    files.push({
      filename: generateFileName('CP2', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode),
      content: generateTable2Csv(plan)
    });
  }

  if (plan.version === 'v4' && plan.table3.length > 0) {
    files.push({
      filename: generateFileName('CP3', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode),
      content: generateTable3Csv(plan)
    });
  }

  if (plan.version === 'v4') {
    files.push({
      filename: generateFileName('UBI', senderFacilityId, senderServiceCode, receiverFacilityId, receiverServiceCode),
      content: generateResidentInfoCsv(resident)
    });
  }

  return files;
}

export { toCarePlanDate, fromCarePlanDate, downloadCsv };
