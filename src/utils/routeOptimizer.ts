import { User, RouteStop } from '../types';

// 2点間の距離を計算（簡易版・ハバーサイン公式）
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // 地球の半径 (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// 最近傍法によるルート最適化（貪欲法）
export function optimizeRoute(
  users: User[],
  startLat: number,
  startLon: number,
  _type: 'pickup' | 'dropoff'
): RouteStop[] {
  if (users.length === 0) return [];

  const unvisited = [...users];
  const route: RouteStop[] = [];
  let currentLat = startLat;
  let currentLon = startLon;
  let order = 1;

  while (unvisited.length > 0) {
    // 最も近い利用者を探す
    let nearestIndex = 0;
    let minDistance = calculateDistance(
      currentLat,
      currentLon,
      unvisited[0].latitude,
      unvisited[0].longitude
    );

    for (let i = 1; i < unvisited.length; i++) {
      const distance = calculateDistance(
        currentLat,
        currentLon,
        unvisited[i].latitude,
        unvisited[i].longitude
      );
      if (distance < minDistance) {
        minDistance = distance;
        nearestIndex = i;
      }
    }

    const nearestUser = unvisited[nearestIndex];

    // ルートに追加
    route.push({
      userId: nearestUser.id,
      order,
      arrivalTime: '', // 後で計算
      departureTime: '', // 後で計算
      distance: minDistance,
    });

    // 次の出発点を更新
    currentLat = nearestUser.latitude;
    currentLon = nearestUser.longitude;
    unvisited.splice(nearestIndex, 1);
    order++;
  }

  return route;
}

// 時間を計算（移動時間を考慮）
export function calculateTimes(
  stops: RouteStop[],
  startTime: string,
  avgSpeed: number = 30 // 平均時速30km
): RouteStop[] {
  let currentTime = parseTime(startTime);
  const updatedStops = [...stops];

  for (const stop of updatedStops) {
    // 移動時間を計算（分）
    const travelTime = (stop.distance / avgSpeed) * 60;
    currentTime += travelTime;

    stop.arrivalTime = formatTime(currentTime);
    // 停車時間3分
    currentTime += 3;
    stop.departureTime = formatTime(currentTime);
  }

  return updatedStops;
}

// 時間文字列を分に変換
function parseTime(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

// 分を時間文字列に変換
function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = Math.floor(minutes % 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
