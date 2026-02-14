import { useState } from 'react';
import { Resident, CARE_LEVELS, CareLevel } from '../../types';

interface Props {
  residents: Resident[];
  setResidents: (residents: Resident[]) => void;
}

const emptyResident: Omit<Resident, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '', furigana: '', gender: 1, birthDate: '',
  address: '', phoneNumber: '',
  emergencyContact: { name: '', relationship: '', phoneNumber: '' },
  insuredNumber: '', careLevel: '要介護1',
  certStartDate: '', certEndDate: '',
  primaryDoctor: { name: '', institution: '', phoneNumber: '' },
  adlIndependenceLevel: '', dementiaIndependenceLevel: '',
  notes: '',
};

export default function ResidentManagement({ residents, setResidents }: Props) {
  const [form, setForm] = useState(emptyResident);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();

    if (editingId) {
      setResidents(residents.map(r =>
        r.id === editingId ? { ...r, ...form, updatedAt: now } : r
      ));
      setEditingId(null);
    } else {
      const newResident: Resident = {
        ...form,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      setResidents([...residents, newResident]);
    }
    setForm(emptyResident);
  };

  const handleEdit = (resident: Resident) => {
    setEditingId(resident.id);
    const { id, createdAt, updatedAt, ...rest } = resident;
    setForm(rest);
  };

  const handleDelete = (id: string) => {
    if (confirm('この利用者を削除しますか？')) {
      setResidents(residents.filter(r => r.id !== id));
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setForm(emptyResident);
  };

  const filteredResidents = residents.filter(r =>
    r.name.includes(searchTerm) || r.furigana.includes(searchTerm) || r.insuredNumber.includes(searchTerm)
  );

  const calcAge = (birthDate: string): number => {
    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  return (
    <div>
      <div className="page-header">
        <h2>利用者管理</h2>
      </div>

      <div className="section">
        <h3>{editingId ? '利用者を編集' : '新規利用者を登録'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid-3">
            <div className="form-group">
              <label>氏名 *</label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>フリガナ *</label>
              <input value={form.furigana} onChange={e => setForm({ ...form, furigana: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>性別</label>
              <select value={form.gender} onChange={e => setForm({ ...form, gender: Number(e.target.value) as 1 | 2 })}>
                <option value={1}>男</option>
                <option value={2}>女</option>
              </select>
            </div>
            <div className="form-group">
              <label>生年月日 *</label>
              <input type="date" value={form.birthDate} onChange={e => setForm({ ...form, birthDate: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>被保険者番号 (10桁)</label>
              <input value={form.insuredNumber} maxLength={10}
                onChange={e => setForm({ ...form, insuredNumber: e.target.value })}
                placeholder="0123456789" />
            </div>
            <div className="form-group">
              <label>要介護度</label>
              <select value={form.careLevel} onChange={e => setForm({ ...form, careLevel: e.target.value as CareLevel })}>
                {CARE_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>認定有効期間（開始）</label>
              <input type="date" value={form.certStartDate} onChange={e => setForm({ ...form, certStartDate: e.target.value })} />
            </div>
            <div className="form-group">
              <label>認定有効期間（終了）</label>
              <input type="date" value={form.certEndDate} onChange={e => setForm({ ...form, certEndDate: e.target.value })} />
            </div>
            <div className="form-group">
              <label>電話番号</label>
              <input value={form.phoneNumber} onChange={e => setForm({ ...form, phoneNumber: e.target.value })} />
            </div>
          </div>

          <div className="form-group">
            <label>住所</label>
            <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
          </div>

          <h4 className="form-section-title">緊急連絡先</h4>
          <div className="form-grid-3">
            <div className="form-group">
              <label>氏名</label>
              <input value={form.emergencyContact.name}
                onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, name: e.target.value } })} />
            </div>
            <div className="form-group">
              <label>続柄</label>
              <input value={form.emergencyContact.relationship}
                onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, relationship: e.target.value } })} />
            </div>
            <div className="form-group">
              <label>電話番号</label>
              <input value={form.emergencyContact.phoneNumber}
                onChange={e => setForm({ ...form, emergencyContact: { ...form.emergencyContact, phoneNumber: e.target.value } })} />
            </div>
          </div>

          <h4 className="form-section-title">主治医情報</h4>
          <div className="form-grid-3">
            <div className="form-group">
              <label>医師名</label>
              <input value={form.primaryDoctor.name}
                onChange={e => setForm({ ...form, primaryDoctor: { ...form.primaryDoctor, name: e.target.value } })} />
            </div>
            <div className="form-group">
              <label>医療機関名</label>
              <input value={form.primaryDoctor.institution}
                onChange={e => setForm({ ...form, primaryDoctor: { ...form.primaryDoctor, institution: e.target.value } })} />
            </div>
            <div className="form-group">
              <label>電話番号</label>
              <input value={form.primaryDoctor.phoneNumber}
                onChange={e => setForm({ ...form, primaryDoctor: { ...form.primaryDoctor, phoneNumber: e.target.value } })} />
            </div>
          </div>

          <h4 className="form-section-title">日常生活自立度</h4>
          <div className="form-grid-2">
            <div className="form-group">
              <label>障害高齢者の日常生活自立度</label>
              <select value={form.adlIndependenceLevel}
                onChange={e => setForm({ ...form, adlIndependenceLevel: e.target.value })}>
                <option value="">選択してください</option>
                <option value="自立">自立</option>
                <option value="J1">J1</option><option value="J2">J2</option>
                <option value="A1">A1</option><option value="A2">A2</option>
                <option value="B1">B1</option><option value="B2">B2</option>
                <option value="C1">C1</option><option value="C2">C2</option>
              </select>
            </div>
            <div className="form-group">
              <label>認知症高齢者の日常生活自立度</label>
              <select value={form.dementiaIndependenceLevel}
                onChange={e => setForm({ ...form, dementiaIndependenceLevel: e.target.value })}>
                <option value="">選択してください</option>
                <option value="自立">自立</option>
                <option value="I">I</option>
                <option value="IIa">IIa</option><option value="IIb">IIb</option>
                <option value="IIIa">IIIa</option><option value="IIIb">IIIb</option>
                <option value="IV">IV</option><option value="M">M</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>備考</label>
            <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              {editingId ? '更新' : '登録'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={handleCancel}>
                キャンセル
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="section">
        <div className="section-header-row">
          <h3>利用者一覧（{filteredResidents.length}名）</h3>
          <input
            className="search-input"
            placeholder="氏名・フリガナ・被保険者番号で検索..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        {filteredResidents.length === 0 ? (
          <p className="empty-message">利用者が登録されていません。</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>氏名</th>
                  <th>年齢</th>
                  <th>要介護度</th>
                  <th>被保険者番号</th>
                  <th>認定有効期限</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredResidents.map(r => (
                  <tr key={r.id}>
                    <td>
                      <div>{r.name}</div>
                      <div className="text-small text-muted">{r.furigana}</div>
                    </td>
                    <td>{r.birthDate ? calcAge(r.birthDate) + '歳' : '-'}</td>
                    <td><span className="badge badge-care">{r.careLevel}</span></td>
                    <td className="text-mono">{r.insuredNumber || '-'}</td>
                    <td>{r.certEndDate || '-'}</td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn btn-sm btn-primary" onClick={() => handleEdit(r)}>編集</button>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(r.id)}>削除</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
