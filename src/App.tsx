import { HashRouter, Routes, Route } from 'react-router-dom';
import {
  User, Vehicle, Facility, Route as RouteType,
  Resident, CareRecord, CarePlan, LifeAssessment, SystemSettings,
  ServiceProvider, HomeCareServicePlan, HomeNursingCarePlan,
  DayServicePlan, WelfareEquipmentPlan,
  MonitoringRecord, ProgressNote, ServiceProviderMeeting,
} from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import Layout from './components/layout/Layout';
import Dashboard from './components/Dashboard';
import ResidentManagement from './components/care/ResidentManagement';
import CareRecordManagement from './components/care/CareRecordManagement';
import CarePlanManagement from './components/care/CarePlanManagement';
import ServicePlanManagement from './components/care/ServicePlanManagement';
import MonitoringManagement from './components/care/MonitoringManagement';
import ProgressNotes from './components/care/ProgressNotes';
import MeetingMinutes from './components/care/MeetingMinutes';
import LifeIntegration from './components/care/LifeIntegration';
import CsvExport from './components/care/CsvExport';
import AIAssistant from './components/care/AIAssistant';
import Settings from './components/care/Settings';
import TransportPage from './components/transport/TransportPage';
import './App.css';

const defaultSettings: SystemSettings = {
  facilityNumber: '',
  serviceTypeCode: '43',
  facilityName: '',
  csvVersion: 'v4',
  aiSettings: {
    apiKey: '',
    model: 'gemini-2.5-flash',
    useVertexAi: false,
    region: 'us',
  },
};

function App() {
  // 既存データ（送迎計画）
  const [users, setUsers] = useLocalStorage<User[]>('day-service-users', []);
  const [vehicles, setVehicles] = useLocalStorage<Vehicle[]>('day-service-vehicles', []);
  const [facilities, setFacilities] = useLocalStorage<Facility[]>('day-service-facilities', []);
  const [routes, setRoutes] = useLocalStorage<RouteType[]>('day-service-routes', []);

  // 介護管理データ
  const [residents, setResidents] = useLocalStorage<Resident[]>('caredata-residents', []);
  const [careRecords, setCareRecords] = useLocalStorage<CareRecord[]>('caredata-care-records', []);
  const [carePlans, setCarePlans] = useLocalStorage<CarePlan[]>('caredata-care-plans', []);
  const [lifeAssessments, setLifeAssessments] = useLocalStorage<LifeAssessment[]>('caredata-life-assessments', []);
  const [settings, setSettings] = useLocalStorage<SystemSettings>('caredata-settings', defaultSettings);

  // サービス提供事業所
  const [serviceProviders, setServiceProviders] = useLocalStorage<ServiceProvider[]>('caredata-service-providers', []);

  // 個別サービス計画書
  const [homeCarePlans, setHomeCarePlans] = useLocalStorage<HomeCareServicePlan[]>('caredata-home-care-plans', []);
  const [nursingPlans, setNursingPlans] = useLocalStorage<HomeNursingCarePlan[]>('caredata-nursing-plans', []);
  const [dayServicePlans, setDayServicePlans] = useLocalStorage<DayServicePlan[]>('caredata-day-service-plans', []);
  const [equipmentPlans, setEquipmentPlans] = useLocalStorage<WelfareEquipmentPlan[]>('caredata-equipment-plans', []);

  // 居宅介護支援帳票
  const [monitoringRecords, setMonitoringRecords] = useLocalStorage<MonitoringRecord[]>('caredata-monitoring', []);
  const [progressNotes, setProgressNotes] = useLocalStorage<ProgressNote[]>('caredata-progress-notes', []);
  const [meetings, setMeetings] = useLocalStorage<ServiceProviderMeeting[]>('caredata-meetings', []);

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={
            <Dashboard
              residents={residents}
              careRecords={careRecords}
              carePlans={carePlans}
              lifeAssessments={lifeAssessments}
              routes={routes}
            />
          } />
          <Route path="/residents" element={
            <ResidentManagement residents={residents} setResidents={setResidents} />
          } />
          <Route path="/care-records" element={
            <CareRecordManagement
              residents={residents}
              careRecords={careRecords}
              setCareRecords={setCareRecords}
              aiSettings={settings.aiSettings}
            />
          } />
          <Route path="/care-plans" element={
            <CarePlanManagement
              residents={residents}
              carePlans={carePlans}
              setCarePlans={setCarePlans}
              aiSettings={settings.aiSettings}
            />
          } />
          <Route path="/service-plans" element={
            <ServicePlanManagement
              residents={residents}
              carePlans={carePlans}
              careRecords={careRecords}
              serviceProviders={serviceProviders}
              setServiceProviders={setServiceProviders}
              homeCarePlans={homeCarePlans}
              setHomeCarePlans={setHomeCarePlans}
              nursingPlans={nursingPlans}
              setNursingPlans={setNursingPlans}
              dayServicePlans={dayServicePlans}
              setDayServicePlans={setDayServicePlans}
              equipmentPlans={equipmentPlans}
              setEquipmentPlans={setEquipmentPlans}
              aiSettings={settings.aiSettings}
            />
          } />
          <Route path="/monitoring" element={
            <MonitoringManagement
              residents={residents}
              carePlans={carePlans}
              careRecords={careRecords}
              monitoringRecords={monitoringRecords}
              setMonitoringRecords={setMonitoringRecords}
              aiSettings={settings.aiSettings}
            />
          } />
          <Route path="/progress-notes" element={
            <ProgressNotes
              residents={residents}
              careRecords={careRecords}
              progressNotes={progressNotes}
              setProgressNotes={setProgressNotes}
            />
          } />
          <Route path="/meetings" element={
            <MeetingMinutes
              residents={residents}
              carePlans={carePlans}
              careRecords={careRecords}
              serviceProviders={serviceProviders}
              meetings={meetings}
              setMeetings={setMeetings}
              aiSettings={settings.aiSettings}
            />
          } />
          <Route path="/life" element={
            <LifeIntegration
              residents={residents}
              lifeAssessments={lifeAssessments}
              setLifeAssessments={setLifeAssessments}
              facilityNumber={settings.facilityNumber}
              serviceTypeCode={settings.serviceTypeCode}
            />
          } />
          <Route path="/csv-export" element={
            <CsvExport
              residents={residents}
              carePlans={carePlans}
              settings={settings}
            />
          } />
          <Route path="/ai-assistant" element={
            <AIAssistant aiSettings={settings.aiSettings} residents={residents} />
          } />
          <Route path="/transport" element={
            <TransportPage
              users={users} setUsers={setUsers}
              vehicles={vehicles} setVehicles={setVehicles}
              facilities={facilities} setFacilities={setFacilities}
              routes={routes} setRoutes={setRoutes}
            />
          } />
          <Route path="/settings" element={
            <Settings settings={settings} setSettings={setSettings} />
          } />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
