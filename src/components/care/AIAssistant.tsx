import { useState, useRef, useEffect } from 'react';
import { AiChatMessage, AiSettings, Resident } from '../../types';

interface Props {
  aiSettings: AiSettings;
  residents: Resident[];
}

export default function AIAssistant({ aiSettings, residents }: Props) {
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: '0',
      role: 'assistant',
      content: 'こんにちは。CareData-AI Connectのアシスタントです。介護記録の作成支援、ケアプランの相談、制度に関する質問などにお答えします。\n\n※ AIの回答は参考情報です。医学的判断や介護に関する最終決定は、必ず専門職が行ってください。',
      timestamp: new Date().toISOString(),
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    if (!aiSettings.apiKey) {
      alert('設定画面でGemini APIキーを設定してください。');
      return;
    }

    const userMessage: AiChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const resident = residents.find(r => r.id === selectedResidentId);
      const systemPrompt = `あなたはCareData-AI Connectの介護支援AIアシスタントです。

重要なルール:
- あなたの回答は参考情報です。医学的判断や診断は行わないでください。
- 介護に関する最終判断は必ず介護職員やケアマネジャーが行います。
- 利用者の個人情報は最小限に扱い、プライバシーに配慮してください。

対応可能な相談:
- 介護記録の書き方（SOAP、F-SOAIP形式）
- ケアプラン作成のアドバイス
- 介護保険制度・加算に関する質問
- LIFE提出データに関する質問
- 介護技術に関する一般的な質問

${resident ? `対象利用者情報:
- 要介護度: ${resident.careLevel}
- 障害高齢者自立度: ${resident.adlIndependenceLevel || '不明'}
- 認知症自立度: ${resident.dementiaIndependenceLevel || '不明'}` : ''}`;

      const chatHistory = messages.slice(-10).map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.model}:generateContent?key=${aiSettings.apiKey}`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...chatHistory,
            { role: 'user', parts: [{ text: input }] },
          ],
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
        }),
      });
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'エラーが発生しました。';

      const assistantMessage: AiChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: text,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      console.error('AI chat error:', err);
      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'エラーが発生しました。APIキーとネットワーク接続を確認してください。',
        timestamp: new Date().toISOString(),
      }]);
    }
    setLoading(false);
  };

  const quickPrompts = [
    'SOAP形式の介護記録の書き方を教えてください',
    '科学的介護推進体制加算の算定要件は？',
    '生産性向上推進体制加算の概要を教えてください',
    'Barthel Indexの評価方法を教えてください',
    'ケアプラン第2表の書き方のコツは？',
  ];

  return (
    <div className="ai-assistant-page">
      <div className="page-header">
        <h2>AIアシスタント</h2>
        <p className="text-small text-muted">Gemini {aiSettings.model?.replace('gemini-', '') || '2.5 Flash'} / 回答は参考情報です</p>
      </div>

      <div className="ai-chat-container">
        <div className="ai-chat-sidebar">
          <div className="form-group">
            <label>対象利用者（任意）</label>
            <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)}>
              <option value="">なし</option>
              {residents.map(r => (
                <option key={r.id} value={r.id}>{r.name}（{r.careLevel}）</option>
              ))}
            </select>
          </div>
          <h4>よくある質問</h4>
          <div className="quick-prompts">
            {quickPrompts.map((prompt, i) => (
              <button key={i} className="quick-prompt-btn" onClick={() => setInput(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="ai-chat-main">
          <div className="ai-chat-messages">
            {messages.map(msg => (
              <div key={msg.id} className={`chat-message chat-${msg.role}`}>
                <div className="chat-avatar">
                  {msg.role === 'user' ? 'U' : 'AI'}
                </div>
                <div className="chat-content">
                  <div className="chat-text">{msg.content}</div>
                  <div className="chat-time">
                    {new Date(msg.timestamp).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="chat-message chat-assistant">
                <div className="chat-avatar">AI</div>
                <div className="chat-content">
                  <div className="chat-text chat-loading">考え中...</div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="ai-chat-input">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="質問を入力してください（Shift+Enterで改行）"
              rows={2}
              disabled={loading}
            />
            <button className="btn btn-primary" onClick={handleSend} disabled={loading || !input.trim()}>
              送信
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
