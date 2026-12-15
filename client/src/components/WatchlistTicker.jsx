import { ArrowDownRight, ArrowUpRight, Radio } from 'lucide-react';

function formatPrice(value) {
  if (value == null) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: value < 1 ? 5 : 2,
  }).format(value);
}

export default function WatchlistTicker({ items = [], loading = false }) {
  const loopItems = items.length > 0 ? [...items, ...items] : [];

  return (
    <div className="flex h-12 items-center overflow-hidden border-b border-white/[0.06] bg-[#0c1016]">
      <div className="z-10 flex h-full shrink-0 items-center gap-2 border-r border-white/[0.07] bg-[#0c1016] px-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 sm:px-6">
        <Radio size={13} className="text-emerald-400" /> <span className="hidden sm:inline">Market</span> live
      </div>
      <div className="min-w-0 flex-1 overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="px-5 font-mono text-[11px] text-slate-600">Connecting to market feed…</div>
        ) : items.length === 0 ? (
          <div className="px-5 font-mono text-[11px] text-slate-600">Market feed unavailable</div>
        ) : (
          <div className="ticker-track flex w-max items-center">
            {loopItems.map((coin, index) => {
              const positive = Number(coin.priceChange24h) >= 0;
              return (
                <div key={`${coin.coinId}-${index}`} className="flex h-12 items-center gap-2.5 border-r border-white/[0.05] px-5">
                  <span className="text-[11px] font-bold tracking-wide text-slate-200">{coin.symbol}</span>
                  <span className="font-mono text-[11px] text-slate-400">{formatPrice(coin.currentPrice)}</span>
                  <span className={`inline-flex items-center gap-0.5 font-mono text-[10px] ${positive ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {Math.abs(Number(coin.priceChange24h || 0)).toFixed(2)}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
