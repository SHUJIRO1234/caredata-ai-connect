import { useState } from 'react';
import { Resident, CarePlan, SystemSettings } from '../../types';
import { exportAllCarePlanCsv, downloadCsv } from '../../utils/csvExporter';

interface Props {
  residents: Resident[];
  carePlans: CarePlan[];
  settings: SystemSettings;
}

export default function CsvExport({ residents, carePlans, settings }: Props) {
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [receiverFacilityId, setReceiverFacilityId] = useState('');
  const [receiverServiceCode, setReceiverServiceCode] = useState('');
  const [exportHistory, setExportHistory] = useState<{ date: string; plan: string; files: string[] }[]>([]);

  const selectedPlan = carePlans.find(p => p.id === selectedPlanId);
  const selectedResident = selectedPlan ? residents.find(r => r.id === selectedPlan.residentId) : null;

  const handleExport = () => {
    if (!selectedPlan || !selectedResident) {
      alert('ケアプランを選択してください。');
      return;
    }
    if (!settings.facilityNumber) {
      alert('設定画面で事業所番号を設定してください。');
      return;
    }
    if (!receiverFacilityId) {
      alert('送信先事業所番号を入力してください。');
      return;
    }

    const files = exportAllCarePlanCsv(
      selectedResident,
      selectedPlan,
      settings.facilityNumber,
      settings.serviceTypeCode || '43',
      receiverFacilityId,
      receiverServiceCode || '11'
    );

    // ダウンロード
    files.forEach(f => downloadCsv(f.content, f.filename));

    // 履歴追加
    setExportHistory([
      {
        date: new Date().toLocaleString('ja-JP'),
        plan: `${selectedResident.name}のケアプラン（${selectedPlan.version.toUpperCase()}）`,
        files: files.map(f => f.filename),
      },
      ...exportHistory,
    ]);
  };

  return (
    <div>
      <div className="page-header">
        <h2>ケアプランデータ連携 CSV出力</h2>
        <p className="text-small text-muted">ケアプランデータ連携標準仕様 {settings.csvVersion?.toUpperCase() || 'V4'} 対応</p>
      </div>

      <div className="section">
        <h3>CSV出力設定</h3>
        <div className="info-box">
          <h4>CSV仕様</h4>
          <table className="spec-table">
            <tbody>
              <tr><td>ファイル形式</td><td>CSV（カンマ区切り）</td></tr>
              <tr><td>文字コード</td><td>UTF-8 BOM付き（本番環境ではShift-JIS(MS932)に変換）</td></tr>
              <tr><td>改行コード</td><td>CRLF</td></tr>
              <tr><td>日付形式</td><td>西暦 YYYYMMDD</td></tr>
              <tr><td>ファイル名</td><td>[識別子]_[送信元事業所番号]_[送信元SC]_[送信先事業所番号]_[送信先SC].csv</td></tr>
            </tbody>
          </table>
        </div>

        <div className="form-grid-2">
          <div>
            <h4 className="form-section-title">送信元（自事業所）</h4>
            <div className="form-group">
              <label>事業所番号</label>
              <input value={settings.facilityNumber || ''} disabled className="text-mono" />
            </div>
            <div className="form-group">
              <label>サービス種類コード</label>
              <input value={settings.serviceTypeCode || ''} disabled className="text-mono" />
            </div>
            <p className="text-small text-muted">※ 設定画面で変更できます</p>
          </div>
          <div>
            <h4 className="form-section-title">送信先</h4>
            <div className="form-group">
              <label>事業所番号 (10桁) *</label>
              <input value={receiverFacilityId} maxLength={10}
                onChange={e => setReceiverFacilityId(e.target.value)}
                placeholder="0987654321" className="text-mono" />
            </div>
            <div className="form-group">
              <label>サービス種類コード (2桁)</label>
              <input value={receiverServiceCode} maxLength={2}
                onChange={e => setReceiverServiceCode(e.target.value)}
                placeholder="11" className="text-mono" />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>出力対象ケアプラン</label>
          <select value={selectedPlanId} onChange={e => setSelectedPlanId(e.target.value)}>
            <option value="">選択してください</option>
            {carePlans.map(plan => {
              const r = residents.find(res => res.id === plan.residentId);
              return (
                <option key={plan.id} value={plan.id}>
                  {r?.name || '不明'} - {plan.version.toUpperCase()} ({plan.status === 'active' ? '有効' : plan.status === 'draft' ? '下書き' : '期限切れ'}) - {plan.createdDate}
                </option>
              );
            })}
          </select>
        </div>

        {selectedPlan && selectedResident && (
          <div className="info-box">
            <h4>出力ファイルプレビュー</h4>
            <ul className="file-list">
              <li>CP1 - 第1表（居宅サービス計画書）</li>
              {selectedPlan.table2.length > 0 && <li>CP2 - 第2表（生活全般の解決すべき課題）</li>}
              {selectedPlan.version === 'v4' && selectedPlan.table3.length > 0 && (
                <li>CP3 - 第3表（週間サービス計画表）<span className="badge badge-new">V4</span></li>
              )}
              {selectedPlan.version === 'v4' && (
                <li>UBI - 利用者基本情報 <span className="badge badge-new">V4</span></li>
              )}
            </ul>
          </div>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" onClick={handleExport}
            disabled={!selectedPlanId || !receiverFacilityId}>
            CSVを出力
          </button>
        </div>
      </div>

      {exportHistory.length > 0 && (
        <div className="section">
          <h3>出力履歴</h3>
          <table>
            <thead>
              <tr>
                <th>出力日時</th>
                <th>ケアプラン</th>
                <th>出力ファイル</th>
              </tr>
            </thead>
            <tbody>
              {exportHistory.map((h, i) => (
                <tr key={i}>
                  <td>{h.date}</td>
                  <td>{h.plan}</td>
                  <td>
                    {h.files.map((f, j) => (
                      <div key={j} className="text-small text-mono">{f}</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
