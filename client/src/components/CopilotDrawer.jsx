import { useEffect, useRef, useState } from 'react';
import { Bell, Bot, ChevronDown, LoaderCircle, MessageCircle, Plus, Send, Sparkles, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../api/client';

const initialMessage = { role: 'assistant', content: 'I can help you understand your holdings, explore allocation changes, or run a simple price stress test. What would you like to know?' };
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export default function CopilotDrawer({ open, onClose, assets = [] }) {
  const [tab, setTab] = useState('copilot');
  const [messages, setMessages] = useState([initialMessage]);
  const [message, setMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertError, setAlertError] = useState('');
  const [savingAlert, setSavingAlert] = useState(false);
  const [newAlert, setNewAlert] = useState({ coinId: '', ruleType: 'PRICE_ABOVE', threshold: '' });
  const messageEnd = useRef(null);

  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, chatLoading, tab]);
  useEffect(() => {
    if (!open || tab !== 'alerts') return undefined;
    let cancelled = false;
    setAlertsLoading(true);
    setAlertError('');
    api.get('/alerts')
      .then(({ data }) => { if (!cancelled) setAlerts(data); })
      .catch((error) => { if (!cancelled) setAlertError(getApiError(error)); })
      .finally(() => { if (!cancelled) setAlertsLoading(false); });
    return () => { cancelled = true; };
  }, [open, tab]);

  useEffect(() => {
    if (!newAlert.coinId && assets.length) setNewAlert((current) => ({ ...current, coinId: assets[0].coinId }));
  }, [assets, newAlert.coinId]);

  async function sendMessage(event) {
    event.preventDefault();
    const question = message.trim();
    if (!question || chatLoading) return;
    setMessage('');
    setChatError('');
    setMessages((current) => [...current, { role: 'user', content: question }]);
    setChatLoading(true);
    try {
      const { data } = await api.post('/copilot', { message: question });
      setMessages((current) => [...current, { role: 'assistant', content: data.answer, source: data.source }]);
    } catch (error) {
      setChatError(getApiError(error));
      setMessages((current) => [...current, { role: 'assistant', content: 'I could not reach the portfolio assistant. Check that the API is running, then try again.' }]);
    } finally {
      setChatLoading(false);
    }
  }

  async function createAlert(event) {
    event.preventDefault();
    setAlertError('');
    const threshold = Number(newAlert.threshold);
    if (!newAlert.coinId || newAlert.threshold === '' || !Number.isFinite(threshold)) {
      setAlertError('Choose an asset and enter a numeric threshold.');
      return;
    }
    setSavingAlert(true);
    try {
      const { data } = await api.post('/alerts', { ...newAlert, threshold });
      setAlerts((current) => [data, ...current]);
      setNewAlert((current) => ({ ...current, threshold: '' }));
    } catch (error) {
      setAlertError(getApiError(error));
    } finally {
      setSavingAlert(false);
    }
  }

  async function deleteAlert(id) {
    setAlertError('');
    try {
      await api.delete(`/alerts/${id}`);
      setAlerts((current) => current.filter((alert) => alert._id !== id));
    } catch (error) {
      setAlertError(getApiError(error));
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label="Copilot and smart alerts" className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-white/[0.08] bg-[#0e131b] shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-400/[0.12] text-violet-300"><Sparkles size={17} /></div><div><div className="font-display text-sm font-bold text-white">Portfolio copilot</div><div className="mt-0.5 text-[10px] text-slate-600">Your portfolio, in plain language</div></div></div>
          <button onClick={onClose} aria-label="Close copilot" className="rounded-lg p-2 text-slate-500 hover:bg-white/[0.06] hover:text-white"><X size={17} /></button>
        </header>
        <div className="grid grid-cols-2 gap-1 border-b border-white/[0.06] p-2">
          <button onClick={() => setTab('copilot')} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold ${tab === 'copilot' ? 'bg-white/[0.07] text-white' : 'text-slate-500 hover:text-slate-300'}`}><MessageCircle size={14} /> Copilot</button>
          <button onClick={() => setTab('alerts')} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold ${tab === 'alerts' ? 'bg-white/[0.07] text-white' : 'text-slate-500 hover:text-slate-300'}`}><Bell size={14} /> Smart alerts <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-slate-400">{alerts.length}</span></button>
        </div>

        {tab === 'copilot' ? (
          <>
            <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {messages.map((item, index) => (
                <div key={`${item.role}-${index}`} className={`flex gap-2.5 ${item.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  {item.role === 'assistant' && <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-400/[0.1] text-violet-300"><Bot size={14} /></div>}
                  <div className={`max-w-[86%] rounded-2xl px-3.5 py-3 text-xs leading-5 ${item.role === 'user' ? 'rounded-tr-sm bg-emerald-400/[0.13] text-emerald-50' : 'rounded-tl-sm border border-white/[0.06] bg-[#151b25] text-slate-300'}`}>
                    <p className="whitespace-pre-wrap">{item.content}</p>
                    {item.source === 'deterministic' && <span className="mt-2 block text-[9px] text-slate-600">Portfolio data answer</span>}
                  </div>
                </div>
              ))}
              {chatLoading && <div className="flex items-center gap-2.5 text-xs text-slate-500"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-400/[0.1] text-violet-300"><Bot size={14} /></div><span className="inline-flex items-center gap-2"><LoaderCircle size={12} className="animate-spin" /> Reviewing your portfolio…</span></div>}
              <div ref={messageEnd} />
            </div>
            {chatError && <div role="alert" className="mx-4 mb-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-300">{chatError}</div>}
            <div className="border-t border-white/[0.07] p-4">
              <div className="mb-2 flex flex-wrap gap-1.5">{['What is my largest holding?', 'What if ETH drops 20%?'].map((suggestion) => <button key={suggestion} onClick={() => setMessage(suggestion)} className="rounded-full border border-white/[0.08] px-2.5 py-1.5 text-[9px] text-slate-500 hover:border-violet-300/30 hover:text-violet-200">{suggestion}</button>)}</div>
              <form onSubmit={sendMessage} className="flex items-end gap-2 rounded-xl border border-white/[0.1] bg-[#090d13] p-2 focus-within:border-violet-300/35">
                <textarea rows="1" value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit(); } }} placeholder="Ask about your portfolio…" className="max-h-28 min-h-9 flex-1 resize-y bg-transparent px-2 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-700" />
                <button type="submit" disabled={!message.trim() || chatLoading} aria-label="Send message" className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-400 text-[#130d22] transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-30"><Send size={14} /></button>
              </form>
              <p className="mt-2 text-center text-[9px] text-slate-700">Portfolio answers are informational estimates.</p>
            </div>
          </>
        ) : (
          <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
            <section>
              <div className="mb-3 flex items-start justify-between"><div><h2 className="text-xs font-semibold text-slate-200">Create a smart alert</h2><p className="mt-1 text-[10px] leading-4 text-slate-600">The server checks rules during each market refresh.</p></div><Bell size={15} className="text-amber-300" /></div>
              <form onSubmit={createAlert} className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <label className="block text-[10px] text-slate-500">Asset<span className="relative mt-1.5 block"><select value={newAlert.coinId} onChange={(event) => setNewAlert((current) => ({ ...current, coinId: event.target.value }))} className="h-9 w-full appearance-none rounded-lg border border-white/[0.08] bg-[#0b0f15] px-3 pr-8 text-xs text-slate-300 outline-none focus:border-amber-300/30">{assets.map((asset) => <option key={asset.coinId} value={asset.coinId}>{asset.name} ({asset.symbol})</option>)}</select><ChevronDown size={13} className="pointer-events-none absolute right-3 top-3 text-slate-600" /></span></label>
                <label className="block text-[10px] text-slate-500">Rule type<span className="relative mt-1.5 block"><select value={newAlert.ruleType} onChange={(event) => setNewAlert((current) => ({ ...current, ruleType: event.target.value }))} className="h-9 w-full appearance-none rounded-lg border border-white/[0.08] bg-[#0b0f15] px-3 pr-8 text-xs text-slate-300 outline-none focus:border-amber-300/30"><option value="PRICE_ABOVE">Price rises above</option><option value="DRIFT_PCT">Allocation drift exceeds</option></select><ChevronDown size={13} className="pointer-events-none absolute right-3 top-3 text-slate-600" /></span></label>
                <label className="block text-[10px] text-slate-500">Threshold<span className="relative mt-1.5 block"><input type="number" min="0" step="any" value={newAlert.threshold} onChange={(event) => setNewAlert((current) => ({ ...current, threshold: event.target.value }))} placeholder={newAlert.ruleType === 'PRICE_ABOVE' ? 'Price in USD' : 'Allocation drift in %'} className="h-9 w-full rounded-lg border border-white/[0.08] bg-[#0b0f15] px-3 text-xs text-slate-300 outline-none placeholder:text-slate-700 focus:border-amber-300/30" /></span></label>
                <button type="submit" disabled={savingAlert || assets.length === 0} className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-amber-300 text-[11px] font-bold text-[#171207] hover:bg-amber-200 disabled:opacity-40">{savingAlert ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />} Add alert</button>
              </form>
            </section>
            {alertError && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-[10px] text-rose-300">{alertError}</p>}
            <section>
              <div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-semibold text-slate-200">Your alerts</h2><span className="font-mono text-[10px] text-slate-600">{alerts.length} rules</span></div>
              {alertsLoading ? <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-600"><LoaderCircle size={14} className="animate-spin" /> Loading alerts</div> : alerts.length === 0 ? <div className="rounded-xl border border-dashed border-white/[0.09] px-4 py-8 text-center text-[11px] text-slate-600">No alert rules yet. Add one above to get started.</div> : (
                <div className="space-y-2">{alerts.map((alert) => {
                  const asset = assets.find((item) => item.coinId === alert.coinId);
                  return <div key={alert._id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                    <div className="min-w-0"><div className="flex items-center gap-2"><span className="truncate text-xs font-semibold text-slate-200">{asset?.symbol || alert.coinId}</span><span className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide ${alert.triggered ? 'bg-emerald-400/[0.1] text-emerald-300' : 'bg-amber-300/[0.1] text-amber-200'}`}>{alert.triggered ? 'Triggered' : 'Active'}</span></div><div className="mt-1.5 text-[10px] text-slate-500">{alert.ruleType === 'PRICE_ABOVE' ? `Price above ${money.format(alert.threshold)}` : `Allocation drift ≥ ${alert.threshold}%`}</div></div>
                    <button onClick={() => deleteAlert(alert._id)} aria-label="Delete alert" className="rounded-lg p-2 text-slate-600 hover:bg-rose-400/[0.08] hover:text-rose-300"><Trash2 size={14} /></button>
                  </div>;
                })}</div>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
