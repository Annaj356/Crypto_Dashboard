import { useEffect, useMemo, useRef, useState } from 'react';
import { CandlestickSeries, ColorType, createChart } from 'lightweight-charts';
import { Activity, ChevronDown, LoaderCircle } from 'lucide-react';
import api, { getApiError } from '../api/client';

const INTERVALS = ['1H', '24H', '1W', '1M'];
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export default function CandlestickChart({ assets = [], selectedCoin, onSelectCoin }) {
  const chartContainer = useRef(null);
  const [interval, setInterval] = useState('24H');
  const [candles, setCandles] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const selectedAsset = useMemo(() => assets.find((asset) => asset.coinId === selectedCoin) || assets[0], [assets, selectedCoin]);

  useEffect(() => {
    if (!selectedAsset?.coinId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get(`/candles/${encodeURIComponent(selectedAsset.coinId)}`, { params: { interval } })
      .then(({ data }) => { if (!cancelled) setCandles(data); })
      .catch((requestError) => { if (!cancelled) { setCandles([]); setError(getApiError(requestError)); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedAsset?.coinId, interval]);

  useEffect(() => {
    if (!chartContainer.current || candles.length === 0) return undefined;
    const chart = createChart(chartContainer.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: '#11161e' }, textColor: '#778294', fontFamily: 'DM Mono, monospace', fontSize: 10 },
      grid: { vertLines: { color: '#ffffff08' }, horzLines: { color: '#ffffff08' } },
      rightPriceScale: { borderColor: '#ffffff10', textColor: '#697586' },
      timeScale: { borderColor: '#ffffff10', timeVisible: interval === '1H' || interval === '24H', secondsVisible: false, rightOffset: 3 },
      crosshair: { vertLine: { color: '#63758a55', labelBackgroundColor: '#222b38' }, horzLine: { color: '#63758a55', labelBackgroundColor: '#222b38' } },
      localization: { priceFormatter: (price) => money.format(price) },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#36d6a0', downColor: '#f16f78', borderUpColor: '#36d6a0', borderDownColor: '#f16f78', wickUpColor: '#36d6a0', wickDownColor: '#f16f78',
    });
    const chartData = candles.map((candle) => ({
      ...candle,
      time: Math.floor(new Date(candle.time).getTime() / 1000),
    })).filter((candle) => Number.isFinite(candle.time)).sort((a, b) => a.time - b.time);
    series.setData(chartData);
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [candles, interval]);

  return (
    <section className="panel overflow-hidden rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-400/[0.11] text-indigo-300"><Activity size={16} /></div>
          <div><h2 className="text-xs font-semibold text-slate-200">Price action</h2><p className="mt-0.5 text-[10px] text-slate-600">OHLC market history</p></div>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:flex-none">
            <select value={selectedAsset?.coinId || ''} onChange={(event) => onSelectCoin(event.target.value)} className="h-8 w-full appearance-none rounded-md border border-white/[0.08] bg-[#0c1016] pl-3 pr-8 text-xs text-slate-300 outline-none focus:border-emerald-400/40 sm:w-36">
              {assets.map((asset) => <option key={asset.coinId} value={asset.coinId}>{asset.symbol} · {asset.name}</option>)}
            </select><ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-2.5 text-slate-500" />
          </label>
          <div className="flex shrink-0 rounded-md border border-white/[0.07] bg-[#0b0f15] p-0.5">
            {INTERVALS.map((item) => <button key={item} onClick={() => setInterval(item)} className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${interval === item ? 'bg-white/[0.1] text-white' : 'text-slate-500 hover:text-slate-300'}`}>{item}</button>)}
          </div>
        </div>
      </div>
      <div className="relative h-[290px] sm:h-[330px]">
        <div ref={chartContainer} className="absolute inset-0" />
        {loading && <div className="absolute inset-0 flex items-center justify-center bg-[#11161e]/75 text-xs text-slate-400"><LoaderCircle size={15} className="mr-2 animate-spin" /> Loading candles</div>}
        {!loading && error && <div className="absolute inset-0 flex items-center justify-center px-5 text-center text-xs text-rose-300">{error}</div>}
        {!loading && !error && candles.length === 0 && <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">Select a holding to load market history.</div>}
      </div>
      <div className="flex items-center justify-between border-t border-white/[0.05] px-4 py-2 text-[9px] text-slate-600 sm:px-5"><span>Data supplied by CoinGecko</span><a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noreferrer" className="hover:text-slate-400">Charts by TradingView</a></div>
    </section>
  );
}
