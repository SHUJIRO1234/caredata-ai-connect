import { useState } from 'react';
import { Resident, CareRecord, ProgressNote, PROGRESS_NOTE_CATEGORIES, ProgressNoteCategory } from '../../types';

interface Props {
  residents: Resident[];
  careRecords: CareRecord[];
  progressNotes: ProgressNote[];
  setProgressNotes: (v: ProgressNote[]) => void;
}

const now = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];
const uid = () => crypto.randomUUID();
const currentTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function ProgressNotes({ residents, careRecords, progressNotes, setProgressNotes }: Props) {
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState<Partial<ProgressNote>>({
    date: today(),
    time: currentTime(),
    category: '電話',
  });

  const filteredNotes = selectedResidentId
    ? progressNotes.filter(n => n.residentId === selectedResidentId)
    : progressNotes;

  const sortedNotes = [...filteredNotes].sort((a, b) => {
    const dateComp = b.date.localeCompare(a.date);
    if (dateComp !== 0) return dateComp;
    return b.time.localeCompare(a.time);
  });

  // Import from care records (voice/memo data)
  const importFromCareRecords = () => {
    if (!selectedResidentId) { alert('利用者を選択してください'); return; }
    const recentRecords = careRecords
      .filter(r => r.residentId === selectedResidentId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    if (recentRecords.length === 0) { alert('直近の介護記録がありません'); return; }

    const content = recentRecords.map(r => {
      if (r.type === 'soap') {
        const c = r.content as { subjective: string; objective: string; assessment: string; plan: string };
        return `[${r.date} ${r.time}] S:${c.subjective} O:${c.objective} A:${c.assessment} P:${c.plan}`;
      }
      if (r.type === 'narrative') {
        return `[${r.date} ${r.time}] ${(r.content as { content: string }).content}`;
      }
      const c = r.content as { focus: string; subjective: string; objective: string; assessment: string; intervention: string; plan: string };
      return `[${r.date} ${r.time}] F:${c.focus} S:${c.subjective} O:${c.objective} A:${c.assessment} I:${c.intervention} P:${c.plan}`;
    }).join('\n');

    setForm(prev => ({
      ...prev,
      residentId: selectedResidentId,
      content: (prev.content || '') + (prev.content ? '\n' : '') + '【介護記録から取込】\n' + content,
    }));
    setShowForm(true);
  };

  const handleSave = () => {
    if (!form.residentId && selectedResidentId) {
      form.residentId = selectedResidentId;
    }
    if (!form.residentId) { alert('利用者を選択してください'); return; }

    const note: ProgressNote = {
      id: editingId || uid(),
      residentId: form.residentId,
      date: form.date || today(),
      time: form.time || currentTime(),
      category: form.category || '電話',
      content: form.content || '',
      professionalJudgment: form.professionalJudgment || '',
      userFamilyView: form.userFamilyView || '',
      author: form.author || '',
      createdAt: editingId ? (progressNotes.find(n => n.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };

    if (editingId) {
      setProgressNotes(progressNotes.map(n => n.id === editingId ? note : n));
    } else {
      setProgressNotes([...progressNotes, note]);
    }
    resetForm();
  };

  const handleEdit = (note: ProgressNote) => {
    setSelectedResidentId(note.residentId);
    setEditingId(note.id);
    setForm(note);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm('この経過記録を削除しますか？')) return;
    setProgressNotes(progressNotes.filter(n => n.id !== id));
  };

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setForm({ date: today(), time: currentTime(), category: '電話' });
  };

  const getCategoryBadgeClass = (cat: ProgressNoteCategory): string => {
    switch (cat) {
      case '訪問': return 'badge-soap';
      case '電話': return 'badge-care';
      case '会議': return 'badge-fsoaip';
      case 'メール': case 'FAX': return 'badge-narrative';
      case '来所': return 'badge-ai';
      default: return '';
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>支援経過記録（第5表）</h2>
      </div>

      <div className="section">
        <div className="section-header-row">
          <div className="form-grid-2" style={{ flex: 1 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)}>
                <option value="">全利用者</option>
                {residents.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          </div>
          <div className="action-buttons">
            <button className="btn btn-info btn-sm" onClick={importFromCareRecords}>記録から取込</button>
            <button className="btn btn-primary btn-sm" onClick={() => { resetForm(); setShowForm(true); }}>新規記録</button>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="section">
          <h3>{editingId ? '経過記録 編集' : '経過記録 新規作成'}</h3>
          <div className="form-grid-3">
            <div className="form-group">
              <label>利用者</label>
              <select value={form.residentId || selectedResidentId} onChange={e => setForm({ ...form, residentId: e.target.value })}>
                <option value="">選択</option>
                {residents.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>日付</label>
              <input type="date" value={form.date || ''} onChange={e => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="form-group">
              <label>時刻</label>
              <input type="time" value={form.time || ''} onChange={e => setForm({ ...form, time: e.target.value })} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>区分</label>
              <select value={form.category || '電話'} onChange={e => setForm({ ...form, category: e.target.value as ProgressNoteCategory })}>
                {PROGRESS_NOTE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>記録者</label>
              <input value={form.author || ''} onChange={e => setForm({ ...form, author: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label>内容（事実）</label>
            <textarea rows={4} value={form.content || ''} onChange={e => setForm({ ...form, content: e.target.value })}
              placeholder="事実を客観的に記録してください" />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>専門的判断（介護支援専門員としての判断）</label>
              <textarea rows={2} value={form.professionalJudgment || ''} onChange={e => setForm({ ...form, professionalJudgment: e.target.value })} />
            </div>
            <div className="form-group">
              <label>利用者・家族の考え</label>
              <textarea rows={2} value={form.userFamilyView || ''} onChange={e => setForm({ ...form, userFamilyView: e.target.value })} />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" onClick={handleSave}>保存</button>
            <button className="btn btn-secondary" onClick={resetForm}>キャンセル</button>
          </div>
        </div>
      )}

      <div className="section">
        <h3>経過記録一覧 ({sortedNotes.length}件)</h3>
        {sortedNotes.length === 0 ? (
          <p className="empty-message">経過記録がありません。</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: '100px' }}>日時</th>
                <th style={{ width: '60px' }}>区分</th>
                <th style={{ width: '80px' }}>利用者</th>
                <th>内容</th>
                <th style={{ width: '100px' }}>判断・方針</th>
                <th style={{ width: '70px' }}>記録者</th>
                <th style={{ width: '80px' }}></th>
              </tr>
            </thead>
            <tbody>
              {sortedNotes.map(note => {
                const resident = residents.find(r => r.id === note.residentId);
                return (
                  <tr key={note.id}>
                    <td className="text-small">{note.date}<br />{note.time}</td>
                    <td><span className={`badge ${getCategoryBadgeClass(note.category)}`}>{note.category}</span></td>
                    <td>{resident?.name || '不明'}</td>
                    <td className="text-small" style={{ whiteSpace: 'pre-wrap', maxWidth: '300px' }}>{note.content?.slice(0, 150)}{(note.content?.length || 0) > 150 ? '...' : ''}</td>
                    <td className="text-small">{note.professionalJudgment?.slice(0, 50)}</td>
                    <td>{note.author}</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn btn-primary btn-sm" onClick={() => handleEdit(note)}>編集</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(note.id)}>削除</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
