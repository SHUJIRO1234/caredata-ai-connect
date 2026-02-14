import { useState } from 'react';
import {
  Resident, CarePlan, CareRecord, ServiceProvider,
  HomeCareServicePlan, HomeNursingCarePlan, DayServicePlan, WelfareEquipmentPlan,
  SERVICE_PROVIDER_TYPE_LABELS, ServiceProviderType,
} from '../../types';

type ServicePlanType = 'home_care' | 'home_nursing' | 'day_service' | 'welfare_equipment';
type AnyServicePlan = HomeCareServicePlan | HomeNursingCarePlan | DayServicePlan | WelfareEquipmentPlan;

interface Props {
  residents: Resident[];
  carePlans: CarePlan[];
  careRecords: CareRecord[];
  serviceProviders: ServiceProvider[];
  setServiceProviders: (v: ServiceProvider[]) => void;
  homeCarePlans: HomeCareServicePlan[];
  setHomeCarePlans: (v: HomeCareServicePlan[]) => void;
  nursingPlans: HomeNursingCarePlan[];
  setNursingPlans: (v: HomeNursingCarePlan[]) => void;
  dayServicePlans: DayServicePlan[];
  setDayServicePlans: (v: DayServicePlan[]) => void;
  equipmentPlans: WelfareEquipmentPlan[];
  setEquipmentPlans: (v: WelfareEquipmentPlan[]) => void;
  aiSettings: { apiKey: string; model: string };
}

const PLAN_TABS: { key: ServicePlanType; label: string }[] = [
  { key: 'home_care', label: '訪問介護計画書' },
  { key: 'home_nursing', label: '訪問看護計画書' },
  { key: 'day_service', label: '通所介護計画書' },
  { key: 'welfare_equipment', label: '福祉用具貸与計画書' },
];

const now = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];
const uid = () => crypto.randomUUID();

export default function ServicePlanManagement(props: Props) {
  const {
    residents, carePlans, careRecords, serviceProviders, setServiceProviders,
    homeCarePlans, setHomeCarePlans, nursingPlans, setNursingPlans,
    dayServicePlans, setDayServicePlans, equipmentPlans, setEquipmentPlans,
    aiSettings,
  } = props;

  const [activeTab, setActiveTab] = useState<ServicePlanType>('home_care');
  const [mode, setMode] = useState<'list' | 'edit' | 'provider'>('list');
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [selectedCarePlanId, setSelectedCarePlanId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // --- Provider management ---
  const [providerForm, setProviderForm] = useState<Partial<ServiceProvider>>({});

  // --- Home Care Plan form ---
  const [hcForm, setHcForm] = useState<Partial<HomeCareServicePlan>>({});
  const [nForm, setNForm] = useState<Partial<HomeNursingCarePlan>>({});
  const [dsForm, setDsForm] = useState<Partial<DayServicePlan>>({});
  const [eqForm, setEqForm] = useState<Partial<WelfareEquipmentPlan>>({});

  const selectedResident = residents.find(r => r.id === selectedResidentId);
  const selectedCarePlan = carePlans.find(p => p.id === selectedCarePlanId);
  const residentCarePlans = carePlans.filter(p => p.residentId === selectedResidentId && p.status === 'active');
  const relevantProviders = serviceProviders.filter(p =>
    activeTab === 'home_care' ? p.serviceType === 'home_care' :
    activeTab === 'home_nursing' ? p.serviceType === 'home_nursing' :
    activeTab === 'day_service' ? p.serviceType === 'day_service' :
    p.serviceType === 'welfare_equipment'
  );

  // Get relevant care record summaries for this resident
  const getRecordSummary = (residentId: string): string => {
    const records = careRecords
      .filter(r => r.residentId === residentId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
    if (records.length === 0) return '';
    return records.map(r => {
      if (r.type === 'soap') {
        const c = r.content as { subjective: string; objective: string; assessment: string; plan: string };
        return `[${r.date}] S:${c.subjective} O:${c.objective} A:${c.assessment} P:${c.plan}`;
      }
      if (r.type === 'narrative') {
        return `[${r.date}] ${(r.content as { content: string }).content}`;
      }
      return `[${r.date}] 記録あり`;
    }).join('\n');
  };

  // Auto-fill from care plan
  const autoFillFromCarePlan = () => {
    if (!selectedCarePlan || !selectedResident) return;
    const cp = selectedCarePlan;
    const memos = getRecordSummary(selectedResidentId);

    if (activeTab === 'home_care') {
      setHcForm({
        residentId: selectedResidentId,
        carePlanId: cp.id,
        createdDate: today(),
        dailyLifeSituation: memos ? `【直近の記録から】\n${memos}` : '',
        userWishes: cp.table1.userAndFamilyWishes,
        familyWishes: '',
        goals: cp.table2.map(t => ({
          id: uid(), longTermGoal: t.longTermGoal, shortTermGoal: t.shortTermGoal,
        })),
        services: cp.table2.map(t => ({
          id: uid(),
          category: '身体介護' as const,
          content: t.serviceContent,
          duration: '',
          dayOfWeek: t.frequency,
          timeSlot: '',
        })),
        precautions: '',
        reviewDate: cp.table2[0]?.shortTermGoalEnd || '',
        status: 'draft' as const,
      });
    } else if (activeTab === 'home_nursing') {
      setNForm({
        residentId: selectedResidentId,
        carePlanId: cp.id,
        createdDate: today(),
        authors: [{ profession: '', name: '' }],
        nursingGoals: cp.table2.map(t => `${t.longTermGoal}（${t.shortTermGoal}）`).join('\n'),
        careIssues: cp.table2.map(t => t.needs).join('\n'),
        supportContent: cp.table2.map(t => t.serviceContent).join('\n'),
        evaluation: '',
        hygieneNeeded: false,
        treatmentContent: '',
        hygieneMaterials: '',
        monthlyQuantity: '',
        remarks: memos ? `【直近の記録】\n${memos.slice(0, 200)}` : '',
        status: 'draft' as const,
      });
    } else if (activeTab === 'day_service') {
      setDsForm({
        residentId: selectedResidentId,
        carePlanId: cp.id,
        createdDate: today(),
        previousDate: '',
        background: cp.table2.map(t => t.needs).join('、'),
        healthStatus: '',
        medicalRisks: '',
        userFamilyWishes: cp.table1.userAndFamilyWishes,
        longTermGoal: cp.table2[0]?.longTermGoal || '',
        longTermGoalPeriod: cp.table2[0] ? `${cp.table2[0].longTermGoalStart}〜${cp.table2[0].longTermGoalEnd}` : '',
        shortTermGoal: cp.table2[0]?.shortTermGoal || '',
        shortTermGoalPeriod: cp.table2[0] ? `${cp.table2[0].shortTermGoalStart}〜${cp.table2[0].shortTermGoalEnd}` : '',
        serviceContent: cp.table2.map(t => t.serviceContent).join('\n'),
        programContent: '',
        hasTransport: true,
        specialNotes: memos ? `【直近の記録から】\n${memos.slice(0, 200)}` : '',
        goalAchievement: '' as const,
        summary: '',
        status: 'draft' as const,
      });
    } else {
      setEqForm({
        residentId: selectedResidentId,
        carePlanId: cp.id,
        createdDate: today(),
        physicalCondition: `要介護度: ${selectedResident.careLevel}`,
        careEnvironment: '',
        motivation: cp.table1.userAndFamilyWishes,
        livingEnvironment: '',
        equipmentItems: cp.table2
          .filter(t => t.serviceType.includes('福祉用具'))
          .map(t => ({
            id: uid(), category: '', productName: '',
            rentalPrice: 0, nationalAveragePrice: 0,
            reason: t.needs, goal: t.longTermGoal,
            selectionReason: '', safetyNotes: '',
          })),
        status: 'draft' as const,
      });
      if ((eqForm.equipmentItems || []).length === 0) {
        setEqForm(prev => ({
          ...prev,
          equipmentItems: [{ id: uid(), category: '', productName: '', rentalPrice: 0, nationalAveragePrice: 0, reason: '', goal: '', selectionReason: '', safetyNotes: '' }],
        }));
      }
    }
    setMode('edit');
    setEditingId(null);
  };

  // AI-assisted content generation
  const generateWithAi = async (prompt: string): Promise<string> => {
    if (!aiSettings.apiKey) { alert('設定画面でAI APIキーを設定してください'); return ''; }
    setAiLoading(true);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.model}:generateContent?key=${aiSettings.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
          }),
        }
      );
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch { return ''; }
    finally { setAiLoading(false); }
  };

  const aiAssistPlan = async () => {
    if (!selectedResident || !selectedCarePlan) return;
    const memos = getRecordSummary(selectedResidentId);
    const cpSummary = selectedCarePlan.table2.map(t =>
      `ニーズ:${t.needs} 長期目標:${t.longTermGoal} 短期目標:${t.shortTermGoal} サービス:${t.serviceContent}`
    ).join('\n');
    const planTypeLabel = PLAN_TABS.find(t => t.key === activeTab)?.label || '';

    const prompt = `あなたは介護の専門家です。以下の情報をもとに${planTypeLabel}の内容を提案してください。
利用者: ${selectedResident.name}（${selectedResident.careLevel}）
ケアプラン:
${cpSummary}
直近の介護記録:
${memos || 'なし'}

${activeTab === 'home_care' ? '日常生活全般の状況、留意事項、具体的なサービス内容を提案してください。' : ''}
${activeTab === 'home_nursing' ? '療養上の課題、支援内容、看護目標を提案してください。' : ''}
${activeTab === 'day_service' ? '利用までの経緯、医学的リスク、プログラム内容を提案してください。' : ''}
${activeTab === 'welfare_equipment' ? '身体状況、住環境アセスメント、推奨する福祉用具を提案してください。' : ''}
簡潔に日本語で回答してください。`;

    const result = await generateWithAi(prompt);
    if (!result) return;

    if (activeTab === 'home_care') {
      setHcForm(prev => ({ ...prev, dailyLifeSituation: (prev.dailyLifeSituation || '') + '\n【AI提案】\n' + result }));
    } else if (activeTab === 'home_nursing') {
      setNForm(prev => ({ ...prev, careIssues: (prev.careIssues || '') + '\n【AI提案】\n' + result }));
    } else if (activeTab === 'day_service') {
      setDsForm(prev => ({ ...prev, background: (prev.background || '') + '\n【AI提案】\n' + result }));
    } else {
      setEqForm(prev => ({ ...prev, physicalCondition: (prev.physicalCondition || '') + '\n【AI提案】\n' + result }));
    }
  };

  // Save handlers
  const saveHomeCare = () => {
    const plan: HomeCareServicePlan = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      providerId: hcForm.providerId || '',
      createdDate: hcForm.createdDate || today(),
      author: hcForm.author || '',
      dailyLifeSituation: hcForm.dailyLifeSituation || '',
      userWishes: hcForm.userWishes || '',
      familyWishes: hcForm.familyWishes || '',
      goals: hcForm.goals || [],
      services: hcForm.services || [],
      precautions: hcForm.precautions || '',
      reviewDate: hcForm.reviewDate || '',
      status: hcForm.status || 'draft',
      createdAt: editingId ? (homeCarePlans.find(p => p.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setHomeCarePlans(homeCarePlans.map(p => p.id === editingId ? plan : p));
    } else {
      setHomeCarePlans([...homeCarePlans, plan]);
    }
    resetForm();
  };

  const saveNursing = () => {
    const plan: HomeNursingCarePlan = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      providerId: nForm.providerId || '',
      createdDate: nForm.createdDate || today(),
      stationName: nForm.stationName || '',
      administrator: nForm.administrator || '',
      authors: nForm.authors || [{ profession: '', name: '' }],
      nursingGoals: nForm.nursingGoals || '',
      careIssues: nForm.careIssues || '',
      supportContent: nForm.supportContent || '',
      evaluation: nForm.evaluation || '',
      hygieneNeeded: nForm.hygieneNeeded || false,
      treatmentContent: nForm.treatmentContent || '',
      hygieneMaterials: nForm.hygieneMaterials || '',
      monthlyQuantity: nForm.monthlyQuantity || '',
      remarks: nForm.remarks || '',
      status: nForm.status || 'draft',
      createdAt: editingId ? (nursingPlans.find(p => p.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setNursingPlans(nursingPlans.map(p => p.id === editingId ? plan : p));
    } else {
      setNursingPlans([...nursingPlans, plan]);
    }
    resetForm();
  };

  const saveDayService = () => {
    const plan: DayServicePlan = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      providerId: dsForm.providerId || '',
      createdDate: dsForm.createdDate || today(),
      previousDate: dsForm.previousDate || '',
      author: dsForm.author || '',
      background: dsForm.background || '',
      healthStatus: dsForm.healthStatus || '',
      medicalRisks: dsForm.medicalRisks || '',
      userFamilyWishes: dsForm.userFamilyWishes || '',
      longTermGoal: dsForm.longTermGoal || '',
      longTermGoalPeriod: dsForm.longTermGoalPeriod || '',
      shortTermGoal: dsForm.shortTermGoal || '',
      shortTermGoalPeriod: dsForm.shortTermGoalPeriod || '',
      serviceContent: dsForm.serviceContent || '',
      programContent: dsForm.programContent || '',
      hasTransport: dsForm.hasTransport ?? true,
      specialNotes: dsForm.specialNotes || '',
      goalAchievement: dsForm.goalAchievement || '',
      summary: dsForm.summary || '',
      status: dsForm.status || 'draft',
      createdAt: editingId ? (dayServicePlans.find(p => p.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setDayServicePlans(dayServicePlans.map(p => p.id === editingId ? plan : p));
    } else {
      setDayServicePlans([...dayServicePlans, plan]);
    }
    resetForm();
  };

  const saveEquipment = () => {
    const plan: WelfareEquipmentPlan = {
      id: editingId || uid(),
      residentId: selectedResidentId,
      carePlanId: selectedCarePlanId,
      providerId: eqForm.providerId || '',
      createdDate: eqForm.createdDate || today(),
      author: eqForm.author || '',
      physicalCondition: eqForm.physicalCondition || '',
      careEnvironment: eqForm.careEnvironment || '',
      motivation: eqForm.motivation || '',
      livingEnvironment: eqForm.livingEnvironment || '',
      equipmentItems: eqForm.equipmentItems || [],
      status: eqForm.status || 'draft',
      createdAt: editingId ? (equipmentPlans.find(p => p.id === editingId)?.createdAt || now()) : now(),
      updatedAt: now(),
    };
    if (editingId) {
      setEquipmentPlans(equipmentPlans.map(p => p.id === editingId ? plan : p));
    } else {
      setEquipmentPlans([...equipmentPlans, plan]);
    }
    resetForm();
  };

  const handleSave = () => {
    if (activeTab === 'home_care') saveHomeCare();
    else if (activeTab === 'home_nursing') saveNursing();
    else if (activeTab === 'day_service') saveDayService();
    else saveEquipment();
  };

  const resetForm = () => {
    setMode('list');
    setEditingId(null);
    setHcForm({});
    setNForm({});
    setDsForm({});
    setEqForm({});
  };

  const handleEdit = (plan: AnyServicePlan) => {
    setSelectedResidentId(plan.residentId);
    setSelectedCarePlanId(plan.carePlanId);
    setEditingId(plan.id);
    if (activeTab === 'home_care') setHcForm(plan as HomeCareServicePlan);
    else if (activeTab === 'home_nursing') setNForm(plan as HomeNursingCarePlan);
    else if (activeTab === 'day_service') setDsForm(plan as DayServicePlan);
    else setEqForm(plan as WelfareEquipmentPlan);
    setMode('edit');
  };

  const handleDelete = (id: string) => {
    if (!confirm('この計画書を削除しますか？')) return;
    if (activeTab === 'home_care') setHomeCarePlans(homeCarePlans.filter(p => p.id !== id));
    else if (activeTab === 'home_nursing') setNursingPlans(nursingPlans.filter(p => p.id !== id));
    else if (activeTab === 'day_service') setDayServicePlans(dayServicePlans.filter(p => p.id !== id));
    else setEquipmentPlans(equipmentPlans.filter(p => p.id !== id));
  };

  const getCurrentPlans = (): AnyServicePlan[] => {
    if (activeTab === 'home_care') return homeCarePlans;
    if (activeTab === 'home_nursing') return nursingPlans;
    if (activeTab === 'day_service') return dayServicePlans;
    return equipmentPlans;
  };

  const saveProvider = () => {
    const p: ServiceProvider = {
      id: providerForm.id || uid(),
      name: providerForm.name || '',
      serviceType: (activeTab as ServiceProviderType),
      facilityNumber: providerForm.facilityNumber || '',
      address: providerForm.address || '',
      phoneNumber: providerForm.phoneNumber || '',
      faxNumber: providerForm.faxNumber || '',
      managerName: providerForm.managerName || '',
      responsiblePerson: providerForm.responsiblePerson || '',
    };
    if (providerForm.id) {
      setServiceProviders(serviceProviders.map(sp => sp.id === p.id ? p : sp));
    } else {
      setServiceProviders([...serviceProviders, p]);
    }
    setProviderForm({});
    setMode('list');
  };

  // --- Render ---
  return (
    <div>
      <div className="page-header">
        <h2>サービス計画書</h2>
      </div>

      <div className="tab-bar">
        {PLAN_TABS.map(tab => (
          <button key={tab.key} className={activeTab === tab.key ? 'active' : ''} onClick={() => { setActiveTab(tab.key); resetForm(); }}>
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'list' && (
        <>
          <div className="section">
            <div className="section-header-row">
              <h3>{PLAN_TABS.find(t => t.key === activeTab)?.label} 一覧</h3>
              <div className="action-buttons">
                <button className="btn btn-secondary btn-sm" onClick={() => { setProviderForm({}); setMode('provider'); }}>
                  事業所管理
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => setMode('edit')}>
                  新規作成
                </button>
              </div>
            </div>

            {getCurrentPlans().length === 0 ? (
              <p className="empty-message">計画書がありません。「新規作成」から作成してください。</p>
            ) : (
              <div className="record-list">
                {getCurrentPlans().map(plan => {
                  const resident = residents.find(r => r.id === plan.residentId);
                  const provider = serviceProviders.find(p => p.id === plan.providerId);
                  return (
                    <div key={plan.id} className="record-card">
                      <div className="record-header">
                        <div>
                          <strong>{resident?.name || '不明'}</strong>
                          <span className={`badge badge-${plan.status === 'active' ? 'soap' : plan.status === 'draft' ? 'fsoaip' : 'narrative'}`}>
                            {plan.status === 'active' ? '有効' : plan.status === 'draft' ? '下書き' : '期限切れ'}
                          </span>
                        </div>
                        <div className="record-meta">
                          <span>{provider?.name || '事業所未設定'}</span>
                          <span>{plan.createdDate}</span>
                        </div>
                      </div>
                      <div className="record-body">
                        {activeTab === 'home_care' && (
                          <p className="text-small">{(plan as HomeCareServicePlan).userWishes?.slice(0, 100)}</p>
                        )}
                        {activeTab === 'home_nursing' && (
                          <p className="text-small">{(plan as HomeNursingCarePlan).nursingGoals?.slice(0, 100)}</p>
                        )}
                        {activeTab === 'day_service' && (
                          <p className="text-small">{(plan as DayServicePlan).longTermGoal?.slice(0, 100)}</p>
                        )}
                        {activeTab === 'welfare_equipment' && (
                          <p className="text-small">
                            {(plan as WelfareEquipmentPlan).equipmentItems?.map(e => e.category || e.productName).join('、') || '品目未設定'}
                          </p>
                        )}
                        <div className="form-actions">
                          <button className="btn btn-primary btn-sm" onClick={() => handleEdit(plan)}>編集</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(plan.id)}>削除</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Provider list */}
          {relevantProviders.length > 0 && (
            <div className="section">
              <h3>登録済み事業所（{SERVICE_PROVIDER_TYPE_LABELS[activeTab]}）</h3>
              <table>
                <thead><tr><th>事業所名</th><th>事業所番号</th><th>管理者</th><th>電話</th></tr></thead>
                <tbody>
                  {relevantProviders.map(p => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className="text-mono">{p.facilityNumber}</td>
                      <td>{p.managerName}</td>
                      <td>{p.phoneNumber}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {mode === 'provider' && (
        <div className="section">
          <h3>事業所登録（{SERVICE_PROVIDER_TYPE_LABELS[activeTab]}）</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label>事業所名</label>
              <input value={providerForm.name || ''} onChange={e => setProviderForm({ ...providerForm, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>事業所番号</label>
              <input value={providerForm.facilityNumber || ''} onChange={e => setProviderForm({ ...providerForm, facilityNumber: e.target.value })} />
            </div>
            <div className="form-group">
              <label>住所</label>
              <input value={providerForm.address || ''} onChange={e => setProviderForm({ ...providerForm, address: e.target.value })} />
            </div>
            <div className="form-group">
              <label>電話番号</label>
              <input value={providerForm.phoneNumber || ''} onChange={e => setProviderForm({ ...providerForm, phoneNumber: e.target.value })} />
            </div>
            <div className="form-group">
              <label>FAX番号</label>
              <input value={providerForm.faxNumber || ''} onChange={e => setProviderForm({ ...providerForm, faxNumber: e.target.value })} />
            </div>
            <div className="form-group">
              <label>管理者名</label>
              <input value={providerForm.managerName || ''} onChange={e => setProviderForm({ ...providerForm, managerName: e.target.value })} />
            </div>
            <div className="form-group">
              <label>サービス提供責任者/担当者</label>
              <input value={providerForm.responsiblePerson || ''} onChange={e => setProviderForm({ ...providerForm, responsiblePerson: e.target.value })} />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" onClick={saveProvider}>保存</button>
            <button className="btn btn-secondary" onClick={() => { setProviderForm({}); setMode('list'); }}>キャンセル</button>
          </div>
        </div>
      )}

      {mode === 'edit' && (
        <>
          {/* Resident & Care Plan selection */}
          <div className="section">
            <h3>対象利用者・ケアプラン選択</h3>
            <div className="form-grid-2">
              <div className="form-group">
                <label>利用者</label>
                <select value={selectedResidentId} onChange={e => { setSelectedResidentId(e.target.value); setSelectedCarePlanId(''); }}>
                  <option value="">選択してください</option>
                  {residents.map(r => <option key={r.id} value={r.id}>{r.name}（{r.careLevel}）</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>ケアプラン</label>
                <select value={selectedCarePlanId} onChange={e => setSelectedCarePlanId(e.target.value)}>
                  <option value="">選択してください</option>
                  {residentCarePlans.map(p => <option key={p.id} value={p.id}>{p.createdDate}作成（{p.version}）</option>)}
                </select>
              </div>
            </div>
            {selectedCarePlanId && (
              <div className="form-actions">
                <button className="btn btn-info btn-sm" onClick={autoFillFromCarePlan}>
                  ケアプランから自動入力
                </button>
                <button className="btn btn-warning btn-sm" onClick={aiAssistPlan} disabled={aiLoading}>
                  {aiLoading ? 'AI生成中...' : 'AI提案を追加'}
                </button>
              </div>
            )}
            {aiLoading && <p className="ai-disclaimer">AIの出力は参考情報です。必ず内容を確認してください。</p>}
          </div>

          {/* Event-specific form */}
          <div className="section">
            <h3>{PLAN_TABS.find(t => t.key === activeTab)?.label}</h3>

            {activeTab === 'home_care' && renderHomeCareForm()}
            {activeTab === 'home_nursing' && renderNursingForm()}
            {activeTab === 'day_service' && renderDayServiceForm()}
            {activeTab === 'welfare_equipment' && renderEquipmentForm()}

            <div className="form-actions">
              <button className="btn btn-primary" onClick={handleSave}>保存</button>
              <button className="btn btn-secondary" onClick={resetForm}>キャンセル</button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  // --- Form renderers ---

  function renderHomeCareForm() {
    return (
      <>
        <div className="form-grid-2">
          <div className="form-group">
            <label>事業所</label>
            <select value={hcForm.providerId || ''} onChange={e => setHcForm({ ...hcForm, providerId: e.target.value })}>
              <option value="">選択</option>
              {relevantProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>サービス提供責任者</label>
            <input value={hcForm.author || ''} onChange={e => setHcForm({ ...hcForm, author: e.target.value })} />
          </div>
          <div className="form-group">
            <label>作成日</label>
            <input type="date" value={hcForm.createdDate || ''} onChange={e => setHcForm({ ...hcForm, createdDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label>見直し時期</label>
            <input type="date" value={hcForm.reviewDate || ''} onChange={e => setHcForm({ ...hcForm, reviewDate: e.target.value })} />
          </div>
        </div>
        <div className="form-group">
          <label>日常生活全般の状況</label>
          <textarea rows={3} value={hcForm.dailyLifeSituation || ''} onChange={e => setHcForm({ ...hcForm, dailyLifeSituation: e.target.value })} />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>本人の意向</label>
            <textarea rows={2} value={hcForm.userWishes || ''} onChange={e => setHcForm({ ...hcForm, userWishes: e.target.value })} />
          </div>
          <div className="form-group">
            <label>家族の意向</label>
            <textarea rows={2} value={hcForm.familyWishes || ''} onChange={e => setHcForm({ ...hcForm, familyWishes: e.target.value })} />
          </div>
        </div>

        <div className="form-section-title">援助目標</div>
        {(hcForm.goals || []).map((g, i) => (
          <div key={g.id} className="card-item">
            <div className="card-item-header">
              <h4>目標 {i + 1}</h4>
              <button className="btn btn-danger btn-sm" onClick={() => setHcForm({ ...hcForm, goals: hcForm.goals?.filter((_, j) => j !== i) })}>削除</button>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>長期目標</label>
                <input value={g.longTermGoal} onChange={e => {
                  const goals = [...(hcForm.goals || [])];
                  goals[i] = { ...g, longTermGoal: e.target.value };
                  setHcForm({ ...hcForm, goals });
                }} />
              </div>
              <div className="form-group">
                <label>短期目標</label>
                <input value={g.shortTermGoal} onChange={e => {
                  const goals = [...(hcForm.goals || [])];
                  goals[i] = { ...g, shortTermGoal: e.target.value };
                  setHcForm({ ...hcForm, goals });
                }} />
              </div>
            </div>
          </div>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setHcForm({ ...hcForm, goals: [...(hcForm.goals || []), { id: uid(), longTermGoal: '', shortTermGoal: '' }] })}>
          + 目標追加
        </button>

        <div className="form-section-title">サービス内容</div>
        {(hcForm.services || []).map((s, i) => (
          <div key={s.id} className="card-item">
            <div className="card-item-header">
              <h4>サービス {i + 1}</h4>
              <button className="btn btn-danger btn-sm" onClick={() => setHcForm({ ...hcForm, services: hcForm.services?.filter((_, j) => j !== i) })}>削除</button>
            </div>
            <div className="form-grid-3">
              <div className="form-group">
                <label>区分</label>
                <select value={s.category} onChange={e => {
                  const services = [...(hcForm.services || [])];
                  services[i] = { ...s, category: e.target.value as '身体介護' | '生活援助' | '通院等乗降介助' };
                  setHcForm({ ...hcForm, services });
                }}>
                  <option value="身体介護">身体介護</option>
                  <option value="生活援助">生活援助</option>
                  <option value="通院等乗降介助">通院等乗降介助</option>
                </select>
              </div>
              <div className="form-group">
                <label>所要時間</label>
                <input value={s.duration} onChange={e => {
                  const services = [...(hcForm.services || [])];
                  services[i] = { ...s, duration: e.target.value };
                  setHcForm({ ...hcForm, services });
                }} placeholder="例: 60分" />
              </div>
              <div className="form-group">
                <label>曜日・頻度</label>
                <input value={s.dayOfWeek} onChange={e => {
                  const services = [...(hcForm.services || [])];
                  services[i] = { ...s, dayOfWeek: e.target.value };
                  setHcForm({ ...hcForm, services });
                }} placeholder="例: 月水金" />
              </div>
            </div>
            <div className="form-group">
              <label>具体的な援助内容</label>
              <textarea rows={2} value={s.content} onChange={e => {
                const services = [...(hcForm.services || [])];
                services[i] = { ...s, content: e.target.value };
                setHcForm({ ...hcForm, services });
              }} />
            </div>
          </div>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setHcForm({
          ...hcForm,
          services: [...(hcForm.services || []), { id: uid(), category: '身体介護', content: '', duration: '', dayOfWeek: '', timeSlot: '' }],
        })}>+ サービス追加</button>

        <div className="form-group" style={{ marginTop: '1rem' }}>
          <label>留意事項</label>
          <textarea rows={2} value={hcForm.precautions || ''} onChange={e => setHcForm({ ...hcForm, precautions: e.target.value })} />
        </div>
      </>
    );
  }

  function renderNursingForm() {
    return (
      <>
        <div className="form-grid-2">
          <div className="form-group">
            <label>事業所</label>
            <select value={nForm.providerId || ''} onChange={e => setNForm({ ...nForm, providerId: e.target.value })}>
              <option value="">選択</option>
              {relevantProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>管理者氏名</label>
            <input value={nForm.administrator || ''} onChange={e => setNForm({ ...nForm, administrator: e.target.value })} />
          </div>
          <div className="form-group">
            <label>作成日</label>
            <input type="date" value={nForm.createdDate || ''} onChange={e => setNForm({ ...nForm, createdDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label>訪問看護ステーション名</label>
            <input value={nForm.stationName || ''} onChange={e => setNForm({ ...nForm, stationName: e.target.value })} />
          </div>
        </div>

        <div className="form-section-title">作成者</div>
        {(nForm.authors || [{ profession: '', name: '' }]).map((a, i) => (
          <div key={i} className="form-grid-2" style={{ marginBottom: '0.5rem' }}>
            <div className="form-group">
              <label>職種</label>
              <input value={a.profession} onChange={e => {
                const authors = [...(nForm.authors || [])];
                authors[i] = { ...a, profession: e.target.value };
                setNForm({ ...nForm, authors });
              }} placeholder="例: 看護師" />
            </div>
            <div className="form-group">
              <label>氏名</label>
              <input value={a.name} onChange={e => {
                const authors = [...(nForm.authors || [])];
                authors[i] = { ...a, name: e.target.value };
                setNForm({ ...nForm, authors });
              }} />
            </div>
          </div>
        ))}

        <div className="form-group">
          <label>看護・リハビリテーションの目標</label>
          <textarea rows={3} value={nForm.nursingGoals || ''} onChange={e => setNForm({ ...nForm, nursingGoals: e.target.value })} />
        </div>
        <div className="form-group">
          <label>療養上の課題</label>
          <textarea rows={3} value={nForm.careIssues || ''} onChange={e => setNForm({ ...nForm, careIssues: e.target.value })} />
        </div>
        <div className="form-group">
          <label>支援内容</label>
          <textarea rows={3} value={nForm.supportContent || ''} onChange={e => setNForm({ ...nForm, supportContent: e.target.value })} />
        </div>
        <div className="form-group">
          <label>評価</label>
          <textarea rows={2} value={nForm.evaluation || ''} onChange={e => setNForm({ ...nForm, evaluation: e.target.value })} />
        </div>

        <div className="form-section-title">衛生材料等</div>
        <div className="form-group">
          <label>
            <input type="checkbox" checked={nForm.hygieneNeeded || false} onChange={e => setNForm({ ...nForm, hygieneNeeded: e.target.checked })} />
            {' '}衛生材料等が必要な処置あり
          </label>
        </div>
        {nForm.hygieneNeeded && (
          <div className="form-grid-3">
            <div className="form-group">
              <label>処置の内容</label>
              <input value={nForm.treatmentContent || ''} onChange={e => setNForm({ ...nForm, treatmentContent: e.target.value })} />
            </div>
            <div className="form-group">
              <label>衛生材料等（種類・サイズ）</label>
              <input value={nForm.hygieneMaterials || ''} onChange={e => setNForm({ ...nForm, hygieneMaterials: e.target.value })} />
            </div>
            <div className="form-group">
              <label>必要量（月間）</label>
              <input value={nForm.monthlyQuantity || ''} onChange={e => setNForm({ ...nForm, monthlyQuantity: e.target.value })} />
            </div>
          </div>
        )}
        <div className="form-group">
          <label>備考</label>
          <textarea rows={2} value={nForm.remarks || ''} onChange={e => setNForm({ ...nForm, remarks: e.target.value })} />
        </div>
      </>
    );
  }

  function renderDayServiceForm() {
    return (
      <>
        <div className="form-grid-2">
          <div className="form-group">
            <label>事業所</label>
            <select value={dsForm.providerId || ''} onChange={e => setDsForm({ ...dsForm, providerId: e.target.value })}>
              <option value="">選択</option>
              {relevantProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>作成者</label>
            <input value={dsForm.author || ''} onChange={e => setDsForm({ ...dsForm, author: e.target.value })} />
          </div>
          <div className="form-group">
            <label>作成日</label>
            <input type="date" value={dsForm.createdDate || ''} onChange={e => setDsForm({ ...dsForm, createdDate: e.target.value })} />
          </div>
          <div className="form-group">
            <label>前回作成日</label>
            <input type="date" value={dsForm.previousDate || ''} onChange={e => setDsForm({ ...dsForm, previousDate: e.target.value })} />
          </div>
        </div>

        <div className="form-group">
          <label>通所介護利用までの経緯</label>
          <textarea rows={2} value={dsForm.background || ''} onChange={e => setDsForm({ ...dsForm, background: e.target.value })} />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>健康状態（病名・合併症・服薬）</label>
            <textarea rows={2} value={dsForm.healthStatus || ''} onChange={e => setDsForm({ ...dsForm, healthStatus: e.target.value })} />
          </div>
          <div className="form-group">
            <label>ケアの上での医学的リスク</label>
            <textarea rows={2} value={dsForm.medicalRisks || ''} onChange={e => setDsForm({ ...dsForm, medicalRisks: e.target.value })} />
          </div>
        </div>
        <div className="form-group">
          <label>利用者・家族の希望</label>
          <textarea rows={2} value={dsForm.userFamilyWishes || ''} onChange={e => setDsForm({ ...dsForm, userFamilyWishes: e.target.value })} />
        </div>

        <div className="form-section-title">目標</div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>長期目標</label>
            <input value={dsForm.longTermGoal || ''} onChange={e => setDsForm({ ...dsForm, longTermGoal: e.target.value })} />
          </div>
          <div className="form-group">
            <label>期間</label>
            <input value={dsForm.longTermGoalPeriod || ''} onChange={e => setDsForm({ ...dsForm, longTermGoalPeriod: e.target.value })} placeholder="例: 2025-04-01〜2025-09-30" />
          </div>
          <div className="form-group">
            <label>短期目標</label>
            <input value={dsForm.shortTermGoal || ''} onChange={e => setDsForm({ ...dsForm, shortTermGoal: e.target.value })} />
          </div>
          <div className="form-group">
            <label>期間</label>
            <input value={dsForm.shortTermGoalPeriod || ''} onChange={e => setDsForm({ ...dsForm, shortTermGoalPeriod: e.target.value })} placeholder="例: 2025-04-01〜2025-06-30" />
          </div>
        </div>

        <div className="form-group">
          <label>サービス提供内容</label>
          <textarea rows={3} value={dsForm.serviceContent || ''} onChange={e => setDsForm({ ...dsForm, serviceContent: e.target.value })} />
        </div>
        <div className="form-group">
          <label>プログラム（日課・活動内容）</label>
          <textarea rows={3} value={dsForm.programContent || ''} onChange={e => setDsForm({ ...dsForm, programContent: e.target.value })} placeholder="例: 9:00 バイタル測定、9:30 入浴、10:30 機能訓練..." />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>送迎</label>
            <select value={dsForm.hasTransport ? 'yes' : 'no'} onChange={e => setDsForm({ ...dsForm, hasTransport: e.target.value === 'yes' })}>
              <option value="yes">あり</option>
              <option value="no">なし</option>
            </select>
          </div>
          <div className="form-group">
            <label>目標達成度（評価時）</label>
            <select value={dsForm.goalAchievement || ''} onChange={e => setDsForm({ ...dsForm, goalAchievement: e.target.value as DayServicePlan['goalAchievement'] })}>
              <option value="">未評価</option>
              <option value="達成">達成</option>
              <option value="一部達成">一部達成</option>
              <option value="未達成">未達成</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label>特記事項</label>
          <textarea rows={2} value={dsForm.specialNotes || ''} onChange={e => setDsForm({ ...dsForm, specialNotes: e.target.value })} />
        </div>
      </>
    );
  }

  function renderEquipmentForm() {
    return (
      <>
        <div className="form-grid-2">
          <div className="form-group">
            <label>事業所</label>
            <select value={eqForm.providerId || ''} onChange={e => setEqForm({ ...eqForm, providerId: e.target.value })}>
              <option value="">選択</option>
              {relevantProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>福祉用具専門相談員</label>
            <input value={eqForm.author || ''} onChange={e => setEqForm({ ...eqForm, author: e.target.value })} />
          </div>
          <div className="form-group">
            <label>作成日</label>
            <input type="date" value={eqForm.createdDate || ''} onChange={e => setEqForm({ ...eqForm, createdDate: e.target.value })} />
          </div>
        </div>

        <div className="form-section-title">基本情報（アセスメント）</div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>身体状況</label>
            <textarea rows={2} value={eqForm.physicalCondition || ''} onChange={e => setEqForm({ ...eqForm, physicalCondition: e.target.value })} />
          </div>
          <div className="form-group">
            <label>介護環境</label>
            <textarea rows={2} value={eqForm.careEnvironment || ''} onChange={e => setEqForm({ ...eqForm, careEnvironment: e.target.value })} />
          </div>
          <div className="form-group">
            <label>意欲・意向</label>
            <textarea rows={2} value={eqForm.motivation || ''} onChange={e => setEqForm({ ...eqForm, motivation: e.target.value })} />
          </div>
          <div className="form-group">
            <label>住環境</label>
            <textarea rows={2} value={eqForm.livingEnvironment || ''} onChange={e => setEqForm({ ...eqForm, livingEnvironment: e.target.value })} />
          </div>
        </div>

        <div className="form-section-title">選定提案・利用計画</div>
        {(eqForm.equipmentItems || []).map((item, i) => (
          <div key={item.id} className="card-item">
            <div className="card-item-header">
              <h4>福祉用具 {i + 1}</h4>
              <button className="btn btn-danger btn-sm" onClick={() => setEqForm({ ...eqForm, equipmentItems: eqForm.equipmentItems?.filter((_, j) => j !== i) })}>削除</button>
            </div>
            <div className="form-grid-3">
              <div className="form-group">
                <label>種目</label>
                <input value={item.category} onChange={e => {
                  const items = [...(eqForm.equipmentItems || [])];
                  items[i] = { ...item, category: e.target.value };
                  setEqForm({ ...eqForm, equipmentItems: items });
                }} placeholder="例: 車いす" />
              </div>
              <div className="form-group">
                <label>機種名</label>
                <input value={item.productName} onChange={e => {
                  const items = [...(eqForm.equipmentItems || [])];
                  items[i] = { ...item, productName: e.target.value };
                  setEqForm({ ...eqForm, equipmentItems: items });
                }} />
              </div>
              <div className="form-group">
                <label>貸与価格（円/月）</label>
                <input type="number" value={item.rentalPrice || ''} onChange={e => {
                  const items = [...(eqForm.equipmentItems || [])];
                  items[i] = { ...item, rentalPrice: Number(e.target.value) };
                  setEqForm({ ...eqForm, equipmentItems: items });
                }} />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label>全国平均貸与価格（円/月）</label>
                <input type="number" value={item.nationalAveragePrice || ''} onChange={e => {
                  const items = [...(eqForm.equipmentItems || [])];
                  items[i] = { ...item, nationalAveragePrice: Number(e.target.value) };
                  setEqForm({ ...eqForm, equipmentItems: items });
                }} />
              </div>
              <div className="form-group">
                <label>必要な理由</label>
                <input value={item.reason} onChange={e => {
                  const items = [...(eqForm.equipmentItems || [])];
                  items[i] = { ...item, reason: e.target.value };
                  setEqForm({ ...eqForm, equipmentItems: items });
                }} />
              </div>
            </div>
            <div className="form-group">
              <label>利用目標</label>
              <input value={item.goal} onChange={e => {
                const items = [...(eqForm.equipmentItems || [])];
                items[i] = { ...item, goal: e.target.value };
                setEqForm({ ...eqForm, equipmentItems: items });
              }} />
            </div>
            <div className="form-group">
              <label>選定理由</label>
              <textarea rows={2} value={item.selectionReason} onChange={e => {
                const items = [...(eqForm.equipmentItems || [])];
                items[i] = { ...item, selectionReason: e.target.value };
                setEqForm({ ...eqForm, equipmentItems: items });
              }} />
            </div>
            <div className="form-group">
              <label>安全上の注意</label>
              <input value={item.safetyNotes} onChange={e => {
                const items = [...(eqForm.equipmentItems || [])];
                items[i] = { ...item, safetyNotes: e.target.value };
                setEqForm({ ...eqForm, equipmentItems: items });
              }} />
            </div>
          </div>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setEqForm({
          ...eqForm,
          equipmentItems: [...(eqForm.equipmentItems || []), {
            id: uid(), category: '', productName: '', rentalPrice: 0,
            nationalAveragePrice: 0, reason: '', goal: '', selectionReason: '', safetyNotes: '',
          }],
        })}>+ 福祉用具追加</button>
      </>
    );
  }
}
