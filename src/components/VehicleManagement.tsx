import { useState } from 'react';
import { Vehicle } from '../types';

interface Props {
  vehicles: Vehicle[];
  setVehicles: (vehicles: Vehicle[]) => void;
}

export default function VehicleManagement({ vehicles, setVehicles }: Props) {
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [formData, setFormData] = useState<Partial<Vehicle>>({
    name: '',
    capacity: 8,
    driverName: '',
    licensePlate: '',
    wheelchairCapacity: 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.driverName) {
      alert('車両名と運転手名は必須です');
      return;
    }

    if (editing) {
      setVehicles(
        vehicles.map((v) =>
          v.id === editing.id ? { ...formData, id: editing.id } as Vehicle : v
        )
      );
      setEditing(null);
    } else {
      const newVehicle: Vehicle = {
        ...formData,
        id: Date.now().toString(),
      } as Vehicle;
      setVehicles([...vehicles, newVehicle]);
    }

    setFormData({
      name: '',
      capacity: 8,
      driverName: '',
      licensePlate: '',
      wheelchairCapacity: 0,
    });
  };

  const handleEdit = (vehicle: Vehicle) => {
    setEditing(vehicle);
    setFormData(vehicle);
  };

  const handleDelete = (id: string) => {
    if (confirm('この車両を削除してもよろしいですか?')) {
      setVehicles(vehicles.filter((v) => v.id !== id));
    }
  };

  const handleCancel = () => {
    setEditing(null);
    setFormData({
      name: '',
      capacity: 8,
      driverName: '',
      licensePlate: '',
      wheelchairCapacity: 0,
    });
  };

  return (
    <div className="section">
      <h2>車両管理</h2>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label>車両名 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="例: 1号車"
              required
            />
          </div>

          <div className="form-group">
            <label>定員</label>
            <input
              type="number"
              min="1"
              max="20"
              value={formData.capacity}
              onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>車いす対応定員</label>
            <input
              type="number"
              min="0"
              max="10"
              value={formData.wheelchairCapacity}
              onChange={(e) => setFormData({ ...formData, wheelchairCapacity: parseInt(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label>運転手名 *</label>
            <input
              type="text"
              value={formData.driverName}
              onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>ナンバープレート</label>
            <input
              type="text"
              value={formData.licensePlate}
              onChange={(e) => setFormData({ ...formData, licensePlate: e.target.value })}
              placeholder="例: 品川 500 あ 1234"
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
            <th>車両名</th>
            <th>定員</th>
            <th>車いす定員</th>
            <th>運転手</th>
            <th>ナンバープレート</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {vehicles.map((vehicle) => (
            <tr key={vehicle.id}>
              <td>{vehicle.name}</td>
              <td>{vehicle.capacity}名</td>
              <td>{vehicle.wheelchairCapacity}名</td>
              <td>{vehicle.driverName}</td>
              <td>{vehicle.licensePlate}</td>
              <td>
                <div className="action-buttons">
                  <button className="btn btn-primary" onClick={() => handleEdit(vehicle)}>
                    編集
                  </button>
                  <button className="btn btn-danger" onClick={() => handleDelete(vehicle.id)}>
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
