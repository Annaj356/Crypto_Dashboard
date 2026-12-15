import { ArrowDownRight, ArrowUpRight, Bitcoin, BriefcaseBusiness, ChartNoAxesCombined, Wallet } from 'lucide-react';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const compactMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });

function Delta({ value = 0 }) {
  const positive = value >= 0;
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${positive ? 'text-emerald-400' : 'text-rose-400'}`}>
    {positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{money.format(value)}
  </span>;
}

function BenchmarkTile({ label, result }) {
  const performance = result?.portfolioReturnPct ?? 0;
  const outperformance = result?.outperformancePct ?? 0;
  const positive = outperformance >= 0;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>{label} return vs BTC</span><Bitcoin size={14} className="text-amber-300" />
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className={`font-display text-2xl font-bold tracking-tight ${performance >= 0 ? 'text-slate-100' : 'text-rose-300'}`}>{performance.toFixed(2)}%</span>
        <span className={`mb-1 font-mono text-[10px] ${positive ? 'text-emerald-400' : 'text-rose-400'}`}>
          {positive ? '+' : ''}{outperformance.toFixed(2)}% vs BTC
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div className={`h-full rounded-full ${performance >= 0 ? 'bg-emerald-400' : 'bg-rose-400'}`} style={{ width: `${Math.min(Math.abs(performance) * 4, 100)}%` }} />
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, caption, accent = 'text-slate-100', detail }) {
  return (
    <div className="flex min-h-[116px] flex-col justify-between p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500">{label}</span>
        <Icon size={15} className="text-slate-600" />
      </div>
      <div>
        <div className={`mt-3 font-display text-[22px] font-bold tracking-tight sm:text-[26px] ${accent}`}>{value}</div>
        <div className="mt-1 flex min-h-4 items-center gap-2 text-[10px] text-slate-600">
          {detail}{caption}
        </div>
      </div>
    </div>
  );
}

export default function PortfolioSummary({ summary, benchmark, loading }) {
  const netWorth = summary?.totalNetWorth ?? 0;
  const pnl = summary?.totalPnL ?? 0;
  const change = summary?.change24hUsd ?? 0;
  const pnlPct = summary?.totalPnLPct ?? 0;

  return (
    <section className="grid overflow-hidden rounded-xl border border-white/[0.07] bg-[#11161e] sm:grid-cols-2 xl:grid-cols-4">
      <Kpi icon={Wallet} label="Total net worth" value={loading ? '—' : compactMoney.format(netWorth)} caption="Current portfolio value" accent="text-white" />
      <Kpi icon={ChartNoAxesCombined} label="24h portfolio P&L" value={loading ? '—' : money.format(change)} caption="Estimated change over 24 hours" accent={change >= 0 ? 'text-emerald-300' : 'text-rose-300'} detail={<Delta value={change} />} />
      <Kpi icon={BriefcaseBusiness} label="Unrealized P&L" value={loading ? '—' : money.format(pnl)} caption={`${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}% on cost basis`} accent={pnl >= 0 ? 'text-emerald-300' : 'text-rose-300'} />
      <div className="border-t border-white/[0.06] p-4 sm:col-span-2 sm:p-5 xl:border-l xl:border-t-0">
        <div className="grid grid-cols-2 gap-6">
          <BenchmarkTile label="7 day" result={benchmark?.['7D']} />
          <BenchmarkTile label="30 day" result={benchmark?.['30D']} />
        </div>
      </div>
    </section>
  );
}
