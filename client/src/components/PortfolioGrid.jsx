import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const coinColors = ['#f7931a', '#9b8cff', '#76e4bf', '#3b82f6', '#387cf5', '#f97316'];

export default function PortfolioGrid({ assets = [], selectedCoin, onSelect, loading }) {
  if (loading && assets.length === 0) {
    return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4].map((item) => <div key={item} className="h-44 animate-pulse rounded-xl border border-white/[0.05] bg-white/[0.02]" />)}</div>;
  }
  if (!assets.length) return <div className="panel rounded-xl p-8 text-center text-sm text-slate-500">Your holdings will appear here when the API is connected.</div>;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {assets.map((asset, index) => {
        const positive = asset.unrealizedPnL >= 0;
        const selected = selectedCoin === asset.coinId;
        return (
          <button key={asset.coinId} onClick={() => onSelect(asset.coinId)} className={`group panel rounded-xl p-4 text-left transition-all hover:-translate-y-0.5 hover:border-white/[0.14] ${selected ? 'border-emerald-400/40 ring-1 ring-emerald-400/15' : ''}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold" style={{ color: coinColors[index % coinColors.length], backgroundColor: `${coinColors[index % coinColors.length]}18` }}>
                  {asset.symbol?.slice(0, 3)}
                </div>
                <div className="min-w-0"><div className="truncate text-sm font-semibold text-slate-100">{asset.name}</div><div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-slate-500">{asset.symbol}</div></div>
              </div>
              <div className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-medium ${positive ? 'bg-emerald-400/[0.09] text-emerald-300' : 'bg-rose-400/[0.09] text-rose-300'}`}>
                {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{asset.unrealizedPnLPct >= 0 ? '+' : ''}{(asset.unrealizedPnLPct || 0).toFixed(2)}%
              </div>
            </div>
            <div className="mt-5 flex items-end justify-between gap-2">
              <div><div className="font-display text-xl font-bold tracking-tight text-white">{money.format(asset.usdValue || 0)}</div><div className="mt-1 text-[10px] text-slate-500">{quantityFormat.format(asset.quantity || 0)} {asset.symbol}</div></div>
              <div className="text-right"><div className="font-mono text-xs text-slate-300">{(asset.currentAllocationPct || 0).toFixed(1)}%</div><div className="mt-1 text-[10px] text-slate-600">allocation</div></div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10px] text-slate-600"><span>Current price</span><span className="font-mono text-slate-400">{money.format(asset.currentPrice || 0)}</span></div>
          </button>
        );
      })}
    </div>
  );
}
