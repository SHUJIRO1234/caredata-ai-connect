import { User, Vehicle, Route } from '../types';

interface Props {
  users: User[];
  vehicles: Vehicle[];
  routes: Route[];
}

export default function ScheduleView({ users, vehicles, routes }: Props) {
  const getUserName = (userId: string): string => {
    const user = users.find((u) => u.id === userId);
    return user ? user.name : '不明';
  };

  const getUser = (userId: string): User | undefined => {
    return users.find((u) => u.id === userId);
  };

  const getVehicle = (vehicleId: string): Vehicle | undefined => {
    return vehicles.find((v) => v.id === vehicleId);
  };

  const handlePrint = () => {
    window.print();
  };

  // 日付でグループ化
  const routesByDate = routes.reduce((acc, route) => {
    if (!acc[route.date]) {
      acc[route.date] = [];
    }
    acc[route.date].push(route);
    return acc;
  }, {} as Record<string, Route[]>);

  const sortedDates = Object.keys(routesByDate).sort();

  return (
    <div className="section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2>送迎スケジュール</h2>
        <button className="btn btn-primary" onClick={handlePrint}>
          印刷
        </button>
      </div>

      {sortedDates.length === 0 && (
        <p style={{ color: '#666', textAlign: 'center', padding: '2rem' }}>
          スケジュールがありません。「ルート作成」タブからルートを作成してください。
        </p>
      )}

      {sortedDates.map((date) => {
        const dayRoutes = routesByDate[date];
        const pickupRoutes = dayRoutes.filter((r) => r.type === 'pickup');
        const dropoffRoutes = dayRoutes.filter((r) => r.type === 'dropoff');

        return (
          <div key={date} style={{ marginBottom: '2rem', pageBreakAfter: 'always' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', color: '#2c3e50' }}>
              {date} ({new Date(date + 'T00:00:00').toLocaleDateString('ja-JP', { weekday: 'long' })})
            </h3>

            {pickupRoutes.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#27ae60' }}>迎え</h4>
                {pickupRoutes.map((route) => {
                  const vehicle = getVehicle(route.vehicleId);
                  return (
                    <div key={route.id} style={{ marginBottom: '1rem', border: '1px solid #ddd', borderRadius: '4px', padding: '1rem' }}>
                      <div style={{ marginBottom: '0.5rem', fontWeight: 'bold' }}>
                        {vehicle?.name} - {vehicle?.driverName}
                      </div>
                      <table style={{ fontSize: '0.9rem' }}>
                        <thead>
                          <tr>
                            <th>順序</th>
                            <th>利用者名</th>
                            <th>住所</th>
                            <th>電話番号</th>
                            <th>到着時刻</th>
                            <th>出発時刻</th>
                            <th>備考</th>
                          </tr>
                        </thead>
                        <tbody>
                          {route.stops.map((stop) => {
                            const user = getUser(stop.userId);
                            return (
                              <tr key={stop.userId}>
                                <td>{stop.order}</td>
                                <td>{getUserName(stop.userId)}</td>
                                <td>{user?.address || '-'}</td>
                                <td>{user?.phoneNumber || '-'}</td>
                                <td>{stop.arrivalTime}</td>
                                <td>{stop.departureTime}</td>
                                <td style={{ fontSize: '0.85rem' }}>{user?.notes || '-'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: '#666' }}>
                        総距離: {route.totalDistance} km / 所要時間: 約{route.estimatedDuration}分
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {dropoffRoutes.length > 0 && (
              <div>
                <h4 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#e74c3c' }}>送り</h4>
                {dropoffRoutes.map((route) => {
                  const vehicle = getVehicle(route.vehicleId);
                  return (
                    <div key={route.id} style={{ marginBottom: '1rem', border: '1px solid #ddd', borderRadius: '4px', padding: '1rem' }}>
                      <div style={{ marginBottom: '0.5rem', fontWeight: 'bold' }}>
                        {vehicle?.name} - {vehicle?.driverName}
                      </div>
                      <table style={{ fontSize: '0.9rem' }}>
                        <thead>
                          <tr>
                            <th>順序</th>
                            <th>利用者名</th>
                            <th>住所</th>
                            <th>電話番号</th>
                            <th>到着時刻</th>
                            <th>出発時刻</th>
                            <th>備考</th>
                          </tr>
                        </thead>
                        <tbody>
                          {route.stops.map((stop) => {
                            const user = getUser(stop.userId);
                            return (
                              <tr key={stop.userId}>
                                <td>{stop.order}</td>
                                <td>{getUserName(stop.userId)}</td>
                                <td>{user?.address || '-'}</td>
                                <td>{user?.phoneNumber || '-'}</td>
                                <td>{stop.arrivalTime}</td>
                                <td>{stop.departureTime}</td>
                                <td style={{ fontSize: '0.85rem' }}>{user?.notes || '-'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: '#666' }}>
                        総距離: {route.totalDistance} km / 所要時間: 約{route.estimatedDuration}分
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
