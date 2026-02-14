import { useState } from 'react';
import { Resident, CarePlan, CareRecord, MonitoringRecord } from '../../types';

interface Props {
  residents: Resident[];
  carePlans: CarePlan[];
  careRecords: CareRecord[];
  monitoringRecords: MonitoringRecord[];
  setMonitoringRecords: (v: MonitoringRecord[]) => void;
  aiSettings: { apiKey: string; model: string };
}

const now = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];
const uid = () => crypto.randomUUID();

export default function MonitoringManagement({
  residents, carePlans, careRecords,
  monitoringRecords, setMonitoringRecords, aiSettings,
}: Props) {
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [selectedCarePlanId, setSelectedCarePlanId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [form, setForm] = useState<Partial<MonitoringRecord>>({});

  const selectedResident = residents.find(r => r.id === selectedResidentId);
  const selectedCarePlan = carePlans.find(p => p.id === selectedCarePlanId);
  const residentCarePlans = carePlans.filter(p => p.residentId === selectedResidentId && p.status === 'active');

  const getRecordSummary = (residentId: string): string => {
    return careRecords
      .filter(r => r.residentId === residentId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .map(r => {
        if (r.type === 'soap') {
          const c = r.content as { subjective: string; objective: string; assessment: string; plan: string };
          return `[${r.date}] S:${c.subjective} O:${c.objective} A:${c.assessment} P:${c.plan}`;
        }
        if (r.type === 'narrative') return `[${r.date}] ${(r.content as { content: string }).content}`;
        return `[${r.date}] 記録あり`;
      }).join('\n');
  };

  const autoFillFromCarePlan = () => {
    if (!selectedCarePlan || !selectedResident) return;
    const cp = selectedCarePlan;
    setForm({
      residentId: selectedResidentId,
      carePlanId: cp.id,
      date: today(),
      location: '利用者自宅',
      interviewee: `${selectedResident.name}（本人）`,
      goalMonitoring: cp.table2.map(t => ({
        id: uid(),
        shortTermGoal: t.shortTermGoal,
        achievement: '' as const,
        serviceStatus: '',
        evaluation: '',
      })),
      userSatisfaction: '',
      wishesChange: '',
      conditionChange: '',
      coordinationDetails: '',
      needsPlanChange: false,
      overallEvaluation: '',
      author: '',
    });
    setMode('edit');
    setEditingId(null);
  };

  const aiAssist = async () => {
    if (!aiSettings.apiKey || !selectedResident || !selectedCarePlan) return;
    setAiLoading(true);
    try {
      const memos = getRecordSummary(selectedResidentId);
      const goals = selectedCarePlan.table2.map(t => `短期目標:${t.shortTermGoal} サービス:${t.serviceContent}`).join('\n');
      const prompt = `あなたは介護支援専門員です。以下の利用者の月次モニタリング記録を作成する参考として、総合評価と今後の方針を提案してください。

利用者: ${selectedResident.name}（${selectedResident.careLevel}）
ケアプランの短期目標とサービス:
${goals}
直近の介護記録:
${memos || 'なし'}

簡潔に日本語で回答してください。`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.model}:generateContent?key=${aiSettings.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
          }),
        }
      );
      const data = await res.json();
      const result = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (result) {
        setForm(prev => ({ ...prev, overallEvaluation: (prev.overallEvaluation || '') + '\n【AI提案】\n' + result }));
      }
    } catch { /* ignore */ }
    finally { setAiLoading(false); }
  };

  const handleSave = () => {
    const record: MonitoringRecord = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      date: form.date || today(),
      location: form.location || '',
      interviewee: form.interviewee || '',
      goalMonitoring: form.goalMonitoring || [],
      userSatisfaction: form.userSatisfaction || '',
      wishesChange: form.wishesChange || '',
      conditionChange: form.conditionChange || '',
      coordinationDetails: form.coordinationDetails || '',
      needsPlanChange: form.needsPlanChange || false,
      overallEvaluation: form.overallEvaluation || '',
      author: form.author || '',
      createdAt: editingId ? (monitoringRecords.find(r => r.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setMonitoringRecords(monitoringRecords.map(r => r.id === editingId ? record : r));
    } else {
      setMonitoringRecords([...monitoringRecords, record]);
    }
    resetForm();
  };

  const handleEdit = (record: MonitoringRecord) => {
    setSelectedResidentId(record.residentId);
    setSelectedCarePlanId(record.carePlanId);
    setEditingId(record.id);
    setForm(record);
    setMode('edit');
  };

  const handleDelete = (id: string) => {
    if (!confirm('このモニタリング記録を削除しますか？')) return;
    setMonitoringRecords(monitoringRecords.filter(r => r.id !== id));
  };

  const resetForm = () => {
    setMode('list');
    setEditingId(null);
    setForm({});
  };

  return (
    <div>
      <div className="page-header">
        <h2>モニタリング記録</h2>
      </div>

      {mode === 'list' && (
        <div className="section">
          <div className="section-header-row">
            <h3>モニタリング一覧</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setMode('edit')}>新規作成</button>
          </div>

          {monitoringRecords.length === 0 ? (
            <p className="empty-message">モニタリング記録がありません。月1回の居宅訪問モニタリングを記録してください。</p>
          ) : (
            <div className="record-list">
              {[...monitoringRecords].sort((a, b) => b.date.localeCompare(a.date)).map(record => {
                const resident = residents.find(r => r.id === record.residentId);
                return (
                  <div key={record.id} className="record-card">
                    <div className="record-header">
                      <div>
                        <strong>{resident?.name || '不明'}</strong>
                        <span className="badge badge-care">{record.date}</span>
                        {record.needsPlanChange && <span className="badge badge-new">要プラン変更</span>}
                      </div>
                      <div className="record-meta">
                        <span>{record.location}</span>
                        <span>担当: {record.author}</span>
                      </div>
                    </div>
                    <div className="record-body">
                      <div className="text-small">
                        {record.goalMonitoring.slice(0, 2).map((g, i) => (
                          <div key={i}>
                            <strong>{g.shortTermGoal}</strong>: {g.achievement || '未評価'}
                          </div>
                        ))}
                        {record.goalMonitoring.length > 2 && <div className="text-muted">他{record.goalMonitoring.length - 2}項目</div>}
                      </div>
                      <p className="text-small text-muted" style={{ marginTop: '0.5rem' }}>
                        {record.overallEvaluation?.slice(0, 100)}
                      </p>
                      <div className="form-actions">
                        <button className="btn btn-primary btn-sm" onClick={() => handleEdit(record)}>編集</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(record.id)}>削除</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode === 'edit' && (
        <>
          <div className="section">
            <h3>対象利用者・ケアプラン選択</h3>
            <div className="form-grid-2">
              <div className="form-group">
                <label>利用者</label>
                <select value={selectedResidentId} onChange={e => { setSelectedResidentId(e.target.value); setSelectedCarePlanId(''); }}>
                  <option value="">選択してください</option>
                  {residents.map(r => <option key={r.id} value={r.id}>{r.name}（{r.careLevel}）</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>ケアプラン</label>
                <select value={selectedCarePlanId} onChange={e => setSelectedCarePlanId(e.target.value)}>
                  <option value="">選択してください</option>
                  {residentCarePlans.map(p => <option key={p.id} value={p.id}>{p.createdDate}作成（{p.version}）</option>)}
                </select>
              </div>
            </div>
            {selectedCarePlanId && (
              <div className="form-actions">
                <button className="btn btn-info btn-sm" onClick={autoFillFromCarePlan}>ケアプランから自動入力</button>
                <button className="btn btn-warning btn-sm" onClick={aiAssist} disabled={aiLoading}>
                  {aiLoading ? 'AI生成中...' : 'AI提案'}
                </button>
              </div>
            )}
          </div>

          <div className="section">
            <h3>モニタリング記録</h3>
            <div className="form-grid-3">
              <div className="form-group">
                <label>実施日</label>
                <input type="date" value={form.date || ''} onChange={e => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="form-group">
                <label>実施場所</label>
                <input value={form.location || ''} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="利用者自宅" />
              </div>
              <div className="form-group">
                <label>面談相手</label>
                <input value={form.interviewee || ''} onChange={e => setForm({ ...form, interviewee: e.target.value })} />
              </div>
            </div>

            <div className="form-section-title">目標達成状況</div>
            {(form.goalMonitoring || []).map((g, i) => (
              <div key={g.id} className="card-item">
                <div className="card-item-header">
                  <h4>短期目標: {g.shortTermGoal || `項目 ${i + 1}`}</h4>
                  <button className="btn btn-danger btn-sm" onClick={() => setForm({
                    ...form, goalMonitoring: form.goalMonitoring?.filter((_, j) => j !== i),
                  })}>削除</button>
                </div>
                <div className="form-grid-3">
                  <div className="form-group">
                    <label>短期目標</label>
                    <input value={g.shortTermGoal} onChange={e => {
                      const gm = [...(form.goalMonitoring || [])];
                      gm[i] = { ...g, shortTermGoal: e.target.value };
                      setForm({ ...form, goalMonitoring: gm });
                    }} />
                  </div>
                  <div className="form-group">
                    <label>達成度</label>
                    <select value={g.achievement} onChange={e => {
                      const gm = [...(form.goalMonitoring || [])];
                      gm[i] = { ...g, achievement: e.target.value as MonitoringRecord['goalMonitoring'][0]['achievement'] };
                      setForm({ ...form, goalMonitoring: gm });
                    }}>
                      <option value="">未評価</option>
                      <option value="達成">達成</option>
                      <option value="一部達成">一部達成</option>
                      <option value="未達成">未達成</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>サービス実施状況</label>
                    <input value={g.serviceStatus} onChange={e => {
                      const gm = [...(form.goalMonitoring || [])];
                      gm[i] = { ...g, serviceStatus: e.target.value };
                      setForm({ ...form, goalMonitoring: gm });
                    }} placeholder="計画通り/変更あり" />
                  </div>
                </div>
                <div className="form-group">
                  <label>評価</label>
                  <textarea rows={2} value={g.evaluation} onChange={e => {
                    const gm = [...(form.goalMonitoring || [])];
                    gm[i] = { ...g, evaluation: e.target.value };
                    setForm({ ...form, goalMonitoring: gm });
                  }} />
                </div>
              </div>
            ))}
            <button className="btn btn-secondary btn-sm" onClick={() => setForm({
              ...form, goalMonitoring: [...(form.goalMonitoring || []), { id: uid(), shortTermGoal: '', achievement: '' as const, serviceStatus: '', evaluation: '' }],
            })}>+ 目標項目追加</button>

            <div className="form-section-title">総合評価</div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>利用者の満足度</label>
                <input value={form.userSatisfaction || ''} onChange={e => setForm({ ...form, userSatisfaction: e.target.value })} />
              </div>
              <div className="form-group">
                <label>意向の変化</label>
                <input value={form.wishesChange || ''} onChange={e => setForm({ ...form, wishesChange: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>心身の状態変化</label>
              <textarea rows={2} value={form.conditionChange || ''} onChange={e => setForm({ ...form, conditionChange: e.target.value })} />
            </div>
            <div className="form-group">
              <label>事業者との調整内容</label>
              <textarea rows={2} value={form.coordinationDetails || ''} onChange={e => setForm({ ...form, coordinationDetails: e.target.value })} />
            </div>
            <div className="form-group">
              <label>
                <input type="checkbox" checked={form.needsPlanChange || false} onChange={e => setForm({ ...form, needsPlanChange: e.target.checked })} />
                {' '}ケアプラン変更の必要性あり
              </label>
            </div>
            <div className="form-group">
              <label>総合評価・今後の方針</label>
              <textarea rows={3} value={form.overallEvaluation || ''} onChange={e => setForm({ ...form, overallEvaluation: e.target.value })} />
            </div>
            <div className="form-group">
              <label>担当介護支援専門員</label>
              <input value={form.author || ''} onChange={e => setForm({ ...form, author: e.target.value })} />
            </div>

            {aiLoading && <p className="ai-disclaimer">AIの出力は参考情報です。必ず内容を確認してください。</p>}

            <div className="form-actions">
              <button className="btn btn-primary" onClick={handleSave}>保存</button>
              <button className="btn btn-secondary" onClick={resetForm}>キャンセル</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
