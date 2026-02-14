import { Link } from 'react-router-dom';
import { Resident, CareRecord, CarePlan, LifeAssessment, Route } from '../types';

interface Props {
  residents: Resident[];
  careRecords: CareRecord[];
  carePlans: CarePlan[];
  lifeAssessments: LifeAssessment[];
  routes: Route[];
}

export default function Dashboard({ residents, careRecords, carePlans, lifeAssessments, routes }: Props) {
  const today = new Date().toISOString().split('T')[0];
  const todayRecords = careRecords.filter(r => r.date === today);
  const activePlans = carePlans.filter(p => p.status === 'active');
  const pendingAssessments = lifeAssessments.filter(a => a.submissionStatus !== 'submitted');
  const todayRoutes = routes.filter(r => r.date === today);

  // 認定有効期限が30日以内に切れる利用者
  const expiringResidents = residents.filter(r => {
    const end = new Date(r.certEndDate);
    const diff = (end.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  });

  return (
    <div className="dashboard">
      <div className="page-header">
        <h2>ダッシュボード</h2>
        <p className="page-date">{new Date().toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</p>
      </div>

      <div className="stat-cards">
        <Link to="/residents" className="stat-card">
          <div className="stat-number">{residents.length}</div>
          <div className="stat-label">利用者</div>
        </Link>
        <Link to="/care-records" className="stat-card stat-card-blue">
          <div className="stat-number">{todayRecords.length}</div>
          <div className="stat-label">本日の記録</div>
        </Link>
        <Link to="/care-plans" className="stat-card stat-card-green">
          <div className="stat-number">{activePlans.length}</div>
          <div className="stat-label">有効なケアプラン</div>
        </Link>
        <Link to="/life" className="stat-card stat-card-orange">
          <div className="stat-number">{pendingAssessments.length}</div>
          <div className="stat-label">LIFE未提出</div>
        </Link>
        <Link to="/transport" className="stat-card stat-card-purple">
          <div className="stat-number">{todayRoutes.length}</div>
          <div className="stat-label">本日の送迎</div>
        </Link>
      </div>

      {expiringResidents.length > 0 && (
        <div className="section alert-section">
          <h3>認定有効期限が近い利用者</h3>
          <table>
            <thead>
              <tr>
                <th>利用者名</th>
                <th>要介護度</th>
                <th>有効期限</th>
                <th>残日数</th>
              </tr>
            </thead>
            <tbody>
              {expiringResidents.map(r => {
                const daysLeft = Math.ceil((new Date(r.certEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.careLevel}</td>
                    <td>{r.certEndDate}</td>
                    <td className={daysLeft <= 7 ? 'text-danger' : 'text-warning'}>
                      あと{daysLeft}日
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="dashboard-grid">
        <div className="section">
          <h3>最近の介護記録</h3>
          {careRecords.length === 0 ? (
            <p className="empty-message">記録がありません。<Link to="/care-records">記録を作成</Link></p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>日付</th>
                  <th>利用者</th>
                  <th>記録者</th>
                  <th>形式</th>
                </tr>
              </thead>
              <tbody>
                {careRecords.slice(-5).reverse().map(record => {
                  const resident = residents.find(r => r.id === record.residentId);
                  return (
                    <tr key={record.id}>
                      <td>{record.date} {record.time}</td>
                      <td>{resident?.name || '不明'}</td>
                      <td>{record.staffName}</td>
                      <td>
                        <span className={`badge badge-${record.type}`}>
                          {record.type.toUpperCase()}
                        </span>
                        {record.aiGenerated && <span className="badge badge-ai">AI</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="section">
          <h3>クイックアクション</h3>
          <div className="quick-actions">
            <Link to="/care-records" className="btn btn-primary btn-block">
              介護記録を作成
            </Link>
            <Link to="/care-plans" className="btn btn-success btn-block">
              ケアプランを作成
            </Link>
            <Link to="/life" className="btn btn-warning btn-block">
              LIFE評価を入力
            </Link>
            <Link to="/csv-export" className="btn btn-secondary btn-block">
              CSV出力
            </Link>
            <Link to="/ai-assistant" className="btn btn-info btn-block">
              AIに相談
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
