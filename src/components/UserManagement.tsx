import { useState, useRef } from 'react';
import { User } from '../types';
import { geocodeAddress } from '../utils/geocoding';
import { normalizeAddress, normalizePhoneNumber } from '../utils/textNormalization';

interface Props {
  users: User[];
  setUsers: (users: User[]) => void;
}

export default function UserManagement({ users, setUsers }: Props) {
  const [editing, setEditing] = useState<User | null>(null);
  const [geocoding, setGeocoding] = useState<boolean>(false);
  const lastGeocodedAddress = useRef<string>('');
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [formData, setFormData] = useState<Partial<User>>({
    name: '',
    address: '',
    latitude: 35.6812,
    longitude: 139.7671,
    pickupTime: '09:00',
    dropoffTime: '16:00',
    phoneNumber: '',
    notes: '',
    serviceDay: [],
    wheelchairUser: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.address) {
      alert('名前と住所は必須です');
      return;
    }

    if (editing) {
      // 編集
      setUsers(
        users.map((u) =>
          u.id === editing.id ? { ...formData, id: editing.id } as User : u
        )
      );
      setEditing(null);
    } else {
      // 新規追加
      const newUser: User = {
        ...formData,
        id: Date.now().toString(),
      } as User;
      setUsers([...users, newUser]);
    }

    // フォームリセット
    setFormData({
      name: '',
      address: '',
      latitude: 35.6812,
      longitude: 139.7671,
      pickupTime: '09:00',
      dropoffTime: '16:00',
      phoneNumber: '',
      notes: '',
      serviceDay: [],
      wheelchairUser: false,
    });
  };

  const handleEdit = (user: User) => {
    setEditing(user);
    setFormData(user);
  };

  const handleDelete = (id: string) => {
    if (confirm('この利用者を削除してもよろしいですか?')) {
      setUsers(users.filter((u) => u.id !== id));
    }
  };

  const handleCancel = () => {
    setEditing(null);
    setFormData({
      name: '',
      address: '',
      latitude: 35.6812,
      longitude: 139.7671,
      pickupTime: '09:00',
      dropoffTime: '16:00',
      phoneNumber: '',
      notes: '',
      serviceDay: [],
      wheelchairUser: false,
    });
  };

  const handleServiceDayChange = (day: string) => {
    const current = formData.serviceDay || [];
    if (current.includes(day)) {
      setFormData({
        ...formData,
        serviceDay: current.filter((d) => d !== day),
      });
    } else {
      setFormData({
        ...formData,
        serviceDay: [...current, day],
      });
    }
  };

  const handleGeocoding = async () => {
    if (!formData.address) {
      alert('住所を入力してください');
      return;
    }

    setGeocoding(true);
    try {
      console.log('=== ジオコーディング開始 ===');
      console.log('住所:', formData.address);

      const result = await geocodeAddress(formData.address);

      console.log('結果:', result);

      if (result) {
        setFormData({
          ...formData,
          latitude: result.latitude,
          longitude: result.longitude,
        });
        lastGeocodedAddress.current = formData.address;
        alert(`✅ 位置情報を取得しました！\n\n住所: ${result.displayName}\n緯度: ${result.latitude}\n経度: ${result.longitude}`);
      } else {
        alert(`❌ 位置情報を取得できませんでした。\n\n考えられる原因：\n• 住所の形式が認識できない\n• APIがブロックされている\n• ネットワークエラー\n\nブラウザのコンソール（F12）でエラー詳細を確認するか、\n手動で緯度・経度を入力してください。`);
      }
    } catch (error) {
      console.error('Geocoding error:', error);
      alert(`❌ エラーが発生しました\n\nエラー内容: ${error}\n\nブラウザのコンソール（F12）で詳細を確認してください。`);
    } finally {
      setGeocoding(false);
    }
  };

  // 住所入力後に自動でジオコーディング
  const handleAddressBlur = async () => {
    if (!formData.address || formData.address === lastGeocodedAddress.current || geocoding) {
      return;
    }

    setGeocoding(true);
    try {
      const result = await geocodeAddress(formData.address);
      if (result) {
        setFormData({
          ...formData,
          latitude: result.latitude,
          longitude: result.longitude,
        });
        lastGeocodedAddress.current = formData.address;
      }
    } catch (error) {
      console.error('Auto geocoding error:', error);
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <div className="section">
      <h2>利用者管理</h2>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label>名前 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>電話番号</label>
            <input
              type="tel"
              value={formData.phoneNumber}
              onChange={(e) => setFormData({ ...formData, phoneNumber: normalizePhoneNumber(e.target.value) })}
            />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>住所 *</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'start' }}>
              <div style={{ flex: 1 }}>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: isComposing ? e.target.value : normalizeAddress(e.target.value) })}
                  onCompositionStart={() => setIsComposing(true)}
                  onCompositionEnd={() => setIsComposing(false)}
                  onBlur={handleAddressBlur}
                  required
                  style={{ width: '100%' }}
                />
                <small style={{ color: '#666', fontSize: '0.85rem', display: 'block', marginTop: '0.25rem' }}>
                  {geocoding ? '📍 位置情報を自動取得中...' : '※ 住所入力後、他の欄をクリックすると自動で緯度・経度を取得します'}
                </small>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleGeocoding}
                disabled={geocoding || !formData.address}
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem', whiteSpace: 'nowrap' }}
              >
                {geocoding ? '取得中...' : '手動取得'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>緯度</label>
            <input
              type="number"
              step="0.000001"
              value={formData.latitude}
              onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>経度</label>
            <input
              type="number"
              step="0.000001"
              value={formData.longitude}
              onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>迎え時刻</label>
            <input
              type="time"
              value={formData.pickupTime}
              onChange={(e) => setFormData({ ...formData, pickupTime: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>送り時刻</label>
            <input
              type="time"
              value={formData.dropoffTime}
              onChange={(e) => setFormData({ ...formData, dropoffTime: e.target.value })}
            />
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>サービス曜日</label>
            <div className="checkbox-group">
              {['月', '火', '水', '木', '金', '土', '日'].map((day) => (
                <label key={day}>
                  <input
                    type="checkbox"
                    checked={(formData.serviceDay || []).includes(day)}
                    onChange={() => handleServiceDayChange(day)}
                  />
                  {day}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={formData.wheelchairUser || false}
                onChange={(e) => setFormData({ ...formData, wheelchairUser: e.target.checked })}
              />
              車いす利用者
            </label>
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>備考</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
          <button type="submit" className="btn btn-primary">
            {editing ? '更新' : '追加'}
          </button>
          {editing && (
            <button type="button" className="btn btn-secondary" onClick={handleCancel}>
              キャンセル
            </button>
          )}
        </div>
      </form>

      <table>
        <thead>
          <tr>
            <th>名前</th>
            <th>住所</th>
            <th>電話番号</th>
            <th>迎え</th>
            <th>送り</th>
            <th>車いす</th>
            <th>サービス曜日</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}</td>
              <td>{user.address}</td>
              <td>{user.phoneNumber}</td>
              <td>{user.pickupTime}</td>
              <td>{user.dropoffTime}</td>
              <td>{user.wheelchairUser ? '○' : '-'}</td>
              <td>{user.serviceDay.join(', ')}</td>
              <td>
                <div className="action-buttons">
                  <button className="btn btn-primary" onClick={() => handleEdit(user)}>
                    編集
                  </button>
                  <button className="btn btn-danger" onClick={() => handleDelete(user.id)}>
                    削除
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
