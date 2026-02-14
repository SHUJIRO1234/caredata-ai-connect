import { useState } from 'react';
import { Resident, CareRecord, SoapRecord, FsoaipRecord, NarrativeRecord, AiSettings } from '../../types';

interface Props {
  residents: Resident[];
  careRecords: CareRecord[];
  setCareRecords: (records: CareRecord[]) => void;
  aiSettings: AiSettings;
}

const emptySoap: SoapRecord = { subjective: '', objective: '', assessment: '', plan: '' };
const emptyFsoaip: FsoaipRecord = { focus: '', subjective: '', objective: '', assessment: '', intervention: '', plan: '' };

export default function CareRecordManagement({ residents, careRecords, setCareRecords, aiSettings }: Props) {
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [recordType, setRecordType] = useState<'soap' | 'fsoaip' | 'narrative'>('soap');
  const [soapForm, setSoapForm] = useState(emptySoap);
  const [fsoaipForm, setFsoaipForm] = useState(emptyFsoaip);
  const [narrativeText, setNarrativeText] = useState('');
  const [staffName, setStaffName] = useState('');
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [isRecording, setIsRecording] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResidentId || !staffName) return;
    const now = new Date().toISOString();

    let content: SoapRecord | FsoaipRecord | NarrativeRecord;
    if (recordType === 'soap') content = { ...soapForm };
    else if (recordType === 'fsoaip') content = { ...fsoaipForm };
    else content = { content: narrativeText };

    const newRecord: CareRecord = {
      id: crypto.randomUUID(),
      residentId: selectedResidentId,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().slice(0, 5),
      type: recordType,
      content,
      staffName,
      aiGenerated: false,
      confirmedBy: '',
      confirmedAt: '',
      createdAt: now,
      updatedAt: now,
    };
    setCareRecords([...careRecords, newRecord]);

    // reset
    setSoapForm(emptySoap);
    setFsoaipForm(emptyFsoaip);
    setNarrativeText('');
  };

  const handleDelete = (id: string) => {
    if (confirm('この記録を削除しますか？')) {
      setCareRecords(careRecords.filter(r => r.id !== id));
    }
  };

  // 音声入力（Web Speech API）
  const startVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('このブラウザは音声入力に対応していません。Chrome推奨です。');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'ja-JP';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setVoiceText(transcript);
    };
    recognition.onend = () => setIsRecording(false);
    recognition.onerror = () => setIsRecording(false);
    recognition.start();

    // 30秒で自動停止
    setTimeout(() => {
      try { recognition.stop(); } catch { /* ignore */ }
    }, 30000);
  };

  // AI要約（Gemini API呼び出し）
  const handleAiSummarize = async () => {
    if (!voiceText && !narrativeText) {
      alert('テキストを入力するか、音声入力を使用してください。');
      return;
    }
    if (!aiSettings.apiKey) {
      alert('設定画面でGemini APIキーを設定してください。');
      return;
    }

    setAiLoading(true);
    try {
      const inputText = voiceText || narrativeText;
      const prompt = `以下の音声記録・介護メモをSOAP形式の介護記録に変換してください。

S（主観的情報）: 利用者の訴え、発言
O（客観的情報）: 観察した事実、バイタル等
A（アセスメント）: 状態の評価・分析
P（計画）: 今後の対応方針

注意: この出力は参考情報・下書きです。必ず介護職員が内容を確認してください。推測や医学的判断は含めないでください。

入力テキスト:
${inputText}

JSON形式で出力（キーは subjective, objective, assessment, plan）:`;

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.model}:generateContent?key=${aiSettings.apiKey}`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3 }
        }),
      });
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

      // JSONを抽出
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        setSoapForm({
          subjective: parsed.subjective || '',
          objective: parsed.objective || '',
          assessment: parsed.assessment || '',
          plan: parsed.plan || '',
        });
        setRecordType('soap');
      }
    } catch (err) {
      console.error('AI summarize error:', err);
      alert('AI処理中にエラーが発生しました。APIキーとネットワーク接続を確認してください。');
    }
    setAiLoading(false);
  };

  const filteredRecords = careRecords
    .filter(r => r.date === filterDate)
    .sort((a, b) => b.time.localeCompare(a.time));

  return (
    <div>
      <div className="page-header">
        <h2>介護記録</h2>
      </div>

      {/* AI音声入力セクション */}
      <div className="section ai-section">
        <h3>AI記録支援</h3>
        <p className="ai-disclaimer">AIの出力は参考情報です。必ず内容を確認してください。</p>
        <div className="form-grid-2">
          <div>
            <div className="form-group">
              <label>音声入力 / テキスト入力</label>
              <textarea
                rows={4}
                value={voiceText}
                onChange={e => setVoiceText(e.target.value)}
                placeholder="音声入力ボタンを押して話すか、直接テキストを入力してください..."
              />
            </div>
            <div className="form-actions">
              <button
                type="button"
                className={`btn ${isRecording ? 'btn-danger' : 'btn-primary'}`}
                onClick={startVoiceInput}
                disabled={isRecording}
              >
                {isRecording ? '録音中...' : '音声入力開始'}
              </button>
              <button
                type="button"
                className="btn btn-info"
                onClick={handleAiSummarize}
                disabled={aiLoading || (!voiceText && !narrativeText)}
              >
                {aiLoading ? 'AI処理中...' : 'AIでSOAP変換'}
              </button>
            </div>
          </div>
          <div className="ai-info-box">
            <h4>使い方</h4>
            <ol>
              <li>「音声入力開始」で口述記録</li>
              <li>テキストを確認・編集</li>
              <li>「AIでSOAP変換」で構造化</li>
              <li>SOAP記録を確認・修正</li>
              <li>「記録を保存」で登録</li>
            </ol>
            <p className="text-small text-muted">
              使用モデル: Gemini 2.5 Flash<br />
              コスト目安: 約$0.001/回
            </p>
          </div>
        </div>
      </div>

      {/* 記録入力フォーム */}
      <div className="section">
        <h3>記録入力</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid-3">
            <div className="form-group">
              <label>利用者 *</label>
              <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)} required>
                <option value="">選択してください</option>
                {residents.map(r => (
                  <option key={r.id} value={r.id}>{r.name}（{r.careLevel}）</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>記録形式</label>
              <select value={recordType} onChange={e => setRecordType(e.target.value as any)}>
                <option value="soap">SOAP</option>
                <option value="fsoaip">F-SOAIP</option>
                <option value="narrative">経時記録</option>
              </select>
            </div>
            <div className="form-group">
              <label>記録者 *</label>
              <input value={staffName} onChange={e => setStaffName(e.target.value)} required />
            </div>
          </div>

          {recordType === 'soap' && (
            <div className="soap-form">
              <div className="form-group">
                <label className="soap-label soap-s">S（主観的情報）- 利用者の訴え・発言</label>
                <textarea rows={2} value={soapForm.subjective}
                  onChange={e => setSoapForm({ ...soapForm, subjective: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-o">O（客観的情報）- 観察した事実・バイタル</label>
                <textarea rows={2} value={soapForm.objective}
                  onChange={e => setSoapForm({ ...soapForm, objective: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-a">A（アセスメント）- 状態の評価・分析</label>
                <textarea rows={2} value={soapForm.assessment}
                  onChange={e => setSoapForm({ ...soapForm, assessment: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-p">P（計画）- 今後の対応方針</label>
                <textarea rows={2} value={soapForm.plan}
                  onChange={e => setSoapForm({ ...soapForm, plan: e.target.value })} />
              </div>
            </div>
          )}

          {recordType === 'fsoaip' && (
            <div className="soap-form">
              <div className="form-group">
                <label className="soap-label soap-f">F（焦点）</label>
                <textarea rows={2} value={fsoaipForm.focus}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, focus: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-s">S（主観的情報）</label>
                <textarea rows={2} value={fsoaipForm.subjective}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, subjective: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-o">O（客観的情報）</label>
                <textarea rows={2} value={fsoaipForm.objective}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, objective: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-a">A（アセスメント）</label>
                <textarea rows={2} value={fsoaipForm.assessment}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, assessment: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-i">I（介入）</label>
                <textarea rows={2} value={fsoaipForm.intervention}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, intervention: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="soap-label soap-p">P（計画）</label>
                <textarea rows={2} value={fsoaipForm.plan}
                  onChange={e => setFsoaipForm({ ...fsoaipForm, plan: e.target.value })} />
              </div>
            </div>
          )}

          {recordType === 'narrative' && (
            <div className="form-group">
              <label>経時記録</label>
              <textarea rows={6} value={narrativeText}
                onChange={e => setNarrativeText(e.target.value)} />
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={!selectedResidentId || !staffName}>
              記録を保存
            </button>
          </div>
        </form>
      </div>

      {/* 記録一覧 */}
      <div className="section">
        <div className="section-header-row">
          <h3>記録一覧</h3>
          <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
        </div>
        {filteredRecords.length === 0 ? (
          <p className="empty-message">{filterDate} の記録はありません。</p>
        ) : (
          <div className="record-list">
            {filteredRecords.map(record => {
              const resident = residents.find(r => r.id === record.residentId);
              return (
                <div key={record.id} className="record-card">
                  <div className="record-header">
                    <div>
                      <strong>{resident?.name || '不明'}</strong>
                      <span className={`badge badge-${record.type}`}>{record.type.toUpperCase()}</span>
                      {record.aiGenerated && <span className="badge badge-ai">AI生成</span>}
                    </div>
                    <div className="record-meta">
                      <span>{record.time}</span>
                      <span>記録者: {record.staffName}</span>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(record.id)}>削除</button>
                    </div>
                  </div>
                  <div className="record-body">
                    {record.type === 'soap' && (() => {
                      const c = record.content as SoapRecord;
                      return (
                        <div className="soap-display">
                          {c.subjective && <div><span className="soap-tag soap-s">S</span> {c.subjective}</div>}
                          {c.objective && <div><span className="soap-tag soap-o">O</span> {c.objective}</div>}
                          {c.assessment && <div><span className="soap-tag soap-a">A</span> {c.assessment}</div>}
                          {c.plan && <div><span className="soap-tag soap-p">P</span> {c.plan}</div>}
                        </div>
                      );
                    })()}
                    {record.type === 'fsoaip' && (() => {
                      const c = record.content as FsoaipRecord;
                      return (
                        <div className="soap-display">
                          {c.focus && <div><span className="soap-tag soap-f">F</span> {c.focus}</div>}
                          {c.subjective && <div><span className="soap-tag soap-s">S</span> {c.subjective}</div>}
                          {c.objective && <div><span className="soap-tag soap-o">O</span> {c.objective}</div>}
                          {c.assessment && <div><span className="soap-tag soap-a">A</span> {c.assessment}</div>}
                          {c.intervention && <div><span className="soap-tag soap-i">I</span> {c.intervention}</div>}
                          {c.plan && <div><span className="soap-tag soap-p">P</span> {c.plan}</div>}
                        </div>
                      );
                    })()}
                    {record.type === 'narrative' && (
                      <p>{(record.content as NarrativeRecord).content}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
