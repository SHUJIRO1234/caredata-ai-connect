import { useState } from 'react';
import { Resident, LifeAssessment, BarthelIndex, ScientificCareData, LIFE_ADDITION_LABELS, LifeAdditionType } from '../../types';
import { exportLifeCsv } from '../../utils/lifeCsvExporter';

interface Props {
  residents: Resident[];
  lifeAssessments: LifeAssessment[];
  setLifeAssessments: (assessments: LifeAssessment[]) => void;
  facilityNumber: string;
  serviceTypeCode: string;
}

const emptyBarthel: BarthelIndex = {
  feeding: 10, transfer: 15, grooming: 5, toilet: 10, bathing: 5,
  walking: 15, stairs: 10, dressing: 10, bowelControl: 10, bladderControl: 10, total: 100,
};

const emptyScientific: ScientificCareData = {
  adlIndependenceLevel: '', dementiaIndependenceLevel: '',
  height: 0, weight: 0, nutritionMethod: '経口',
  swallowingDietNeeded: false, aspirationPneumoniaHistory: false, medications: '',
};

export default function LifeIntegration({ residents, lifeAssessments, setLifeAssessments, facilityNumber, serviceTypeCode }: Props) {
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [additionType, setAdditionType] = useState<LifeAdditionType>('adl_maintenance');
  const [evaluator, setEvaluator] = useState('');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [barthelForm, setBarthelForm] = useState(emptyBarthel);
  const [scientificForm, setScientificForm] = useState(emptyScientific);
  const [activeView, setActiveView] = useState<'input' | 'list'>('list');

  const calcBarthelTotal = (b: BarthelIndex): number => {
    return b.feeding + b.transfer + b.grooming + b.toilet + b.bathing +
           b.walking + b.stairs + b.dressing + b.bowelControl + b.bladderControl;
  };

  const handleBarthelChange = (field: keyof BarthelIndex, value: number) => {
    const updated = { ...barthelForm, [field]: value };
    updated.total = calcBarthelTotal(updated);
    setBarthelForm(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResidentId || !evaluator) return;
    const now = new Date().toISOString();

    const newAssessment: LifeAssessment = {
      id: crypto.randomUUID(),
      residentId: selectedResidentId,
      assessmentDate,
      additionType,
      evaluator,
      data: additionType === 'adl_maintenance' ? { ...barthelForm } : { ...scientificForm },
      submissionStatus: 'draft',
      submittedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    setLifeAssessments([...lifeAssessments, newAssessment]);
    setActiveView('list');
  };

  const handleStatusChange = (id: string, status: 'draft' | 'ready' | 'submitted') => {
    setLifeAssessments(lifeAssessments.map(a =>
      a.id === id ? { ...a, submissionStatus: status, submittedAt: status === 'submitted' ? new Date().toISOString() : a.submittedAt, updatedAt: new Date().toISOString() } : a
    ));
  };

  const handleDelete = (id: string) => {
    if (confirm('この評価データを削除しますか？')) {
      setLifeAssessments(lifeAssessments.filter(a => a.id !== id));
    }
  };

  const handleCsvExport = () => {
    if (!facilityNumber || !serviceTypeCode) {
      alert('設定画面で事業所番号とサービス種類コードを設定してください。');
      return;
    }
    const readyAssessments = lifeAssessments.filter(a => a.submissionStatus === 'ready' || a.submissionStatus === 'draft');
    if (readyAssessments.length === 0) {
      alert('出力対象の評価データがありません。');
      return;
    }
    const targetResidents = residents.filter(r =>
      readyAssessments.some(a => a.residentId === r.id)
    );
    exportLifeCsv(targetResidents, readyAssessments, facilityNumber, serviceTypeCode);
  };

  const barthelField = (label: string, field: keyof BarthelIndex, options: number[]) => (
    <div className="form-group">
      <label>{label}</label>
      <select value={barthelForm[field]} onChange={e => handleBarthelChange(field, Number(e.target.value))}>
        {options.map(v => <option key={v} value={v}>{v}点</option>)}
      </select>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <h2>LIFE連携</h2>
        <p className="text-small text-muted">科学的介護情報システム（LIFE）CSV連携仕様3.00版準拠</p>
      </div>

      <div className="tab-bar">
        <button className={activeView === 'list' ? 'active' : ''} onClick={() => setActiveView('list')}>評価一覧</button>
        <button className={activeView === 'input' ? 'active' : ''} onClick={() => setActiveView('input')}>新規評価</button>
      </div>

      {activeView === 'list' && (
        <>
          <div className="section">
            <div className="section-header-row">
              <h3>評価データ一覧</h3>
              <div className="action-buttons">
                <button className="btn btn-success" onClick={handleCsvExport}>LIFE CSV出力</button>
                <button className="btn btn-primary" onClick={() => setActiveView('input')}>新規評価</button>
              </div>
            </div>

            <div className="info-box">
              <h4>LIFE CSV取込順序</h4>
              <p>LIFEへのCSV取込は以下の順序で行ってください:</p>
              <ol>
                <li><strong>01_利用者情報.csv</strong>（先に取込）</li>
                <li><strong>02_様式情報_[加算名].csv</strong>（後に取込）</li>
              </ol>
            </div>

            {lifeAssessments.length === 0 ? (
              <p className="empty-message">評価データがありません。</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>利用者</th>
                    <th>加算種別</th>
                    <th>評価日</th>
                    <th>評価者</th>
                    <th>スコア</th>
                    <th>ステータス</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {lifeAssessments.map(a => {
                    const resident = residents.find(r => r.id === a.residentId);
                    const score = a.additionType === 'adl_maintenance'
                      ? `BI: ${(a.data as BarthelIndex).total}点`
                      : '-';
                    return (
                      <tr key={a.id}>
                        <td>{resident?.name || '不明'}</td>
                        <td className="text-small">{LIFE_ADDITION_LABELS[a.additionType]}</td>
                        <td>{a.assessmentDate}</td>
                        <td>{a.evaluator}</td>
                        <td>{score}</td>
                        <td>
                          <select value={a.submissionStatus}
                            onChange={e => handleStatusChange(a.id, e.target.value as any)}
                            className={`status-select status-${a.submissionStatus}`}>
                            <option value="draft">下書き</option>
                            <option value="ready">提出準備完了</option>
                            <option value="submitted">提出済み</option>
                          </select>
                        </td>
                        <td>
                          <button className="btn btn-sm btn-danger" onClick={() => handleDelete(a.id)}>削除</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="section">
            <h3>加算単位数の目安</h3>
            <div className="stat-cards stat-cards-small">
              <div className="stat-card">
                <div className="stat-number">40</div>
                <div className="stat-label">科学的介護推進体制加算<br/>単位/月</div>
              </div>
              <div className="stat-card stat-card-blue">
                <div className="stat-number">60</div>
                <div className="stat-label">ADL維持等加算II<br/>単位/月</div>
              </div>
              <div className="stat-card stat-card-green">
                <div className="stat-number">20</div>
                <div className="stat-label">個別機能訓練加算II<br/>単位/月</div>
              </div>
            </div>
          </div>
        </>
      )}

      {activeView === 'input' && (
        <div className="section">
          <h3>新規評価データ入力</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-grid-3">
              <div className="form-group">
                <label>利用者 *</label>
                <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)} required>
                  <option value="">選択してください</option>
                  {residents.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>加算種別</label>
                <select value={additionType} onChange={e => setAdditionType(e.target.value as LifeAdditionType)}>
                  <option value="adl_maintenance">ADL維持等加算（Barthel Index）</option>
                  <option value="scientific_care">科学的介護推進体制加算</option>
                </select>
              </div>
              <div className="form-group">
                <label>評価日</label>
                <input type="date" value={assessmentDate} onChange={e => setAssessmentDate(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label>評価者 *</label>
              <input value={evaluator} onChange={e => setEvaluator(e.target.value)} required />
            </div>

            {additionType === 'adl_maintenance' && (
              <>
                <h4 className="form-section-title">Barthel Index（合計: {barthelForm.total}点）</h4>
                <div className="form-grid-2">
                  {barthelField('食事', 'feeding', [0, 5, 10])}
                  {barthelField('車椅子からベッドへの移乗', 'transfer', [0, 5, 10, 15])}
                  {barthelField('整容', 'grooming', [0, 5])}
                  {barthelField('トイレ動作', 'toilet', [0, 5, 10])}
                  {barthelField('入浴', 'bathing', [0, 5])}
                  {barthelField('歩行', 'walking', [0, 5, 10, 15])}
                  {barthelField('階段昇降', 'stairs', [0, 5, 10])}
                  {barthelField('着替え', 'dressing', [0, 5, 10])}
                  {barthelField('排便コントロール', 'bowelControl', [0, 5, 10])}
                  {barthelField('排尿コントロール', 'bladderControl', [0, 5, 10])}
                </div>
                <div className="barthel-total">
                  Barthel Index 合計: <strong>{barthelForm.total}点</strong> / 100点
                </div>
              </>
            )}

            {additionType === 'scientific_care' && (
              <>
                <h4 className="form-section-title">科学的介護推進体制加算</h4>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label>身長 (cm)</label>
                    <input type="number" step="0.1" value={scientificForm.height || ''}
                      onChange={e => setScientificForm({ ...scientificForm, height: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>体重 (kg)</label>
                    <input type="number" step="0.1" value={scientificForm.weight || ''}
                      onChange={e => setScientificForm({ ...scientificForm, weight: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>栄養補給法</label>
                    <select value={scientificForm.nutritionMethod}
                      onChange={e => setScientificForm({ ...scientificForm, nutritionMethod: e.target.value })}>
                      <option value="経口">経口</option>
                      <option value="経管栄養">経管栄養</option>
                      <option value="中心静脈栄養">中心静脈栄養</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>嚥下調整食の必要性</label>
                    <select value={scientificForm.swallowingDietNeeded ? '1' : '0'}
                      onChange={e => setScientificForm({ ...scientificForm, swallowingDietNeeded: e.target.value === '1' })}>
                      <option value="0">なし</option>
                      <option value="1">あり</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>服薬情報</label>
                  <textarea rows={2} value={scientificForm.medications}
                    onChange={e => setScientificForm({ ...scientificForm, medications: e.target.value })} />
                </div>
              </>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn-primary">評価データを保存</button>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveView('list')}>キャンセル</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
