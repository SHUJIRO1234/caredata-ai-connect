import { useEffect, useRef } from 'react';
import { User, Route } from '../types';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface Props {
  users: User[];
  route: Route;
  facilityLat: number;
  facilityLon: number;
}

export default function RouteMap({ users, route, facilityLat, facilityLon }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // マップがすでに初期化されている場合は削除
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
    }

    // マップを初期化
    const map = L.map(mapRef.current).setView([facilityLat, facilityLon], 13);
    mapInstanceRef.current = map;

    // OpenStreetMapタイルを追加
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // 施設のマーカーを追加
    const facilityIcon = L.divIcon({
      html: '<div style="background-color: #e74c3c; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; border: 2px solid white;">施</div>',
      className: 'custom-div-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    L.marker([facilityLat, facilityLon], { icon: facilityIcon })
      .addTo(map)
      .bindPopup('デイサービス施設');

    // ルートの停車地点にマーカーを追加
    const orderedUsers = route.stops.map((stop) => {
      const user = users.find((u) => u.id === stop.userId);
      return user ? { ...user, order: stop.order } : null;
    }).filter((u): u is User & { order: number } => u !== null);

    orderedUsers.forEach((user) => {
      const userIcon = L.divIcon({
        html: `<div style="background-color: #3498db; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; border: 2px solid white;">${user.order}</div>`,
        className: 'custom-div-icon',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      L.marker([user.latitude, user.longitude], { icon: userIcon })
        .addTo(map)
        .bindPopup(`${user.order}. ${user.name}<br>${user.address}`);
    });

    // ルートの線を引く
    const routeCoordinates: [number, number][] = [
      [facilityLat, facilityLon],
      ...orderedUsers.map((u): [number, number] => [u.latitude, u.longitude]),
    ];

    L.polyline(routeCoordinates, {
      color: '#3498db',
      weight: 3,
      opacity: 0.7,
      dashArray: '10, 10'
    }).addTo(map);

    // すべてのマーカーが表示されるようにズーム調整
    const bounds = L.latLngBounds([
      [facilityLat, facilityLon],
      ...orderedUsers.map((u): [number, number] => [u.latitude, u.longitude]),
    ]);
    map.fitBounds(bounds, { padding: [50, 50] });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [users, route, facilityLat, facilityLon]);

  return <div ref={mapRef} className="map-container" />;
}
