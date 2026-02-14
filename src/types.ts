// ===================================
// CareData-AI Connect 型定義
// ===================================

// --- 既存: 送迎計画関連 ---

export interface User {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  pickupTime: string;
  dropoffTime: string;
  phoneNumber: string;
  notes: string;
  serviceDay: string[];
  wheelchairUser: boolean;
}

export interface Vehicle {
  id: string;
  name: string;
  capacity: number;
  driverName: string;
  licensePlate: string;
  wheelchairCapacity: number;
}

export interface Route {
  id: string;
  vehicleId: string;
  date: string;
  type: 'pickup' | 'dropoff';
  stops: RouteStop[];
  totalDistance: number;
  estimatedDuration: number;
}

export interface RouteStop {
  userId: string;
  order: number;
  arrivalTime: string;
  departureTime: string;
  distance: number;
  pinned?: boolean;
}

export interface Facility {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  type: 'dayservice' | 'parking';
  isDefault: boolean;
}

// --- 新規: 利用者（介護）情報 ---

export interface Resident {
  id: string;
  name: string;
  furigana: string;
  gender: 1 | 2; // 1:男 2:女
  birthDate: string; // YYYY-MM-DD
  address: string;
  phoneNumber: string;
  emergencyContact: {
    name: string;
    relationship: string;
    phoneNumber: string;
  };
  insuredNumber: string; // 被保険者番号(10桁)
  careLevel: CareLevel;
  certStartDate: string; // YYYY-MM-DD
  certEndDate: string; // YYYY-MM-DD
  primaryDoctor: {
    name: string;
    institution: string;
    phoneNumber: string;
  };
  adlIndependenceLevel: string; // 障害高齢者の日常生活自立度
  dementiaIndependenceLevel: string; // 認知症高齢者の日常生活自立度
  notes: string;
  // 送迎計画との紐付け
  linkedUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export type CareLevel =
  | '要支援1' | '要支援2'
  | '要介護1' | '要介護2' | '要介護3' | '要介護4' | '要介護5'
  | '非該当' | '申請中';

// --- 新規: 介護記録 ---

export interface CareRecord {
  id: string;
  residentId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: 'soap' | 'fsoaip' | 'narrative';
  content: SoapRecord | FsoaipRecord | NarrativeRecord;
  staffName: string;
  aiGenerated: boolean;
  confirmedBy: string;
  confirmedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SoapRecord {
  subjective: string; // S: 主観的情報
  objective: string;  // O: 客観的情報
  assessment: string; // A: アセスメント
  plan: string;       // P: 計画
}

export interface FsoaipRecord {
  focus: string;      // F: 焦点
  subjective: string; // S: 主観的情報
  objective: string;  // O: 客観的情報
  assessment: string; // A: アセスメント
  intervention: string; // I: 介入
  plan: string;       // P: 計画
}

export interface NarrativeRecord {
  content: string;
}

// --- 新規: ケアプラン ---

export interface CarePlan {
  id: string;
  residentId: string;
  version: 'v3' | 'v4';
  status: 'draft' | 'active' | 'expired';
  createdDate: string; // YYYY-MM-DD

  // 第1表: 居宅サービス計画書
  table1: CarePlanTable1;
  // 第2表: 生活全般の解決すべき課題
  table2: CarePlanTable2Item[];
  // 第3表: 週間サービス計画表 (V4新規)
  table3: CarePlanTable3Item[];

  createdAt: string;
  updatedAt: string;
}

export interface CarePlanTable1 {
  userAndFamilyWishes: string;    // 利用者及び家族の生活に対する意向
  reviewOpinion: string;          // 介護認定審査会の意見
  overallPolicy: string;          // 総合的な援助の方針
  dailyLifeAssistReason: string;  // 生活援助中心型の算定理由
}

export interface CarePlanTable2Item {
  id: string;
  needs: string;                  // 生活全般の解決すべき課題（ニーズ）
  longTermGoal: string;           // 長期目標
  longTermGoalStart: string;      // 長期目標期間開始
  longTermGoalEnd: string;        // 長期目標期間終了
  shortTermGoal: string;          // 短期目標
  shortTermGoalStart: string;     // 短期目標期間開始
  shortTermGoalEnd: string;       // 短期目標期間終了
  serviceContent: string;         // サービス内容
  serviceType: string;            // サービス種別
  frequency: string;              // 頻度
  periodStart: string;            // 期間開始
  periodEnd: string;              // 期間終了
}

export interface CarePlanTable3Item {
  id: string;
  dayOfWeek: number;              // 1=月〜7=日
  startTime: string;              // HH:MM
  endTime: string;                // HH:MM
  serviceContent: string;         // サービス内容
  dailyActivity: string;          // 主な日常生活上の活動
}

// --- 新規: LIFE評価 ---

export interface LifeAssessment {
  id: string;
  residentId: string;
  assessmentDate: string; // YYYY-MM-DD
  additionType: LifeAdditionType;
  evaluator: string;
  data: BarthelIndex | ScientificCareData;
  submissionStatus: 'draft' | 'ready' | 'submitted';
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LifeAdditionType =
  | 'scientific_care'      // 科学的介護推進体制加算
  | 'adl_maintenance'      // ADL維持等加算
  | 'individual_training'  // 個別機能訓練加算
  | 'pressure_ulcer'       // 褥瘡マネジメント加算
  | 'excretion_support'    // 排せつ支援加算
  | 'nutrition_management' // 栄養マネジメント強化加算
  | 'oral_hygiene';        // 口腔衛生管理加算

export interface BarthelIndex {
  feeding: number;          // 食事 (0/5/10)
  transfer: number;         // 車椅子→ベッド移乗 (0/5/10/15)
  grooming: number;         // 整容 (0/5)
  toilet: number;           // トイレ動作 (0/5/10)
  bathing: number;          // 入浴 (0/5)
  walking: number;          // 歩行 (0/5/10/15)
  stairs: number;           // 階段昇降 (0/5/10)
  dressing: number;         // 着替え (0/5/10)
  bowelControl: number;     // 排便コントロール (0/5/10)
  bladderControl: number;   // 排尿コントロール (0/5/10)
  total: number;            // 合計
}

export interface ScientificCareData {
  adlIndependenceLevel: string;
  dementiaIndependenceLevel: string;
  height: number;
  weight: number;
  nutritionMethod: string;
  swallowingDietNeeded: boolean;
  aspirationPneumoniaHistory: boolean;
  medications: string;
}

// --- 新規: AI関連 ---

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

export interface AiSettings {
  apiKey: string;
  model: 'gemini-2.5-flash' | 'gemini-2.5-pro' | 'gemini-2.5-flash-lite';
  useVertexAi: boolean;
  region: string;
}

// --- 新規: システム設定 ---

export interface SystemSettings {
  facilityNumber: string;       // 事業所番号(10桁)
  serviceTypeCode: string;      // サービス種類コード(2桁)
  facilityName: string;         // 事業所名
  csvVersion: 'v3' | 'v4';     // ケアプランデータ連携バージョン
  aiSettings: AiSettings;
}

// --- 新規: サービス提供事業所 ---

export interface ServiceProvider {
  id: string;
  name: string;
  serviceType: ServiceProviderType;
  facilityNumber: string;
  address: string;
  phoneNumber: string;
  faxNumber: string;
  managerName: string;
  responsiblePerson: string; // サービス提供責任者/担当者
}

export type ServiceProviderType =
  | 'home_care'         // 訪問介護
  | 'home_nursing'      // 訪問看護
  | 'day_service'       // 通所介護
  | 'welfare_equipment'  // 福祉用具貸与
  | 'other';

export const SERVICE_PROVIDER_TYPE_LABELS: Record<ServiceProviderType, string> = {
  home_care: '訪問介護',
  home_nursing: '訪問看護',
  day_service: '通所介護',
  welfare_equipment: '福祉用具貸与',
  other: 'その他',
};

// --- 新規: 訪問介護計画書 ---

export interface HomeCareServicePlan {
  id: string;
  residentId: string;
  carePlanId: string;
  providerId: string;
  createdDate: string;
  author: string; // サービス提供責任者
  dailyLifeSituation: string;
  userWishes: string;
  familyWishes: string;
  goals: { id: string; longTermGoal: string; shortTermGoal: string }[];
  services: {
    id: string;
    category: '身体介護' | '生活援助' | '通院等乗降介助';
    content: string;
    duration: string;
    dayOfWeek: string;
    timeSlot: string;
  }[];
  precautions: string;
  reviewDate: string;
  status: 'draft' | 'active' | 'expired';
  createdAt: string;
  updatedAt: string;
}

// --- 新規: 訪問看護計画書 ---

export interface HomeNursingCarePlan {
  id: string;
  residentId: string;
  carePlanId: string;
  providerId: string;
  createdDate: string;
  stationName: string;
  administrator: string;
  authors: { profession: string; name: string }[];
  nursingGoals: string;
  careIssues: string;
  supportContent: string;
  evaluation: string;
  hygieneNeeded: boolean;
  treatmentContent: string;
  hygieneMaterials: string;
  monthlyQuantity: string;
  remarks: string;
  status: 'draft' | 'active' | 'expired';
  createdAt: string;
  updatedAt: string;
}

// --- 新規: 通所介護計画書 ---

export interface DayServicePlan {
  id: string;
  residentId: string;
  carePlanId: string;
  providerId: string;
  createdDate: string;
  previousDate: string;
  author: string;
  background: string;
  healthStatus: string;
  medicalRisks: string;
  userFamilyWishes: string;
  longTermGoal: string;
  longTermGoalPeriod: string;
  shortTermGoal: string;
  shortTermGoalPeriod: string;
  serviceContent: string;
  programContent: string;
  hasTransport: boolean;
  specialNotes: string;
  goalAchievement: '達成' | '一部達成' | '未達成' | '';
  summary: string;
  status: 'draft' | 'active' | 'expired';
  createdAt: string;
  updatedAt: string;
}

// --- 新規: 福祉用具貸与計画書 ---

export interface WelfareEquipmentPlan {
  id: string;
  residentId: string;
  carePlanId: string;
  providerId: string;
  createdDate: string;
  author: string;
  physicalCondition: string;
  careEnvironment: string;
  motivation: string;
  livingEnvironment: string;
  equipmentItems: {
    id: string;
    category: string;
    productName: string;
    rentalPrice: number;
    nationalAveragePrice: number;
    reason: string;
    goal: string;
    selectionReason: string;
    safetyNotes: string;
  }[];
  status: 'draft' | 'active' | 'expired';
  createdAt: string;
  updatedAt: string;
}

// --- 新規: モニタリング記録 ---

export interface MonitoringRecord {
  id: string;
  residentId: string;
  carePlanId: string;
  date: string;
  location: string;
  interviewee: string;
  goalMonitoring: {
    id: string;
    shortTermGoal: string;
    achievement: '達成' | '一部達成' | '未達成' | '';
    serviceStatus: string;
    evaluation: string;
  }[];
  userSatisfaction: string;
  wishesChange: string;
  conditionChange: string;
  coordinationDetails: string;
  needsPlanChange: boolean;
  overallEvaluation: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

// --- 新規: 支援経過記録（第5表）---

export interface ProgressNote {
  id: string;
  residentId: string;
  date: string;
  time: string;
  category: ProgressNoteCategory;
  content: string;
  professionalJudgment: string;
  userFamilyView: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export type ProgressNoteCategory =
  | '電話' | '訪問' | '会議' | 'メール' | 'FAX' | '来所' | 'その他';

export const PROGRESS_NOTE_CATEGORIES: ProgressNoteCategory[] =
  ['電話', '訪問', '会議', 'メール', 'FAX', '来所', 'その他'];

// --- 新規: サービス担当者会議録（第4表）---

export interface ServiceProviderMeeting {
  id: string;
  residentId: string;
  carePlanId: string;
  createdDate: string;
  meetingDate: string;
  meetingTime: string;
  meetingLocation: string;
  meetingCount: number;
  carePlanAuthor: string;
  attendees: {
    id: string;
    affiliation: string;
    profession: string;
    name: string;
  }[];
  absentees: {
    id: string;
    affiliation: string;
    name: string;
    reason: string;
    inquiryDate: string;
    inquiryContent: string;
    inquiryResponse: string;
  }[];
  discussionItems: {
    id: string;
    item: string;
    content: string;
  }[];
  conclusion: string;
  remainingIssues: string;
  nextMeetingDate: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

// --- ヘルパー定数 ---

export const CARE_LEVELS: CareLevel[] = [
  '要支援1', '要支援2',
  '要介護1', '要介護2', '要介護3', '要介護4', '要介護5',
  '非該当', '申請中'
];

export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土', 7: '日'
};

export const LIFE_ADDITION_LABELS: Record<LifeAdditionType, string> = {
  scientific_care: '科学的介護推進体制加算（40単位/月）',
  adl_maintenance: 'ADL維持等加算Ⅱ（60単位/月）',
  individual_training: '個別機能訓練加算Ⅱ（20単位/月）',
  pressure_ulcer: '褥瘡マネジメント加算',
  excretion_support: '排せつ支援加算',
  nutrition_management: '栄養マネジメント強化加算',
  oral_hygiene: '口腔衛生管理加算Ⅱ',
};
