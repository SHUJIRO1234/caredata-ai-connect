import { SystemSettings, AiSettings } from '../../types';

interface Props {
  settings: SystemSettings;
  setSettings: (settings: SystemSettings) => void;
}

export default function Settings({ settings, setSettings }: Props) {
  const updateSetting = <K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) => {
    setSettings({ ...settings, [key]: value });
  };

  const updateAiSetting = <K extends keyof AiSettings>(key: K, value: AiSettings[K]) => {
    setSettings({ ...settings, aiSettings: { ...settings.aiSettings, [key]: value } });
  };

  return (
    <div>
      <div className="page-header">
        <h2>設定</h2>
      </div>

      <div className="section">
        <h3>事業所情報</h3>
        <div className="form-grid-3">
          <div className="form-group">
            <label>事業所名</label>
            <input value={settings.facilityName}
              onChange={e => updateSetting('facilityName', e.target.value)}
              placeholder="○○デイサービスセンター" />
          </div>
          <div className="form-group">
            <label>事業所番号 (10桁)</label>
            <input value={settings.facilityNumber} maxLength={10}
              onChange={e => updateSetting('facilityNumber', e.target.value)}
              placeholder="1234567890" className="text-mono" />
          </div>
          <div className="form-group">
            <label>サービス種類コード (2桁)</label>
            <input value={settings.serviceTypeCode} maxLength={2}
              onChange={e => updateSetting('serviceTypeCode', e.target.value)}
              placeholder="43" className="text-mono" />
            <span className="text-small text-muted">例: 11=訪問介護, 43=居宅介護支援, 15=通所介護</span>
          </div>
        </div>
      </div>

      <div className="section">
        <h3>ケアプランデータ連携</h3>
        <div className="form-group">
          <label>連携バージョン</label>
          <select value={settings.csvVersion}
            onChange={e => updateSetting('csvVersion', e.target.value as 'v3' | 'v4')}>
            <option value="v4">V4（推奨 - 2024年7月リリース）</option>
            <option value="v3">V3</option>
          </select>
        </div>
        <div className="info-box">
          <h4>V4での主要追加対応</h4>
          <ul>
            <li>第3表（週間サービス計画表）のCSVデータ連携対応</li>
            <li>利用者基本情報のデータ連携対応</li>
            <li>介護予防サービス・支援計画書のデータ連携対応</li>
            <li>第6・7表への福祉用具情報追加</li>
          </ul>
        </div>
      </div>

      <div className="section">
        <h3>AI設定（Gemini API）</h3>
        <div className="form-group">
          <label>APIキー *</label>
          <input type="password" value={settings.aiSettings.apiKey}
            onChange={e => updateAiSetting('apiKey', e.target.value)}
            placeholder="AIza..." />
          <span className="text-small text-muted">
            Google AI Studio（
            <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">
              aistudio.google.com
            </a>
            ）で取得できます
          </span>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label>モデル</label>
            <select value={settings.aiSettings.model}
              onChange={e => updateAiSetting('model', e.target.value as AiSettings['model'])}>
              <option value="gemini-2.5-flash">Gemini 2.5 Flash（推奨・低コスト）</option>
              <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash-Lite（最低コスト）</option>
              <option value="gemini-2.5-pro">Gemini 2.5 Pro（高精度）</option>
            </select>
          </div>
          <div className="form-group">
            <label>リージョン</label>
            <select value={settings.aiSettings.region}
              onChange={e => updateAiSetting('region', e.target.value)}>
              <option value="us">グローバル（デフォルト）</option>
              <option value="asia-northeast1">東京（Vertex AI経由）</option>
            </select>
          </div>
        </div>
        <div className="info-box">
          <h4>料金目安</h4>
          <table className="spec-table">
            <thead>
              <tr><th>モデル</th><th>入力 (/1Mトークン)</th><th>出力 (/1Mトークン)</th></tr>
            </thead>
            <tbody>
              <tr><td>Gemini 2.5 Flash</td><td>$0.30</td><td>$2.50</td></tr>
              <tr><td>Gemini 2.5 Flash-Lite</td><td>$0.10</td><td>$0.40</td></tr>
              <tr><td>Gemini 2.5 Pro</td><td>$1.25</td><td>$10.00</td></tr>
            </tbody>
          </table>
          <p className="text-small text-muted">
            1事業所あたりの月間AI利用コスト目安: 約$0.64〜$1.00/月
          </p>
        </div>
      </div>

      <div className="section">
        <h3>制度対応情報</h3>
        <div className="info-box">
          <h4>重要な制度スケジュール</h4>
          <table className="spec-table">
            <thead>
              <tr><th>時期</th><th>イベント</th></tr>
            </thead>
            <tbody>
              <tr><td>2025年6月</td><td>ケアプランデータ連携フリーパスキャンペーン開始</td></tr>
              <tr><td>2026年4月</td><td>改正介護保険法施行・介護情報基盤データ送信開始</td></tr>
              <tr><td>2027年1月</td><td>システム適合基準日</td></tr>
              <tr><td>2028年4月</td><td>介護情報基盤 全国本格運用目標</td></tr>
            </tbody>
          </table>
        </div>
        <div className="info-box">
          <h4>生産性向上推進体制加算（2024年新設）</h4>
          <ul>
            <li><strong>加算Ⅰ（100単位/月）</strong>: 見守り機器＋ICT＋介護記録ソフト全導入</li>
            <li><strong>加算Ⅱ（10単位/月）</strong>: 1つ以上のICT導入</li>
            <li>CareData-AI Connectは加算Ⅱの要件を満たす介護記録ソフトとして機能します</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
