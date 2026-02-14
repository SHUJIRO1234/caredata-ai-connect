import { useState } from 'react';
import { User, Vehicle, Facility, Route } from '../../types';
import UserManagement from '../UserManagement';
import VehicleManagement from '../VehicleManagement';
import FacilityManagement from '../FacilityManagement';
import RouteManagement from '../RouteManagement';
import ScheduleView from '../ScheduleView';

interface Props {
  users: User[];
  setUsers: (users: User[]) => void;
  vehicles: Vehicle[];
  setVehicles: (vehicles: Vehicle[]) => void;
  facilities: Facility[];
  setFacilities: (facilities: Facility[]) => void;
  routes: Route[];
  setRoutes: (routes: Route[]) => void;
}

export default function TransportPage({ users, setUsers, vehicles, setVehicles, facilities, setFacilities, routes, setRoutes }: Props) {
  const [activeTab, setActiveTab] = useState<'users' | 'vehicles' | 'facilities' | 'routes' | 'schedule'>('routes');

  return (
    <div>
      <div className="page-header">
        <h2>送迎計画</h2>
      </div>

      <div className="tab-bar">
        <button className={activeTab === 'routes' ? 'active' : ''} onClick={() => setActiveTab('routes')}>ルート作成</button>
        <button className={activeTab === 'schedule' ? 'active' : ''} onClick={() => setActiveTab('schedule')}>スケジュール</button>
        <button className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>送迎利用者</button>
        <button className={activeTab === 'vehicles' ? 'active' : ''} onClick={() => setActiveTab('vehicles')}>車両管理</button>
        <button className={activeTab === 'facilities' ? 'active' : ''} onClick={() => setActiveTab('facilities')}>施設管理</button>
      </div>

      {activeTab === 'users' && <UserManagement users={users} setUsers={setUsers} />}
      {activeTab === 'vehicles' && <VehicleManagement vehicles={vehicles} setVehicles={setVehicles} />}
      {activeTab === 'facilities' && <FacilityManagement facilities={facilities} setFacilities={setFacilities} />}
      {activeTab === 'routes' && (
        <RouteManagement users={users} vehicles={vehicles} facilities={facilities} routes={routes} setRoutes={setRoutes} />
      )}
      {activeTab === 'schedule' && <ScheduleView users={users} vehicles={vehicles} routes={routes} />}
    </div>
  );
}
