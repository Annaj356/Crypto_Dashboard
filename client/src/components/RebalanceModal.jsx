import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, LoaderCircle, X } from 'lucide-react';
import api, { getApiError } from '../api/client';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });

export default function RebalanceModal({ open, onClose, assets = [] }) {
  const [targets, setTargets] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const targetSum = useMemo(() => Object.values(targets).reduce((sum, value) => sum + (value === '' ? 0 : Number(value) || 0), 0), [targets]);

  useEffect(() => {
    if (open) {
      setTargets(Object.fromEntries(assets.map((asset) => [asset.symbol, String(asset.currentAllocationPct ?? 0)])));
      setResult(null);
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape' && !loading) onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const targetMap = Object.fromEntries(Object.entries(targets).map(([symbol, value]) => [symbol, Number(value || 0)]));
      const response = await api.post('/rebalance', { targets: targetMap });
      setResult(response.data);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="rebalance-title" className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-[#10151d] shadow-2xl sm:rounded-2xl">
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div><p className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-400">Portfolio tools / simulation</p><h2 id="rebalance-title" className="mt-1 font-display text-lg font-bold text-white">Simulate rebalance</h2></div>
          <button onClick={onClose} aria-label="Close rebalance dialog" className="rounded-lg p-2 text-slate-500 hover:bg-white/[0.06] hover:text-white"><X size={17} /></button>
        </header>
        <div className="scrollbar-thin overflow-y-auto p-5 sm:p-6">
          <p className="mb-5 max-w-xl text-xs leading-5 text-slate-500">Set a target percentage for each holding. The server calculates suggested orders using current portfolio values and cached market prices. No trades will be placed.</p>
          {!result ? (
            <form onSubmit={submit}>
              <div className="overflow-hidden rounded-lg border border-white/[0.07]">
                <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2 bg-white/[0.03] px-3 py-2.5 text-[9px] font-semibold uppercase tracking-widest text-slate-600 sm:px-4"><span>Asset</span><span className="text-right">Current</span><span className="text-right">Target %</span></div>
                {assets.map((asset) => (
                  <div key={asset.coinId} className="grid grid-cols-[1.2fr_1fr_1fr] items-center gap-2 border-t border-white/[0.05] px-3 py-2.5 sm:px-4">
                    <div className="min-w-0"><div className="truncate text-xs font-semibold text-slate-200">{asset.name}</div><div className="mt-0.5 font-mono text-[9px] text-slate-600">{asset.symbol}</div></div>
                    <div className="text-right font-mono text-[11px] text-slate-400">{(asset.currentAllocationPct || 0).toFixed(2)}%</div>
                    <label className="relative ml-auto w-[92px] sm:w-28"><input aria-label={`${asset.symbol} target percentage`} type="number" min="0" max="100" step="0.01" value={targets[asset.symbol] ?? ''} onChange={(event) => setTargets((current) => ({ ...current, [asset.symbol]: event.target.value }))} className="w-full rounded-md border border-white/[0.09] bg-[#0a0e14] px-2.5 py-2 pr-7 text-right font-mono text-xs text-white outline-none focus:border-emerald-400/50" /><span className="absolute right-2.5 top-2 font-mono text-xs text-slate-600">%</span></label>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500">Target total <span className={`ml-1 font-mono font-semibold ${Math.abs(targetSum - 100) <= 0.01 ? 'text-emerald-400' : 'text-amber-300'}`}>{targetSum.toFixed(2)}%</span><span className="ml-2 text-[10px] text-slate-600">(must equal 100%)</span></div>
                <button type="submit" disabled={loading || Math.abs(targetSum - 100) > 0.01} className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2.5 text-xs font-bold text-[#06110d] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">
                  {loading ? <LoaderCircle size={14} className="animate-spin" /> : null} {loading ? 'Calculating…' : 'Calculate simulation'}
                </button>
              </div>
              {error && <p role="alert" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-xs text-rose-300">{error}</p>}
            </form>
          ) : (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Suggested adjustments</h3><p className="mt-1 text-[10px] text-slate-500">Portfolio value {money.format(result.totalNetWorth)}</p></div><button onClick={() => setResult(null)} className="rounded-md border border-white/[0.1] px-3 py-2 text-[10px] font-semibold text-slate-400 hover:text-white">Edit targets</button></div>
              <div className="space-y-2">
                {result.assets.map((asset) => {
                  const active = asset.action !== 'HOLD';
                  const buying = asset.action === 'BUY';
                  return (
                    <div key={asset.coinId} className={`rounded-lg border p-3 ${active ? 'border-yellow-400 bg-yellow-100 dark:border-yellow-600 dark:bg-yellow-950/30' : 'border-white/[0.07] bg-white/[0.02]'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><span className={`text-xs font-bold ${active ? 'text-yellow-950 dark:text-yellow-100' : 'text-slate-200'}`}>{asset.symbol}</span><span className={`ml-2 text-[10px] ${active ? 'text-yellow-800 dark:text-yellow-200/70' : 'text-slate-600'}`}>{asset.currentPct.toFixed(2)}% → {asset.targetPct.toFixed(2)}%</span></div>
                        <span className={`inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[9px] font-bold ${active ? 'bg-yellow-300/60 text-yellow-950 dark:bg-yellow-400/15 dark:text-yellow-200' : 'bg-white/[0.05] text-slate-500'}`}>{buying ? <ArrowUpRight size={12} /> : asset.action === 'SELL' ? <ArrowDownRight size={12} /> : <Check size={12} />}{asset.action}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[9px]"><div><div className="text-slate-500">Order value</div><div className={`mt-1 font-mono text-[11px] ${active ? 'text-yellow-950 dark:text-yellow-100' : 'text-slate-300'}`}>{asset.deltaUsd > 0 ? '+' : ''}{money.format(asset.deltaUsd)}</div></div><div><div className="text-slate-500">Token change</div><div className={`mt-1 font-mono text-[11px] ${active ? 'text-yellow-950 dark:text-yellow-100' : 'text-slate-300'}`}>{asset.tokenDelta > 0 ? '+' : ''}{quantity.format(asset.tokenDelta)}</div></div><div><div className="text-slate-500">New balance</div><div className={`mt-1 font-mono text-[11px] ${active ? 'text-yellow-950 dark:text-yellow-100' : 'text-slate-300'}`}>{quantity.format(asset.simulatedQuantity)} {asset.symbol}</div></div></div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.04] p-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Simulated post-trade balances</h4>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">{result.simulatedBalances.map((balance) => <div key={balance.coinId} className="flex items-center justify-between text-[10px]"><span className="text-slate-400">{balance.name} <span className="font-mono text-slate-600">{quantity.format(balance.quantity)} {balance.symbol}</span></span><span className="font-mono text-slate-300">{money.format(balance.usdValue)}</span></div>)}</div>
              </div>
              <button onClick={onClose} className="mt-5 w-full rounded-lg border border-white/[0.1] py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.04]">Done</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
