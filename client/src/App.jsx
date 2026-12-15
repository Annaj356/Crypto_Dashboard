import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Bot, CircleHelp, Command, LayoutDashboard, LifeBuoy, RefreshCw, ShieldCheck, Sparkles, Wallet, WandSparkles } from 'lucide-react';
import api, { getApiError } from './api/client';
import WatchlistTicker from './components/WatchlistTicker';
import PortfolioSummary from './components/PortfolioSummary';
import PortfolioGrid from './components/PortfolioGrid';
import CandlestickChart from './components/CandlestickChart';
import RebalanceModal from './components/RebalanceModal';
import CopilotDrawer from './components/CopilotDrawer';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

function NavLink({ icon: Icon, label, href, active }) {
  return <a href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${active ? 'bg-emerald-400/[0.1] text-emerald-300' : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-200'}`}><Icon size={15} />{label}</a>;
}

function App() {
  const [watchlist, setWatchlist] = useState([]);
  const [portfolio, setPortfolio] = useState(null);
  const [benchmark, setBenchmark] = useState(null);
  const [selectedCoin, setSelectedCoin] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiStatus, setApiStatus] = useState('connecting');
  const [error, setError] = useState('');
  const [rebalanceOpen, setRebalanceOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');

  const refreshDashboard = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    const results = await Promise.allSettled([
      api.get('/watchlist'), api.get('/portfolio'), api.get('/benchmark'), api.get('/health'),
    ]);
    const [watchlistResult, portfolioResult, benchmarkResult, healthResult] = results;
    if (watchlistResult.status === 'fulfilled') setWatchlist(watchlistResult.value.data);
    if (portfolioResult.status === 'fulfilled') {
      const nextPortfolio = portfolioResult.value.data;
      setPortfolio(nextPortfolio);
      setSelectedCoin((current) => nextPortfolio.assets.some((asset) => asset.coinId === current) ? current : nextPortfolio.assets[0]?.coinId || '');
    }
    if (benchmarkResult.status === 'fulfilled') setBenchmark(benchmarkResult.value.data);
    if (healthResult.status === 'fulfilled' && healthResult.value.data.status === 'ok') setApiStatus(healthResult.value.data.database === 'connected' ? 'online' : 'database');
    else setApiStatus('offline');

    const failures = results.filter((result) => result.status === 'rejected');
    setError(failures.length === results.length ? getApiError(failures[0].reason) : 'Some dashboard data could not be refreshed.');
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    refreshDashboard();
    const timer = window.setInterval(() => refreshDashboard(true), 60_000);
    return () => window.clearInterval(timer);
  }, [refreshDashboard]);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: '-15% 0px -70% 0px' });
    ['overview', 'holdings', 'market'].forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  const assets = portfolio?.assets || [];
  const statusText = apiStatus === 'online' ? 'API connected' : apiStatus === 'database' ? 'DB reconnecting' : apiStatus === 'offline' ? 'API offline' : 'Connecting';
  const statusColor = apiStatus === 'online' ? 'bg-emerald-400' : apiStatus === 'database' ? 'bg-amber-300' : 'bg-rose-400';

  return (
    <div className="min-h-screen bg-[#090c12] text-slate-200">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[232px] flex-col border-r border-white/[0.06] bg-[#0c1016] px-4 py-5 lg:flex">
        <a href="#overview" className="flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-300 to-teal-500 text-[#07110d] shadow-lg shadow-emerald-500/10"><Command size={18} strokeWidth={2.5} /></div>
          <div><div className="font-display text-[13px] font-extrabold tracking-tight text-white">NORTHSTAR</div><div className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-slate-600">Crypto portfolio</div></div>
        </a>
        <div className="mt-10 px-3 text-[9px] font-bold uppercase tracking-[0.18em] text-slate-700">Workspace</div>
        <nav className="mt-2 space-y-1">
          <NavLink icon={LayoutDashboard} label="Overview" href="#overview" active={activeSection === 'overview'} />
          <NavLink icon={Wallet} label="Holdings" href="#holdings" active={activeSection === 'holdings'} />
          <NavLink icon={Activity} label="Market chart" href="#market" active={activeSection === 'market'} />
        </nav>
        <div className="mt-auto">
          <div className="mb-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400"><ShieldCheck size={13} className="text-emerald-400" /> API status</div>
            <div className="mt-2 flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${statusColor} ${apiStatus === 'online' ? 'shadow-[0_0_8px_#34d399]' : ''}`} /><span className="text-[10px] text-slate-500">{statusText}</span></div>
          </div>
          <button onClick={() => setCopilotOpen(true)} className="group flex w-full items-center gap-3 rounded-xl border border-violet-300/15 bg-gradient-to-r from-violet-400/[0.09] to-indigo-400/[0.04] p-3 text-left hover:border-violet-300/30"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-400/10 text-violet-300"><WandSparkles size={15} /></div><div><div className="text-[11px] font-semibold text-slate-200">Ask copilot</div><div className="mt-0.5 text-[9px] text-slate-600">Portfolio insights</div></div><Sparkles size={13} className="ml-auto text-violet-300/60 transition group-hover:text-violet-200" /></button>
          <div className="mt-4 flex items-center gap-2 px-2 text-[9px] text-slate-700"><LifeBuoy size={12} /> Simulation only · No exchange access</div>
        </div>
      </aside>

      <div className="lg:pl-[232px]">
        <WatchlistTicker items={watchlist} loading={loading} />
        <header className="sticky top-0 z-10 border-b border-white/[0.06] bg-[#090c12]/90 backdrop-blur-xl">
          <div className="mx-auto flex h-[66px] max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-6 xl:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-300 to-teal-500 text-[#07110d] lg:hidden"><Command size={16} /></div>
              <div><div className="font-display text-sm font-bold text-white">Portfolio overview</div><div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-600"><span className={`h-1.5 w-1.5 rounded-full ${statusColor}`} />{statusText}</div></div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => refreshDashboard(true)} aria-label="Refresh dashboard" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.07] text-slate-500 transition hover:border-white/[0.14] hover:text-white"><RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /></button>
              <button onClick={() => setCopilotOpen(true)} className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.08] px-3 text-[11px] font-semibold text-slate-300 transition hover:bg-white/[0.05]"><Bot size={15} className="text-violet-300" /><span className="hidden sm:inline">Copilot</span></button>
              <button onClick={() => setRebalanceOpen(true)} className="flex h-9 items-center gap-2 rounded-lg bg-emerald-400 px-3 text-[11px] font-bold text-[#06110d] shadow-lg shadow-emerald-500/[0.08] transition hover:bg-emerald-300 sm:px-4"><span className="hidden sm:inline">Simulate Rebalance</span><span className="sm:hidden">Rebalance</span><ArrowUpRight size={14} /></button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 pb-12 pt-7 sm:px-6 sm:pt-9 xl:px-9">
          <section id="overview" className="relative scroll-mt-24 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0d1219] px-5 py-6 sm:px-7 sm:py-8">
            <div className="subtle-grid pointer-events-none absolute inset-0 opacity-50" />
            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div><div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/[0.05] px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-emerald-300"><span className="h-1 w-1 rounded-full bg-emerald-300" /> Portfolio analytics</div><h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-[32px]">Your crypto, <span className="text-slate-500">in focus.</span></h1><p className="mt-2 max-w-lg text-xs leading-5 text-slate-500">A clear view of your holdings, performance, and market exposure.</p></div>
              <div className="flex items-center gap-2 text-[10px] text-slate-600"><RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} /> Updates every 60 seconds</div>
            </div>
          </section>

          {error && <div role="status" className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-amber-300/15 bg-amber-300/[0.05] px-3.5 py-2.5 text-[10px] text-amber-100/80"><span className="flex items-center gap-2"><CircleHelp size={13} className="shrink-0 text-amber-300" />{error}</span><button onClick={() => refreshDashboard(true)} className="shrink-0 font-semibold text-amber-200 hover:text-white">Retry</button></div>}

          <section className="mt-5"><PortfolioSummary summary={portfolio?.summary} benchmark={benchmark} loading={loading} /></section>

          <section id="holdings" className="scroll-mt-24 pt-8">
            <div className="mb-3.5 flex items-end justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="font-display text-sm font-bold text-white">Your holdings</h2><span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-slate-500">{assets.length}</span></div><p className="mt-1 text-[10px] text-slate-600">Current valuation and portfolio weight</p></div><div className="hidden items-center gap-1.5 text-[9px] text-slate-600 sm:flex"><ArrowUpRight size={11} className="text-emerald-400" /> Select an asset to view its chart</div></div>
            <PortfolioGrid assets={assets} selectedCoin={selectedCoin} onSelect={setSelectedCoin} loading={loading} />
          </section>

          <section id="market" className="grid scroll-mt-24 gap-4 pt-8 xl:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.8fr)]">
            <CandlestickChart assets={assets} selectedCoin={selectedCoin} onSelectCoin={setSelectedCoin} />
            <aside className="panel rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between"><div><h2 className="text-xs font-semibold text-slate-200">Allocation mix</h2><p className="mt-1 text-[10px] text-slate-600">Share of current portfolio</p></div><Activity size={15} className="text-slate-600" /></div>
              <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-white/[0.05]">{assets.map((asset, index) => <div key={asset.coinId} style={{ width: `${asset.currentAllocationPct || 0}%`, backgroundColor: ['#34d399', '#a78bfa', '#38bdf8', '#fbbf24', '#fb7185', '#60a5fa'][index % 6] }} />)}</div>
              <div className="mt-5 space-y-3">{assets.map((asset, index) => <div key={asset.coinId} className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2.5"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: ['#34d399', '#a78bfa', '#38bdf8', '#fbbf24', '#fb7185', '#60a5fa'][index % 6] }} /><span className="truncate text-[10px] text-slate-400">{asset.name}</span></div><div className="flex shrink-0 items-center gap-3"><span className="font-mono text-[10px] text-slate-600">{number.format(asset.quantity)} {asset.symbol}</span><span className="w-12 text-right font-mono text-[10px] text-slate-300">{(asset.currentAllocationPct || 0).toFixed(1)}%</span></div></div>)}</div>
              {assets.length === 0 && <div className="py-12 text-center text-[10px] text-slate-600">No allocation data yet.</div>}
            </aside>
          </section>

          <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/[0.05] pt-4 text-[9px] text-slate-700 sm:flex-row"><span>Market data and values are indicative. This dashboard does not place trades.</span><span>Built for informed portfolio tracking</span></footer>
        </main>
      </div>

      <RebalanceModal open={rebalanceOpen} onClose={() => setRebalanceOpen(false)} assets={assets} />
      <CopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} assets={assets} />
    </div>
  );
}

export default App;
