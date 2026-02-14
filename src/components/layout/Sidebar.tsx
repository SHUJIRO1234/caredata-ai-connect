import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'ダッシュボード', icon: '&#x1f4ca;' },
  { to: '/residents', label: '利用者管理', icon: '&#x1f465;' },
  { to: '/care-records', label: '介護記録', icon: '&#x1f4dd;' },
  { to: '/care-plans', label: 'ケアプラン', icon: '&#x1f4cb;' },
  { to: '/service-plans', label: 'サービス計画書', icon: '&#x1f4c4;' },
  { to: '/monitoring', label: 'モニタリング', icon: '&#x1f50d;' },
  { to: '/progress-notes', label: '支援経過記録', icon: '&#x1f4d3;' },
  { to: '/meetings', label: '担当者会議', icon: '&#x1f91d;' },
  { to: '/life', label: 'LIFE連携', icon: '&#x1f4c8;' },
  { to: '/csv-export', label: 'CSV連携', icon: '&#x1f4e4;' },
  { to: '/ai-assistant', label: 'AIアシスタント', icon: '&#x1f916;' },
  { to: '/transport', label: '送迎計画', icon: '&#x1f698;' },
  { to: '/settings', label: '設定', icon: '&#x2699;' },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h1>CareData-AI</h1>
        <span className="sidebar-brand-sub">Connect</span>
      </div>
      <nav className="sidebar-nav">
        {navItems.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <span
              className="sidebar-icon"
              dangerouslySetInnerHTML={{ __html: item.icon }}
            />
            <span className="sidebar-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-version">v2.1</div>
      </div>
    </aside>
  );
}
