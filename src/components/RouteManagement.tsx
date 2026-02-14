import { useState, useEffect } from 'react';
import { User, Vehicle, Route, Facility } from '../types';
import { optimizeRoute, calculateTimes } from '../utils/routeOptimizer';
import RouteMap from './RouteMap';

interface Props {
  users: User[];
  vehicles: Vehicle[];
  facilities: Facility[];
  routes: Route[];
  setRoutes: (routes: Route[]) => void;
}

export default function RouteManagement({ users, vehicles, facilities, routes, setRoutes }: Props) {
  const [selectedVehicle, setSelectedVehicle] = useState<string>('');
  const [selectedFacility, setSelectedFacility] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [routeType, setRouteType] = useState<'pickup' | 'dropoff'>('pickup');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [startTime, setStartTime] = useState<string>('08:00');
  const [facilityLat, setFacilityLat] = useState<number>(35.6812);
  const [facilityLon, setFacilityLon] = useState<number>(139.7671);
  const [previewRoute, setPreviewRoute] = useState<Route | null>(null);
  const [numberOfTrips, setNumberOfTrips] = useState<number>(1);
  const [previewRoutes, setPreviewRoutes] = useState<Route[]>([]);

  // デフォルトの施設を自動選択
  useEffect(() => {
    const defaultFacility = facilities.find(f => f.isDefault);
    if (defaultFacility && !selectedFacility) {
      setSelectedFacility(defaultFacility.id);
      setFacilityLat(defaultFacility.latitude);
      setFacilityLon(defaultFacility.longitude);
    }
  }, [facilities]);

  // 施設が選択されたら位置情報を更新
  useEffect(() => {
    if (selectedFacility) {
      const facility = facilities.find(f => f.id === selectedFacility);
      if (facility) {
        setFacilityLat(facility.latitude);
        setFacilityLon(facility.longitude);
      }
    }
  }, [selectedFacility, facilities]);

  const handleUserSelection = (userId: string) => {
    if (selectedUsers.includes(userId)) {
      setSelectedUsers(selectedUsers.filter((id) => id !== userId));
    } else {
      setSelectedUsers([...selectedUsers, userId]);
    }
  };

  const handleCreateRoute = () => {
    if (!selectedVehicle) {
      alert('車両を選択してください');
      return;
    }

    if (selectedUsers.length === 0) {
      alert('利用者を選択してください');
      return;
    }

    const vehicle = vehicles.find((v) => v.id === selectedVehicle);
    if (!vehicle) return;

    const selectedUserObjects = users.filter((u) => selectedUsers.includes(u.id));

    // ピストン輸送の場合、利用者をグループ分け
    if (numberOfTrips > 1) {
      const usersPerTrip = Math.ceil(selectedUserObjects.length / numberOfTrips);
      const tripRoutes: Route[] = [];
      let currentTripStartTime = startTime;

      for (let i = 0; i < numberOfTrips; i++) {
        const tripUsers = selectedUserObjects.slice(i * usersPerTrip, (i + 1) * usersPerTrip);
        if (tripUsers.length === 0) break;

        // 定員チェック
        if (tripUsers.length > vehicle.capacity) {
          alert(`${i + 1}便目の利用者数(${tripUsers.length}人)が車両定員(${vehicle.capacity}人)を超えています`);
          return;
        }

        // ルートを最適化
        const optimizedStops = optimizeRoute(
          tripUsers,
          facilityLat,
          facilityLon,
          routeType
        );

        // 時間を計算
        const stopsWithTime = calculateTimes(optimizedStops, currentTripStartTime);

        // 総距離を計算
        const totalDistance = stopsWithTime.reduce((sum, stop) => sum + stop.distance, 0);

        // 総所要時間を計算
        const firstStop = stopsWithTime[0];
        const lastStop = stopsWithTime[stopsWithTime.length - 1];
        const estimatedDuration = firstStop && lastStop
          ? calculateMinuteDiff(firstStop.arrivalTime, lastStop.departureTime)
          : 0;

        const newRoute: Route = {
          id: `${Date.now()}-${i}`,
          vehicleId: selectedVehicle,
          date: selectedDate,
          type: routeType,
          stops: stopsWithTime,
          totalDistance: Math.round(totalDistance * 10) / 10,
          estimatedDuration,
        };

        tripRoutes.push(newRoute);

        // 次の便の開始時刻を計算（現在の便の終了時刻 + 往復時間の半分 + 5分の余裕）
        if (lastStop) {
          const returnMinutes = estimatedDuration / 2 + 5;
          currentTripStartTime = addMinutes(lastStop.departureTime, returnMinutes);
        }
      }

      setPreviewRoutes(tripRoutes);
      setPreviewRoute(null);
    } else {
      // 通常の1便のみの場合
      if (selectedUsers.length > vehicle.capacity) {
        alert(`選択した利用者数(${selectedUsers.length}人)が車両定員(${vehicle.capacity}人)を超えています`);
        return;
      }

      // ルートを最適化
      const optimizedStops = optimizeRoute(
        selectedUserObjects,
        facilityLat,
        facilityLon,
        routeType
      );

      // 時間を計算
      const stopsWithTime = calculateTimes(optimizedStops, startTime);

      // 総距離を計算
      const totalDistance = stopsWithTime.reduce((sum, stop) => sum + stop.distance, 0);

      // 総所要時間を計算
      const firstStop = stopsWithTime[0];
      const lastStop = stopsWithTime[stopsWithTime.length - 1];
      const estimatedDuration = firstStop && lastStop
        ? calculateMinuteDiff(firstStop.arrivalTime, lastStop.departureTime)
        : 0;

      const newRoute: Route = {
        id: Date.now().toString(),
        vehicleId: selectedVehicle,
        date: selectedDate,
        type: routeType,
        stops: stopsWithTime,
        totalDistance: Math.round(totalDistance * 10) / 10,
        estimatedDuration,
      };

      setPreviewRoute(newRoute);
      setPreviewRoutes([]);
    }
  };

  const addMinutes = (time: string, minutes: number): string => {
    const [h, m] = time.split(':').map(Number);
    const totalMinutes = h * 60 + m + minutes;
    const newHours = Math.floor(totalMinutes / 60) % 24;
    const newMinutes = totalMinutes % 60;
    return `${String(newHours).padStart(2, '0')}:${String(newMinutes).padStart(2, '0')}`;
  };

  const handleSaveRoute = () => {
    if (previewRoutes.length > 0) {
      // 複数便の場合
      setRoutes([...routes, ...previewRoutes]);
      setPreviewRoutes([]);
      setSelectedUsers([]);
      alert(`${previewRoutes.length}便のルートを保存しました`);
    } else if (previewRoute) {
      // 1便のみの場合
      setRoutes([...routes, previewRoute]);
      setPreviewRoute(null);
      setSelectedUsers([]);
      alert('ルートを保存しました');
    }
  };

  const handleDeleteRoute = (id: string) => {
    if (confirm('このルートを削除してもよろしいですか?')) {
      setRoutes(routes.filter((r) => r.id !== id));
    }
  };

  const handleReoptimize = () => {
    if (!previewRoute) return;

    // 固定された停車地点と固定されていない利用者を分離
    const pinnedStops = previewRoute.stops.filter((s) => s.pinned);
    const unpinnedUserIds = previewRoute.stops
      .filter((s) => !s.pinned)
      .map((s) => s.userId);
    const unpinnedUsers = users.filter((u) => unpinnedUserIds.includes(u.id));

    // 固定されていない利用者のみを最適化
    let optimizedStops = optimizeRoute(
      unpinnedUsers,
      facilityLat,
      facilityLon,
      routeType
    );

    // 固定された停車地点を元の位置に挿入
    pinnedStops.forEach((pinnedStop) => {
      optimizedStops.splice(pinnedStop.order - 1, 0, pinnedStop);
    });

    // 順序を再調整
    optimizedStops = optimizedStops.map((stop, index) => ({
      ...stop,
      order: index + 1,
    }));

    // 時間を再計算
    const stopsWithTime = calculateTimes(optimizedStops, startTime);

    // 総距離を再計算
    const totalDistance = stopsWithTime.reduce((sum, stop) => sum + stop.distance, 0);

    // 総所要時間を再計算
    const firstStop = stopsWithTime[0];
    const lastStop = stopsWithTime[stopsWithTime.length - 1];
    const estimatedDuration = firstStop && lastStop
      ? calculateMinuteDiff(firstStop.arrivalTime, lastStop.departureTime)
      : 0;

    // プレビュールートを更新
    setPreviewRoute({
      ...previewRoute,
      stops: stopsWithTime,
      totalDistance: Math.round(totalDistance * 10) / 10,
      estimatedDuration,
    });

    alert('ルートを再最適化しました');
  };

  const handleTogglePin = (userId: string) => {
    if (!previewRoute) return;

    setPreviewRoute({
      ...previewRoute,
      stops: previewRoute.stops.map((stop) =>
        stop.userId === userId
          ? { ...stop, pinned: !stop.pinned }
          : stop
      ),
    });
  };

  const calculateMinuteDiff = (time1: string, time2: string): number => {
    const [h1, m1] = time1.split(':').map(Number);
    const [h2, m2] = time2.split(':').map(Number);
    return (h2 * 60 + m2) - (h1 * 60 + m1);
  };

  const getVehicleName = (vehicleId: string): string => {
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    return vehicle ? vehicle.name : '不明';
  };

  const getUserName = (userId: string): string => {
    const user = users.find((u) => u.id === userId);
    return user ? user.name : '不明';
  };

  return (
    <div className="section">
      <h2>送迎ルート作成</h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        <div>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>ルート設定</h3>

          <div className="form-group">
            <label>日付</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>種別</label>
            <select value={routeType} onChange={(e) => setRouteType(e.target.value as 'pickup' | 'dropoff')}>
              <option value="pickup">迎え</option>
              <option value="dropoff">送り</option>
            </select>
          </div>

          <div className="form-group">
            <label>車両</label>
            <select value={selectedVehicle} onChange={(e) => setSelectedVehicle(e.target.value)}>
              <option value="">選択してください</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name} ({vehicle.driverName}) - 定員{vehicle.capacity}名
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>起点施設</label>
            <select value={selectedFacility} onChange={(e) => setSelectedFacility(e.target.value)}>
              <option value="">手動入力</option>
              {facilities.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.name} {facility.isDefault && '(デフォルト)'}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>出発時刻</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>便数（ピストン輸送）</label>
            <select
              value={numberOfTrips}
              onChange={(e) => setNumberOfTrips(parseInt(e.target.value))}
            >
              <option value="1">1便（通常）</option>
              <option value="2">2便</option>
              <option value="3">3便</option>
              <option value="4">4便</option>
            </select>
            <small style={{ color: '#666', fontSize: '0.85rem', display: 'block', marginTop: '0.25rem' }}>
              ※ 同じ車両で複数回往復する場合に使用します
            </small>
          </div>

          {!selectedFacility && (
            <>
              <div className="form-group">
                <label>施設の緯度</label>
            <input
              type="number"
              step="0.000001"
              value={facilityLat}
              onChange={(e) => setFacilityLat(parseFloat(e.target.value))}
            />
          </div>

              <div className="form-group">
                <label>施設の経度</label>
                <input
                  type="number"
                  step="0.000001"
                  value={facilityLon}
                  onChange={(e) => setFacilityLon(parseFloat(e.target.value))}
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label>利用者選択 ({selectedUsers.length}人選択中)</label>
            <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #ddd', borderRadius: '4px', padding: '0.5rem' }}>
              {users.map((user) => (
                <label key={user.id} style={{ display: 'block', marginBottom: '0.3rem' }}>
                  <input
                    type="checkbox"
                    checked={selectedUsers.includes(user.id)}
                    onChange={() => handleUserSelection(user.id)}
                  />
                  {' '}{user.name} - {user.address}
                </label>
              ))}
            </div>
          </div>

          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-success" onClick={handleCreateRoute}>
              ルートを作成
            </button>
            {(previewRoute || previewRoutes.length > 0) && (
              <>
                <button className="btn btn-primary" onClick={handleSaveRoute}>
                  保存
                </button>
                {previewRoute && (
                  <button className="btn btn-secondary" onClick={handleReoptimize}>
                    再最適化
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          {previewRoute && (
            <>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>ルートプレビュー</h3>
              <div style={{ background: '#f8f9fa', padding: '1rem', borderRadius: '4px', marginBottom: '1rem' }}>
                <p><strong>車両:</strong> {getVehicleName(previewRoute.vehicleId)}</p>
                <p><strong>種別:</strong> {previewRoute.type === 'pickup' ? '迎え' : '送り'}</p>
                <p><strong>総距離:</strong> {previewRoute.totalDistance} km</p>
                <p><strong>所要時間:</strong> 約{previewRoute.estimatedDuration}分</p>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>順序</th>
                    <th>利用者</th>
                    <th>到着</th>
                    <th>出発</th>
                    <th>距離</th>
                    <th>固定</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRoute.stops.map((stop) => (
                    <tr key={stop.userId} style={{ backgroundColor: stop.pinned ? '#fff3cd' : 'transparent' }}>
                      <td>{stop.order}</td>
                      <td>{getUserName(stop.userId)}</td>
                      <td>{stop.arrivalTime}</td>
                      <td>{stop.departureTime}</td>
                      <td>{stop.distance.toFixed(1)} km</td>
                      <td>
                        <button
                          className={stop.pinned ? "btn btn-warning" : "btn btn-secondary"}
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                          onClick={() => handleTogglePin(stop.userId)}
                        >
                          {stop.pinned ? '📌 固定中' : '固定'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <RouteMap
                users={users.filter((u) => previewRoute.stops.some((s) => s.userId === u.id))}
                route={previewRoute}
                facilityLat={facilityLat}
                facilityLon={facilityLon}
              />
            </>
          )}

          {previewRoutes.length > 0 && (
            <>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>ピストン輸送プレビュー（{previewRoutes.length}便）</h3>
              {previewRoutes.map((route, index) => (
                <div key={route.id} style={{ marginBottom: '2rem' }}>
                  <h4 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#2c3e50' }}>{index + 1}便目</h4>
                  <div style={{ background: '#f8f9fa', padding: '1rem', borderRadius: '4px', marginBottom: '1rem' }}>
                    <p><strong>車両:</strong> {getVehicleName(route.vehicleId)}</p>
                    <p><strong>種別:</strong> {route.type === 'pickup' ? '迎え' : '送り'}</p>
                    <p><strong>出発時刻:</strong> {route.stops[0]?.arrivalTime || '-'}</p>
                    <p><strong>総距離:</strong> {route.totalDistance} km</p>
                    <p><strong>所要時間:</strong> 約{route.estimatedDuration}分</p>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>順序</th>
                        <th>利用者</th>
                        <th>到着</th>
                        <th>出発</th>
                        <th>距離</th>
                      </tr>
                    </thead>
                    <tbody>
                      {route.stops.map((stop) => (
                        <tr key={stop.userId}>
                          <td>{stop.order}</td>
                          <td>{getUserName(stop.userId)}</td>
                          <td>{stop.arrivalTime}</td>
                          <td>{stop.departureTime}</td>
                          <td>{stop.distance.toFixed(1)} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      <hr style={{ margin: '2rem 0', border: 'none', borderTop: '1px solid #ddd' }} />

      <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>保存済みルート</h3>
      <table>
        <thead>
          <tr>
            <th>日付</th>
            <th>種別</th>
            <th>車両</th>
            <th>利用者数</th>
            <th>総距離</th>
            <th>所要時間</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((route) => (
            <tr key={route.id}>
              <td>{route.date}</td>
              <td>{route.type === 'pickup' ? '迎え' : '送り'}</td>
              <td>{getVehicleName(route.vehicleId)}</td>
              <td>{route.stops.length}人</td>
              <td>{route.totalDistance} km</td>
              <td>{route.estimatedDuration}分</td>
              <td>
                <button className="btn btn-danger" onClick={() => handleDeleteRoute(route.id)}>
                  削除
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
