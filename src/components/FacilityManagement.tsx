import { useState, useRef } from 'react';
import { Facility } from '../types';
import { geocodeAddress } from '../utils/geocoding';
import { normalizeAddress } from '../utils/textNormalization';

interface Props {
  facilities: Facility[];
  setFacilities: (facilities: Facility[]) => void;
}

export default function FacilityManagement({ facilities, setFacilities }: Props) {
  const [editing, setEditing] = useState<Facility | null>(null);
  const [geocoding, setGeocoding] = useState<boolean>(false);
  const lastGeocodedAddress = useRef<string>('');
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [formData, setFormData] = useState<Partial<Facility>>({
    name: '',
    address: '',
    latitude: 35.6812,
    longitude: 139.7671,
    type: 'dayservice',
    isDefault: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.address) {
      alert('施設名と住所は必須です');
      return;
    }

    if (editing) {
      // 編集
      setFacilities(
        facilities.map((f) =>
          f.id === editing.id ? { ...formData, id: editing.id } as Facility : f
        )
      );
      setEditing(null);
    } else {
      // 新規追加
      const newFacility: Facility = {
        ...formData,
        id: Date.now().toString(),
      } as Facility;

      // デフォルトに設定する場合、他のデフォルトを解除
      if (newFacility.isDefault) {
        setFacilities([
          ...facilities.map(f => ({ ...f, isDefault: false })),
          newFacility
        ]);
      } else {
        setFacilities([...facilities, newFacility]);
      }
    }

    // フォームリセット
    setFormData({
      name: '',
      address: '',
      latitude: 35.6812,
      longitude: 139.7671,
      type: 'dayservice',
      isDefault: false,
    });
  };

  const handleEdit = (facility: Facility) => {
    setEditing(facility);
    setFormData(facility);
  };

  const handleDelete = (id: string) => {
    if (confirm('この施設を削除してもよろしいですか?')) {
      setFacilities(facilities.filter((f) => f.id !== id));
    }
  };

  const handleCancel = () => {
    setEditing(null);
    setFormData({
      name: '',
      address: '',
      latitude: 35.6812,
      longitude: 139.7671,
      type: 'dayservice',
      isDefault: false,
    });
  };

  const handleSetDefault = (id: string) => {
    setFacilities(
      facilities.map(f => ({
        ...f,
        isDefault: f.id === id
      }))
    );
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
      <h2>施設管理</h2>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label>施設名 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="例: ○○デイサービスセンター"
              required
            />
          </div>

          <div className="form-group">
            <label>種別</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as 'dayservice' | 'parking' })}
            >
              <option value="dayservice">デイサービス施設</option>
              <option value="parking">駐車場</option>
            </select>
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
                  placeholder="例: 東京都新宿区西新宿1-1-1"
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

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={formData.isDefault || false}
                onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
              />
              デフォルトの起点として設定
            </label>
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
            <th>施設名</th>
            <th>種別</th>
            <th>住所</th>
            <th>位置</th>
            <th>デフォルト</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {facilities.map((facility) => (
            <tr key={facility.id}>
              <td>{facility.name}</td>
              <td>{facility.type === 'dayservice' ? 'デイサービス' : '駐車場'}</td>
              <td>{facility.address}</td>
              <td>({facility.latitude.toFixed(4)}, {facility.longitude.toFixed(4)})</td>
              <td>
                {facility.isDefault ? (
                  <span style={{ color: '#27ae60', fontWeight: 'bold' }}>●</span>
                ) : (
                  <button
                    className="btn btn-secondary"
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                    onClick={() => handleSetDefault(facility.id)}
                  >
                    設定
                  </button>
                )}
              </td>
              <td>
                <div className="action-buttons">
                  <button className="btn btn-primary" onClick={() => handleEdit(facility)}>
                    編集
                  </button>
                  <button className="btn btn-danger" onClick={() => handleDelete(facility.id)}>
                    削除
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {facilities.length === 0 && (
        <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
          施設が登録されていません。上のフォームから施設を追加してください。
        </p>
      )}
    </div>
  );
}
