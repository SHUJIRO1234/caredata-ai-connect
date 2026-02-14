import { useState } from 'react';
import { Resident, CarePlan, CareRecord, ServiceProvider, ServiceProviderMeeting } from '../../types';

interface Props {
  residents: Resident[];
  carePlans: CarePlan[];
  careRecords: CareRecord[];
  serviceProviders: ServiceProvider[];
  meetings: ServiceProviderMeeting[];
  setMeetings: (v: ServiceProviderMeeting[]) => void;
  aiSettings: { apiKey: string; model: string };
}

const now = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];
const uid = () => crypto.randomUUID();

export default function MeetingMinutes({
  residents, carePlans, careRecords, serviceProviders,
  meetings, setMeetings, aiSettings,
}: Props) {
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [selectedCarePlanId, setSelectedCarePlanId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [form, setForm] = useState<Partial<ServiceProviderMeeting>>({});

  const residentCarePlans = carePlans.filter(p => p.residentId === selectedResidentId && p.status === 'active');
  const selectedCarePlan = carePlans.find(p => p.id === selectedCarePlanId);
  const selectedResident = residents.find(r => r.id === selectedResidentId);

  const getRecordSummary = (residentId: string): string => {
    return careRecords
      .filter(r => r.residentId === residentId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .map(r => {
        if (r.type === 'soap') {
          const c = r.content as { subjective: string; objective: string; assessment: string; plan: string };
          return `[${r.date}] S:${c.subjective} A:${c.assessment} P:${c.plan}`;
        }
        if (r.type === 'narrative') return `[${r.date}] ${(r.content as { content: string }).content}`;
        return `[${r.date}] 記録あり`;
      }).join('\n');
  };

  const autoFillFromCarePlan = () => {
    if (!selectedCarePlan || !selectedResident) return;
    const cp = selectedCarePlan;

    // Pre-fill attendees from service providers
    const relevantProviders = serviceProviders.filter(sp => {
      const serviceTypes = cp.table2.map(t => t.serviceType.toLowerCase());
      return serviceTypes.some(st =>
        (sp.serviceType === 'home_care' && st.includes('訪問介護')) ||
        (sp.serviceType === 'home_nursing' && st.includes('訪問看護')) ||
        (sp.serviceType === 'day_service' && st.includes('通所')) ||
        (sp.serviceType === 'welfare_equipment' && st.includes('福祉用具'))
      );
    });

    const attendees = [
      ...relevantProviders.map(sp => ({
        id: uid(),
        affiliation: sp.name,
        profession: sp.responsiblePerson ? '担当者' : '管理者',
        name: sp.responsiblePerson || sp.managerName,
      })),
    ];

    // Pre-fill discussion items from care plan goals
    const discussionItems = cp.table2.map(t => ({
      id: uid(),
      item: t.needs,
      content: `長期目標: ${t.longTermGoal}\n短期目標: ${t.shortTermGoal}\nサービス: ${t.serviceContent}`,
    }));

    const existingMeetingsCount = meetings.filter(m => m.residentId === selectedResidentId).length;

    setForm({
      residentId: selectedResidentId,
      carePlanId: cp.id,
      createdDate: today(),
      meetingDate: today(),
      meetingTime: '',
      meetingLocation: '利用者自宅',
      meetingCount: existingMeetingsCount + 1,
      carePlanAuthor: '',
      attendees,
      absentees: [],
      discussionItems,
      conclusion: '',
      remainingIssues: '',
      nextMeetingDate: '',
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
      const goals = selectedCarePlan.table2.map(t => `ニーズ:${t.needs} サービス:${t.serviceContent}`).join('\n');

      const prompt = `あなたは介護支援専門員です。サービス担当者会議の検討内容と結論を提案してください。

利用者: ${selectedResident.name}（${selectedResident.careLevel}）
ケアプランの内容:
${goals}
直近の介護記録:
${memos || 'なし'}

各検討項目に対する具体的な検討内容と、会議全体の結論を簡潔に日本語で提案してください。`;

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
        setForm(prev => ({ ...prev, conclusion: (prev.conclusion || '') + '\n【AI提案】\n' + result }));
      }
    } catch { /* ignore */ }
    finally { setAiLoading(false); }
  };

  const handleSave = () => {
    const meeting: ServiceProviderMeeting = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      createdDate: form.createdDate || today(),
      meetingDate: form.meetingDate || today(),
      meetingTime: form.meetingTime || '',
      meetingLocation: form.meetingLocation || '',
      meetingCount: form.meetingCount || 1,
      carePlanAuthor: form.carePlanAuthor || '',
      attendees: form.attendees || [],
      absentees: form.absentees || [],
      discussionItems: form.discussionItems || [],
      conclusion: form.conclusion || '',
      remainingIssues: form.remainingIssues || '',
      nextMeetingDate: form.nextMeetingDate || '',
      author: form.author || '',
      createdAt: editingId ? (meetings.find(m => m.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setMeetings(meetings.map(m => m.id === editingId ? meeting : m));
    } else {
      setMeetings([...meetings, meeting]);
    }
    resetForm();
  };

  const handleEdit = (meeting: ServiceProviderMeeting) => {
    setSelectedResidentId(meeting.residentId);
    setSelectedCarePlanId(meeting.carePlanId);
    setEditingId(meeting.id);
    setForm(meeting);
    setMode('edit');
  };

  const handleDelete = (id: string) => {
    if (!confirm('この会議録を削除しますか？')) return;
    setMeetings(meetings.filter(m => m.id !== id));
  };

  const resetForm = () => {
    setMode('list');
    setEditingId(null);
    setForm({});
  };

  return (
    <div>
      <div className="page-header">
        <h2>サービス担当者会議の要点（第4表）</h2>
      </div>

      {mode === 'list' && (
        <div className="section">
          <div className="section-header-row">
            <h3>会議録一覧</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setMode('edit')}>新規作成</button>
          </div>

          {meetings.length === 0 ? (
            <p className="empty-message">会議録がありません。サービス担当者会議を開催した際に記録してください。</p>
          ) : (
            <div className="record-list">
              {[...meetings].sort((a, b) => b.meetingDate.localeCompare(a.meetingDate)).map(meeting => {
                const resident = residents.find(r => r.id === meeting.residentId);
                return (
                  <div key={meeting.id} className="record-card">
                    <div className="record-header">
                      <div>
                        <strong>{resident?.name || '不明'}</strong>
                        <span className="badge badge-care">第{meeting.meetingCount}回</span>
                        <span className="badge">{meeting.meetingDate}</span>
                      </div>
                      <div className="record-meta">
                        <span>{meeting.meetingLocation}</span>
                        <span>出席者: {meeting.attendees.length}名</span>
                      </div>
                    </div>
                    <div className="record-body">
                      <p className="text-small">
                        <strong>検討項目: </strong>
                        {meeting.discussionItems.map(d => d.item).join('、')}
                      </p>
                      <p className="text-small text-muted" style={{ marginTop: '0.3rem' }}>
                        {meeting.conclusion?.slice(0, 100)}
                      </p>
                      <div className="form-actions">
                        <button className="btn btn-primary btn-sm" onClick={() => handleEdit(meeting)}>編集</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(meeting.id)}>削除</button>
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
            <h3>会議基本情報</h3>
            <div className="form-grid-3">
              <div className="form-group">
                <label>開催日</label>
                <input type="date" value={form.meetingDate || ''} onChange={e => setForm({ ...form, meetingDate: e.target.value })} />
              </div>
              <div className="form-group">
                <label>開催時間</label>
                <input value={form.meetingTime || ''} onChange={e => setForm({ ...form, meetingTime: e.target.value })} placeholder="例: 14:00〜15:00" />
              </div>
              <div className="form-group">
                <label>開催場所</label>
                <input value={form.meetingLocation || ''} onChange={e => setForm({ ...form, meetingLocation: e.target.value })} />
              </div>
            </div>
            <div className="form-grid-3">
              <div className="form-group">
                <label>開催回数</label>
                <input type="number" value={form.meetingCount || ''} onChange={e => setForm({ ...form, meetingCount: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>居宅サービス計画作成者</label>
                <input value={form.carePlanAuthor || ''} onChange={e => setForm({ ...form, carePlanAuthor: e.target.value })} />
              </div>
              <div className="form-group">
                <label>記録者</label>
                <input value={form.author || ''} onChange={e => setForm({ ...form, author: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="section">
            <div className="section-header-row">
              <h3>出席者</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setForm({
                ...form, attendees: [...(form.attendees || []), { id: uid(), affiliation: '', profession: '', name: '' }],
              })}>+ 追加</button>
            </div>
            {(form.attendees || []).length === 0 ? (
              <p className="empty-message">出席者を追加してください</p>
            ) : (
              <table>
                <thead><tr><th>所属</th><th>職種</th><th>氏名</th><th></th></tr></thead>
                <tbody>
                  {(form.attendees || []).map((a, i) => (
                    <tr key={a.id}>
                      <td>
                        <input className="table-input" value={a.affiliation} onChange={e => {
                          const attendees = [...(form.attendees || [])];
                          attendees[i] = { ...a, affiliation: e.target.value };
                          setForm({ ...form, attendees });
                        }} />
                      </td>
                      <td>
                        <input className="table-input" value={a.profession} onChange={e => {
                          const attendees = [...(form.attendees || [])];
                          attendees[i] = { ...a, profession: e.target.value };
                          setForm({ ...form, attendees });
                        }} />
                      </td>
                      <td>
                        <input className="table-input" value={a.name} onChange={e => {
                          const attendees = [...(form.attendees || [])];
                          attendees[i] = { ...a, name: e.target.value };
                          setForm({ ...form, attendees });
                        }} />
                      </td>
                      <td>
                        <button className="btn btn-danger btn-sm" onClick={() => setForm({
                          ...form, attendees: form.attendees?.filter((_, j) => j !== i),
                        })}>削除</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="section">
            <div className="section-header-row">
              <h3>欠席者・照会</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setForm({
                ...form, absentees: [...(form.absentees || []), { id: uid(), affiliation: '', name: '', reason: '', inquiryDate: '', inquiryContent: '', inquiryResponse: '' }],
              })}>+ 追加</button>
            </div>
            {(form.absentees || []).map((a, i) => (
              <div key={a.id} className="card-item">
                <div className="card-item-header">
                  <h4>欠席者 {i + 1}</h4>
                  <button className="btn btn-danger btn-sm" onClick={() => setForm({
                    ...form, absentees: form.absentees?.filter((_, j) => j !== i),
                  })}>削除</button>
                </div>
                <div className="form-grid-3">
                  <div className="form-group">
                    <label>所属・氏名</label>
                    <input value={`${a.affiliation} ${a.name}`} onChange={e => {
                      const parts = e.target.value.split(' ');
                      const absentees = [...(form.absentees || [])];
                      absentees[i] = { ...a, affiliation: parts[0] || '', name: parts.slice(1).join(' ') || '' };
                      setForm({ ...form, absentees });
                    }} />
                  </div>
                  <div className="form-group">
                    <label>欠席理由</label>
                    <input value={a.reason} onChange={e => {
                      const absentees = [...(form.absentees || [])];
                      absentees[i] = { ...a, reason: e.target.value };
                      setForm({ ...form, absentees });
                    }} />
                  </div>
                  <div className="form-group">
                    <label>照会日</label>
                    <input type="date" value={a.inquiryDate} onChange={e => {
                      const absentees = [...(form.absentees || [])];
                      absentees[i] = { ...a, inquiryDate: e.target.value };
                      setForm({ ...form, absentees });
                    }} />
                  </div>
                </div>
                <div className="form-group">
                  <label>照会内容</label>
                  <textarea rows={2} value={a.inquiryContent} onChange={e => {
                    const absentees = [...(form.absentees || [])];
                    absentees[i] = { ...a, inquiryContent: e.target.value };
                    setForm({ ...form, absentees });
                  }} />
                </div>
                <div className="form-group">
                  <label>回答</label>
                  <textarea rows={2} value={a.inquiryResponse} onChange={e => {
                    const absentees = [...(form.absentees || [])];
                    absentees[i] = { ...a, inquiryResponse: e.target.value };
                    setForm({ ...form, absentees });
                  }} />
                </div>
              </div>
            ))}
          </div>

          <div className="section">
            <div className="section-header-row">
              <h3>検討項目</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setForm({
                ...form, discussionItems: [...(form.discussionItems || []), { id: uid(), item: '', content: '' }],
              })}>+ 追加</button>
            </div>
            {(form.discussionItems || []).map((d, i) => (
              <div key={d.id} className="card-item">
                <div className="card-item-header">
                  <h4>検討項目 {i + 1}</h4>
                  <button className="btn btn-danger btn-sm" onClick={() => setForm({
                    ...form, discussionItems: form.discussionItems?.filter((_, j) => j !== i),
                  })}>削除</button>
                </div>
                <div className="form-group">
                  <label>項目</label>
                  <input value={d.item} onChange={e => {
                    const items = [...(form.discussionItems || [])];
                    items[i] = { ...d, item: e.target.value };
                    setForm({ ...form, discussionItems: items });
                  }} />
                </div>
                <div className="form-group">
                  <label>検討内容</label>
                  <textarea rows={3} value={d.content} onChange={e => {
                    const items = [...(form.discussionItems || [])];
                    items[i] = { ...d, content: e.target.value };
                    setForm({ ...form, discussionItems: items });
                  }} />
                </div>
              </div>
            ))}
          </div>

          <div className="section">
            <h3>結論・課題</h3>
            <div className="form-group">
              <label>結論</label>
              <textarea rows={3} value={form.conclusion || ''} onChange={e => setForm({ ...form, conclusion: e.target.value })} />
            </div>
            <div className="form-group">
              <label>残された課題</label>
              <textarea rows={2} value={form.remainingIssues || ''} onChange={e => setForm({ ...form, remainingIssues: e.target.value })} />
            </div>
            <div className="form-group">
              <label>次回開催時期</label>
              <input value={form.nextMeetingDate || ''} onChange={e => setForm({ ...form, nextMeetingDate: e.target.value })} placeholder="例: 3ヶ月後（2025年7月頃）" />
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
