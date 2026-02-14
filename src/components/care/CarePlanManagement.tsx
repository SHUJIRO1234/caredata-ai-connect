import { useState } from 'react';
import { Resident, CarePlan, CarePlanTable1, CarePlanTable2Item, CarePlanTable3Item, DAY_OF_WEEK_LABELS, AiSettings } from '../../types';

interface Props {
  residents: Resident[];
  carePlans: CarePlan[];
  setCarePlans: (plans: CarePlan[]) => void;
  aiSettings: AiSettings;
}

const emptyTable1: CarePlanTable1 = {
  userAndFamilyWishes: '',
  reviewOpinion: '',
  overallPolicy: '',
  dailyLifeAssistReason: '',
};

export default function CarePlanManagement({ residents, carePlans, setCarePlans, aiSettings }: Props) {
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [version, setVersion] = useState<'v3' | 'v4'>('v4');
  const [table1, setTable1] = useState(emptyTable1);
  const [table2Items, setTable2Items] = useState<CarePlanTable2Item[]>([]);
  const [table3Items, setTable3Items] = useState<CarePlanTable3Item[]>([]);
  const [activeTab, setActiveTab] = useState<'table1' | 'table2' | 'table3' | 'list'>('list');
  const [aiLoading, setAiLoading] = useState(false);

  const addTable2Item = () => {
    setTable2Items([...table2Items, {
      id: crypto.randomUUID(),
      needs: '', longTermGoal: '', longTermGoalStart: '', longTermGoalEnd: '',
      shortTermGoal: '', shortTermGoalStart: '', shortTermGoalEnd: '',
      serviceContent: '', serviceType: '', frequency: '', periodStart: '', periodEnd: '',
    }]);
  };

  const updateTable2Item = (id: string, field: keyof CarePlanTable2Item, value: string) => {
    setTable2Items(table2Items.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const removeTable2Item = (id: string) => {
    setTable2Items(table2Items.filter(item => item.id !== id));
  };

  const addTable3Item = () => {
    setTable3Items([...table3Items, {
      id: crypto.randomUUID(),
      dayOfWeek: 1, startTime: '09:00', endTime: '12:00',
      serviceContent: '', dailyActivity: '',
    }]);
  };

  const updateTable3Item = (id: string, field: keyof CarePlanTable3Item, value: string | number) => {
    setTable3Items(table3Items.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const removeTable3Item = (id: string) => {
    setTable3Items(table3Items.filter(item => item.id !== id));
  };

  const handleSave = () => {
    if (!selectedResidentId) return;
    const now = new Date().toISOString();

    if (editingPlanId) {
      setCarePlans(carePlans.map(p =>
        p.id === editingPlanId ? { ...p, version, table1, table2: table2Items, table3: table3Items, updatedAt: now } : p
      ));
      setEditingPlanId(null);
    } else {
      const newPlan: CarePlan = {
        id: crypto.randomUUID(),
        residentId: selectedResidentId,
        version,
        status: 'draft',
        createdDate: now.split('T')[0],
        table1,
        table2: table2Items,
        table3: table3Items,
        createdAt: now,
        updatedAt: now,
      };
      setCarePlans([...carePlans, newPlan]);
    }
    resetForm();
    setActiveTab('list');
  };

  const handleEdit = (plan: CarePlan) => {
    setEditingPlanId(plan.id);
    setSelectedResidentId(plan.residentId);
    setVersion(plan.version);
    setTable1(plan.table1);
    setTable2Items(plan.table2);
    setTable3Items(plan.table3);
    setActiveTab('table1');
  };

  const handleStatusChange = (id: string, status: 'draft' | 'active' | 'expired') => {
    setCarePlans(carePlans.map(p =>
      p.id === id ? { ...p, status, updatedAt: new Date().toISOString() } : p
    ));
  };

  const handleDelete = (id: string) => {
    if (confirm('このケアプランを削除しますか？')) {
      setCarePlans(carePlans.filter(p => p.id !== id));
    }
  };

  const resetForm = () => {
    setEditingPlanId(null);
    setSelectedResidentId('');
    setTable1(emptyTable1);
    setTable2Items([]);
    setTable3Items([]);
  };

  // AI ケアプラン下書き生成
  const handleAiGenerate = async () => {
    if (!selectedResidentId) { alert('利用者を選択してください。'); return; }
    if (!aiSettings.apiKey) { alert('設定画面でGemini APIキーを設定してください。'); return; }

    const resident = residents.find(r => r.id === selectedResidentId);
    if (!resident) return;

    setAiLoading(true);
    try {
      const prompt = `以下の利用者情報に基づき、居宅サービス計画書の下書きを作成してください。

重要: この出力は参考情報・下書きです。最終的なケアプランはケアマネジャーが判断し決定してください。

利用者情報:
- 氏名: ${resident.name}
- 年齢: ${resident.birthDate ? Math.floor((Date.now() - new Date(resident.birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : '不明'}歳
- 要介護度: ${resident.careLevel}
- 障害高齢者自立度: ${resident.adlIndependenceLevel || '不明'}
- 認知症自立度: ${resident.dementiaIndependenceLevel || '不明'}
- 備考: ${resident.notes || 'なし'}

以下のJSON形式で出力してください:
{
  "table1": {
    "userAndFamilyWishes": "利用者及び家族の生活に対する意向",
    "overallPolicy": "総合的な援助の方針"
  },
  "table2": [
    {
      "needs": "課題",
      "longTermGoal": "長期目標",
      "shortTermGoal": "短期目標",
      "serviceContent": "サービス内容",
      "serviceType": "サービス種別"
    }
  ]
}`;

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.model}:generateContent?key=${aiSettings.apiKey}`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3 }
        }),
      });
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.table1) {
          setTable1({
            ...emptyTable1,
            userAndFamilyWishes: parsed.table1.userAndFamilyWishes || '',
            overallPolicy: parsed.table1.overallPolicy || '',
          });
        }
        if (parsed.table2 && Array.isArray(parsed.table2)) {
          setTable2Items(parsed.table2.map((item: any) => ({
            id: crypto.randomUUID(),
            needs: item.needs || '',
            longTermGoal: item.longTermGoal || '',
            longTermGoalStart: '', longTermGoalEnd: '',
            shortTermGoal: item.shortTermGoal || '',
            shortTermGoalStart: '', shortTermGoalEnd: '',
            serviceContent: item.serviceContent || '',
            serviceType: item.serviceType || '',
            frequency: '', periodStart: '', periodEnd: '',
          })));
        }
        setActiveTab('table1');
      }
    } catch (err) {
      console.error('AI generate error:', err);
      alert('AI処理中にエラーが発生しました。');
    }
    setAiLoading(false);
  };

  return (
    <div>
      <div className="page-header">
        <h2>ケアプラン管理</h2>
      </div>

      <div className="tab-bar">
        <button className={activeTab === 'list' ? 'active' : ''} onClick={() => { setActiveTab('list'); resetForm(); }}>一覧</button>
        <button className={activeTab === 'table1' ? 'active' : ''} onClick={() => setActiveTab('table1')}>第1表</button>
        <button className={activeTab === 'table2' ? 'active' : ''} onClick={() => setActiveTab('table2')}>第2表</button>
        {version === 'v4' && (
          <button className={activeTab === 'table3' ? 'active' : ''} onClick={() => setActiveTab('table3')}>第3表 (V4)</button>
        )}
      </div>

      {activeTab === 'list' && (
        <div className="section">
          <div className="section-header-row">
            <h3>ケアプラン一覧</h3>
            <button className="btn btn-primary" onClick={() => setActiveTab('table1')}>新規作成</button>
          </div>
          {carePlans.length === 0 ? (
            <p className="empty-message">ケアプランがありません。「新規作成」から作成してください。</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>利用者</th>
                  <th>バージョン</th>
                  <th>ステータス</th>
                  <th>作成日</th>
                  <th>課題数</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {carePlans.map(plan => {
                  const resident = residents.find(r => r.id === plan.residentId);
                  return (
                    <tr key={plan.id}>
                      <td>{resident?.name || '不明'}</td>
                      <td><span className="badge">{plan.version.toUpperCase()}</span></td>
                      <td>
                        <select value={plan.status} onChange={e => handleStatusChange(plan.id, e.target.value as any)}
                          className={`status-select status-${plan.status}`}>
                          <option value="draft">下書き</option>
                          <option value="active">有効</option>
                          <option value="expired">期限切れ</option>
                        </select>
                      </td>
                      <td>{plan.createdDate}</td>
                      <td>{plan.table2.length}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn btn-sm btn-primary" onClick={() => handleEdit(plan)}>編集</button>
                          <button className="btn btn-sm btn-danger" onClick={() => handleDelete(plan.id)}>削除</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab !== 'list' && (
        <>
          <div className="section">
            <div className="form-grid-3">
              <div className="form-group">
                <label>利用者 *</label>
                <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)} required>
                  <option value="">選択してください</option>
                  {residents.map(r => (
                    <option key={r.id} value={r.id}>{r.name}（{r.careLevel}）</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>バージョン</label>
                <select value={version} onChange={e => setVersion(e.target.value as 'v3' | 'v4')}>
                  <option value="v4">V4（推奨）</option>
                  <option value="v3">V3</option>
                </select>
              </div>
              <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="btn btn-info" onClick={handleAiGenerate} disabled={aiLoading || !selectedResidentId}>
                  {aiLoading ? 'AI生成中...' : 'AIで下書き生成'}
                </button>
              </div>
            </div>
            {aiLoading && <p className="ai-disclaimer">AIが下書きを生成しています... 必ず内容を確認してください。</p>}
          </div>

          {activeTab === 'table1' && (
            <div className="section">
              <h3>第1表: 居宅サービス計画書</h3>
              <div className="form-group">
                <label>利用者及び家族の生活に対する意向</label>
                <textarea rows={3} value={table1.userAndFamilyWishes}
                  onChange={e => setTable1({ ...table1, userAndFamilyWishes: e.target.value })} />
              </div>
              <div className="form-group">
                <label>介護認定審査会の意見及びサービスの種類の指定</label>
                <textarea rows={2} value={table1.reviewOpinion}
                  onChange={e => setTable1({ ...table1, reviewOpinion: e.target.value })} />
              </div>
              <div className="form-group">
                <label>総合的な援助の方針</label>
                <textarea rows={3} value={table1.overallPolicy}
                  onChange={e => setTable1({ ...table1, overallPolicy: e.target.value })} />
              </div>
              <div className="form-group">
                <label>生活援助中心型の算定理由</label>
                <textarea rows={2} value={table1.dailyLifeAssistReason}
                  onChange={e => setTable1({ ...table1, dailyLifeAssistReason: e.target.value })} />
              </div>
            </div>
          )}

          {activeTab === 'table2' && (
            <div className="section">
              <div className="section-header-row">
                <h3>第2表: 生活全般の解決すべき課題</h3>
                <button className="btn btn-primary" onClick={addTable2Item}>課題を追加</button>
              </div>
              {table2Items.length === 0 ? (
                <p className="empty-message">「課題を追加」で課題を追加してください。</p>
              ) : (
                table2Items.map((item, index) => (
                  <div key={item.id} className="card-item">
                    <div className="card-item-header">
                      <h4>課題 {index + 1}</h4>
                      <button className="btn btn-sm btn-danger" onClick={() => removeTable2Item(item.id)}>削除</button>
                    </div>
                    <div className="form-group">
                      <label>生活全般の解決すべき課題（ニーズ）</label>
                      <textarea rows={2} value={item.needs} onChange={e => updateTable2Item(item.id, 'needs', e.target.value)} />
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label>長期目標</label>
                        <input value={item.longTermGoal} onChange={e => updateTable2Item(item.id, 'longTermGoal', e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>短期目標</label>
                        <input value={item.shortTermGoal} onChange={e => updateTable2Item(item.id, 'shortTermGoal', e.target.value)} />
                      </div>
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label>長期目標期間</label>
                        <div className="date-range">
                          <input type="date" value={item.longTermGoalStart} onChange={e => updateTable2Item(item.id, 'longTermGoalStart', e.target.value)} />
                          <span>〜</span>
                          <input type="date" value={item.longTermGoalEnd} onChange={e => updateTable2Item(item.id, 'longTermGoalEnd', e.target.value)} />
                        </div>
                      </div>
                      <div className="form-group">
                        <label>短期目標期間</label>
                        <div className="date-range">
                          <input type="date" value={item.shortTermGoalStart} onChange={e => updateTable2Item(item.id, 'shortTermGoalStart', e.target.value)} />
                          <span>〜</span>
                          <input type="date" value={item.shortTermGoalEnd} onChange={e => updateTable2Item(item.id, 'shortTermGoalEnd', e.target.value)} />
                        </div>
                      </div>
                    </div>
                    <div className="form-grid-3">
                      <div className="form-group">
                        <label>サービス内容</label>
                        <input value={item.serviceContent} onChange={e => updateTable2Item(item.id, 'serviceContent', e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>サービス種別</label>
                        <input value={item.serviceType} onChange={e => updateTable2Item(item.id, 'serviceType', e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>頻度</label>
                        <input value={item.frequency} onChange={e => updateTable2Item(item.id, 'frequency', e.target.value)} placeholder="週3回" />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'table3' && version === 'v4' && (
            <div className="section">
              <div className="section-header-row">
                <h3>第3表: 週間サービス計画表 <span className="badge badge-new">V4新規</span></h3>
                <button className="btn btn-primary" onClick={addTable3Item}>スケジュール追加</button>
              </div>
              {table3Items.length === 0 ? (
                <p className="empty-message">週間スケジュールを追加してください。</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>曜日</th>
                      <th>開始時間</th>
                      <th>終了時間</th>
                      <th>サービス内容</th>
                      <th>日常生活上の活動</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table3Items.map(item => (
                      <tr key={item.id}>
                        <td>
                          <select value={item.dayOfWeek} onChange={e => updateTable3Item(item.id, 'dayOfWeek', Number(e.target.value))}>
                            {Object.entries(DAY_OF_WEEK_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                        </td>
                        <td><input type="time" value={item.startTime} onChange={e => updateTable3Item(item.id, 'startTime', e.target.value)} /></td>
                        <td><input type="time" value={item.endTime} onChange={e => updateTable3Item(item.id, 'endTime', e.target.value)} /></td>
                        <td><input value={item.serviceContent} onChange={e => updateTable3Item(item.id, 'serviceContent', e.target.value)} /></td>
                        <td><input value={item.dailyActivity} onChange={e => updateTable3Item(item.id, 'dailyActivity', e.target.value)} /></td>
                        <td><button className="btn btn-sm btn-danger" onClick={() => removeTable3Item(item.id)}>削除</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          <div className="form-actions" style={{ marginTop: '1rem' }}>
            <button className="btn btn-success" onClick={handleSave} disabled={!selectedResidentId}>
              {editingPlanId ? 'ケアプランを更新' : 'ケアプランを保存'}
            </button>
            <button className="btn btn-secondary" onClick={() => { resetForm(); setActiveTab('list'); }}>キャンセル</button>
          </div>
        </>
      )}
    </div>
  );
}
