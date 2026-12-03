import { useMemo, useState } from 'react';
import {
  BarChart3,
  BellPlus,
  Camera,
  Check,
  ChevronDown,
  Crosshair,
  Eraser,
  Maximize2,
  Minimize2,
  MousePointer2,
  MoveHorizontal,
  MoveVertical,
  SlidersHorizontal,
  Square,
  Star,
  StarOff,
  Tag,
  TrendingUp,
  Type,
  Wand2,
} from 'lucide-react';
import { ChartCanvas, type ChartHandle } from '../../charts/ChartCanvas';
import { DrawingOverlay } from '../../charts/DrawingOverlay';
import { IndicatorModal } from './IndicatorModal';
import { AlertDialog } from '../alerts/AlertDialog';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { useDrawingStore, useChartViewStore, useIndicatorStore } from '../../stores/chartStore';
import { useWatchlistStore } from '../../stores/watchlistStore';
import { useCandles, mergeLiveCandle } from '../../hooks/useCandles';
import { CHART_TYPES, metaFor, TIMEFRAMES } from '../../lib/catalog';
import { cn, downloadBlob, formatCompact, formatPercent, formatPrice, formatSigned } from '../../lib/utils';
import { Badge, ChangePill, SourceBadge } from '../ui/Bits';
import { IconButton } from '../ui/Button';

const CHART_ICONS: Record<string, React.ReactNode> = {
  candles: <BarChart3 size={13} />,
  hollow: <Square size={12} />,
  bars: <BarChart3 size={13} />,
  line: <TrendingUp size={13} />,
  area: <TrendingUp size={13} />,
  baseline: <TrendingUp size={13} />,
};

const DRAW_TOOLS = [
  { id: 'select', label: 'Cursor', icon: MousePointer2 },
  { id: 'trend', label: 'Trend line', icon: TrendingUp },
  { id: 'horizontal', label: 'Horizontal line', icon: MoveHorizontal },
  { id: 'vertical', label: 'Vertical line', icon: MoveVertical },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'fib', label: 'Fibonacci retracement', icon: Wand2 },
  { id: 'text', label: 'Text annotation', icon: Type },
  { id: 'price', label: 'Price level', icon: Tag },
] as const;

const SWATCHES = ['#8B5CF6', '#22D3EE', '#22C55E', '#F43F5E', '#F59E0B', '#E2E8F0'];

export function ChartPanel() {
  const symbol = useMarketStore((state) => state.selectedSymbol);
  const timeframe = useMarketStore((state) => state.timeframe);
  const chartType = useMarketStore((state) => state.chartType);
  const setTimeframe = useMarketStore((state) => state.setTimeframe);
  const setChartType = useMarketStore((state) => state.setChartType);
  const tickers = useMarketStore((state) => state.tickers);
  const preferences = useUiStore((state) => state.preferences);
  const setDockTab = useUiStore((state) => state.setDockTab);
  const toast = useUiStore((state) => state.toast);
  const fullscreen = useChartViewStore((state) => state.fullscreen);
  const setFullscreen = useChartViewStore((state) => state.setFullscreen);
  const indicators = useIndicatorStore((state) => state.indicators);
  const drawingTool = useDrawingStore((state) => state.activeTool);
  const drawingColor = useDrawingStore((state) => state.color);
  const setTool = useDrawingStore((state) => state.setTool);
  const setColor = useDrawingStore((state) => state.setColor);
  const clearDrawings = useDrawingStore((state) => state.clear);
  const drawingVisible = useDrawingStore((state) => state.visible);
  const setDrawingVisible = useDrawingStore((state) => state.setVisible);
  const hasSymbol = useWatchlistStore((state) => state.hasSymbol(symbol));
  const addSymbol = useWatchlistStore((state) => state.addSymbol);
  const removeSymbol = useWatchlistStore((state) => state.removeSymbol);
  const [handle, setHandle] = useState<ChartHandle | null>(null);
  const [indicatorOpen, setIndicatorOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);

  const meta = metaFor(symbol);
  const ticker = tickers[symbol];
  const { candles, source, loading, error } = useCandles(symbol, timeframe, 500);
  const liveCandles = useMemo(() => {
    if (!ticker) return candles;
    return mergeLiveCandle(candles, ticker.price, timeframe, ticker.updatedAt);
  }, [candles, ticker, timeframe]);

  const enabledIndicators = indicators.filter((ind) => ind.enabled);
  const last = liveCandles[liveCandles.length - 1];
  const price = ticker?.price ?? last?.close ?? meta?.basePrice ?? 0;
  const change = ticker?.change24h ?? 0;

  const toggleWatch = () => {
    if (hasSymbol) {
      void removeSymbol(symbol);
      toast({ title: 'Removed from watchlist', message: symbol, tone: 'info' });
    } else {
      void addSymbol(symbol);
      toast({ title: 'Added to watchlist', message: symbol, tone: 'success' });
    }
  };

  const screenshot = () => {
    const canvas = handle?.screenshot();
    if (!canvas) {
      toast({ title: 'Screenshot unavailable', message: 'The chart is still loading.', tone: 'error' });
      return;
    }
    canvas.toBlob((blob: Blob | null) => {
      if (blob) downloadBlob(blob, `nova-${symbol.replace('/', '-')}-${timeframe}.png`);
    });
  };

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col bg-nova-bg',
        fullscreen ? 'fixed inset-0 z-[80] h-[100dvh]' : 'h-full',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-nova-line px-3 py-2.5 md:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={toggleWatch}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors',
              hasSymbol
                ? 'border-nova-violet/35 bg-nova-violet/10 text-accent'
                : 'border-nova-line text-nova-muted hover:border-[#354054] hover:text-nova-text',
            )}
            title={hasSymbol ? 'Remove from watchlist' : 'Add to watchlist'}
            aria-label={hasSymbol ? 'Remove from watchlist' : 'Add to watchlist'}
          >
            {hasSymbol ? <Star size={15} fill="currentColor" /> : <StarOff size={15} />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="mono truncate text-[15px] font-semibold tracking-tight text-nova-text">{symbol}</h1>
              <Badge className="hidden sm:inline-flex">{meta?.category ?? 'market'}</Badge>
              <SourceBadge
                source={ticker?.source ?? source}
                status={ticker?.marketStatus}
                compact
              />
            </div>
            <p className="truncate text-[10.5px] text-nova-muted">{meta?.name ?? 'Instrument'}</p>
          </div>
        </div>

        <div className="flex items-baseline gap-2.5">
          <span
            key={price}
            className={cn(
              'num text-[21px] font-semibold leading-none tracking-tight',
              change > 0 ? 'text-up' : change < 0 ? 'text-down' : 'text-nova-text',
            )}
          >
            {formatPrice(price, meta?.precision)}
          </span>
          <ChangePill value={change} className="text-[12px]" />
          <span className="num hidden text-[11px] text-nova-muted lg:inline">
            {formatSigned(ticker?.changeAbs24h ?? 0, meta?.precision ?? 2)}
          </span>
        </div>

        <div className="hidden items-center gap-4 text-[10px] xl:flex">
          <span className="text-nova-muted">
            24H H <span className="num text-nova-text">{formatPrice(ticker?.high24h, meta?.precision)}</span>
          </span>
          <span className="text-nova-muted">
            24H L <span className="num text-nova-text">{formatPrice(ticker?.low24h, meta?.precision)}</span>
          </span>
          <span className="text-nova-muted">
            VOL <span className="num text-nova-text">{formatCompact(ticker?.volume24h)}</span>
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Create alert" onClick={() => setAlertOpen(true)}>
            <BellPlus size={16} />
          </IconButton>
          <IconButton label="Screenshot chart" onClick={screenshot} className="hidden sm:inline-flex">
            <Camera size={16} />
          </IconButton>
          <IconButton
            label={fullscreen ? 'Exit full screen' : 'Full screen chart'}
            onClick={() => setFullscreen(!fullscreen)}
          >
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </IconButton>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-nova-line px-2 py-1.5 no-scrollbar md:px-3">
        <div className="flex items-center gap-0.5 rounded-lg border border-nova-line bg-[#0f1219] p-0.5">
          {TIMEFRAMES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTimeframe(item.value)}
              className={cn(
                'h-6 rounded px-1.5 text-[10.5px] font-medium transition-colors',
                timeframe === item.value
                  ? 'bg-nova-panel text-nova-text'
                  : 'text-nova-muted hover:text-nova-text',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setTypeOpen((open) => !open)}
            className="flex h-7 items-center gap-1.5 rounded-lg border border-nova-line bg-[#0f1219] px-2 text-[10.5px] font-medium text-nova-muted hover:text-nova-text"
          >
            {CHART_ICONS[chartType]}
            <span className="hidden sm:inline">
              {CHART_TYPES.find((type) => type.value === chartType)?.label ?? 'Candles'}
            </span>
            <ChevronDown size={11} />
          </button>
          {typeOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setTypeOpen(false)} />
              <div className="absolute left-0 top-[calc(100%+4px)] z-40 w-44 overflow-hidden rounded-lg border border-nova-line bg-[#151922] py-1 shadow-panel">
                {CHART_TYPES.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => {
                      setChartType(type.value);
                      setTypeOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[11.5px] text-nova-muted transition-colors hover:bg-white/[0.05] hover:text-nova-text"
                  >
                    {CHART_ICONS[type.value]}
                    {type.label}
                    {chartType === type.value && <Check size={12} className="ml-auto text-accent" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIndicatorOpen(true)}
          className="flex h-7 items-center gap-1.5 rounded-lg border border-nova-line bg-[#0f1219] px-2 text-[10.5px] font-medium text-nova-muted hover:text-nova-text"
        >
          <SlidersHorizontal size={12} />
          <span className="hidden sm:inline">Indicators</span>
          {enabledIndicators.length > 0 && (
            <span className="rounded bg-nova-violet/20 px-1 text-[9px] text-[#c4b5fd]">
              {enabledIndicators.length}
            </span>
          )}
        </button>

        <div className="mx-0.5 h-4 w-px bg-nova-line" />

        <div className="flex items-center gap-0.5">
          {DRAW_TOOLS.map((item) => {
            const Icon = item.icon;
            const active = (drawingTool ?? 'select') === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => setTool(item.id === 'select' ? 'select' : item.id)}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                  active
                    ? 'bg-nova-violet/15 text-accent'
                    : 'text-nova-muted hover:bg-white/[0.05] hover:text-nova-text',
                )}
              >
                <Icon size={13} />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 pl-1">
          <span className="h-2.5 w-2.5 rounded-full border border-white/20" style={{ backgroundColor: drawingColor }} />
          <div className="hidden items-center gap-0.5 sm:flex">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                className={cn(
                  'h-3.5 w-3.5 rounded-full border transition-transform hover:scale-110',
                  drawingColor === swatch ? 'border-white' : 'border-white/20',
                )}
                style={{ backgroundColor: swatch }}
                aria-label={`Use ${swatch}`}
              />
            ))}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-0.5">
          <IconButton
            label={drawingVisible ? 'Hide drawings' : 'Show drawings'}
            size="sm"
            active={!drawingVisible}
            onClick={() => setDrawingVisible(!drawingVisible)}
          >
            <Crosshair size={13} />
          </IconButton>
          <IconButton
            label="Clear drawings"
            size="sm"
            onClick={() => {
              if (window.confirm(`Clear all drawings on ${symbol}?`)) clearDrawings(symbol);
            }}
          >
            <Eraser size={13} />
          </IconButton>
        </div>
      </div>

      <div className="relative min-h-0 flex-1" data-chart-area>
        {loading && liveCandles.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[11px] text-nova-muted">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-nova-line border-t-[color:var(--nova-accent)]" />
            Loading {symbol} candles…
          </div>
        ) : error && liveCandles.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-[12px] font-medium text-down">Chart data unavailable</p>
            <p className="text-[11px] text-nova-muted">{error}</p>
          </div>
        ) : (
          <>
            <ChartCanvas
              candles={liveCandles}
              symbol={symbol}
              timeframe={timeframe}
              chartType={chartType}
              indicators={indicators.filter((ind) => ind.id !== 'volume' || preferences.showVolume)}
              preferences={preferences}
              precision={meta?.precision ?? 2}
              onReady={setHandle}
              legend
            />
            {drawingVisible && (
              <DrawingOverlay
                symbol={symbol}
                handle={handle}
                precision={meta?.precision ?? 2}
                tool={drawingTool}
                color={drawingColor}
              />
            )}
          </>
        )}
      </div>

      <IndicatorModal open={indicatorOpen} onClose={() => setIndicatorOpen(false)} />
      <AlertDialog open={alertOpen} onClose={() => setAlertOpen(false)} symbol={symbol} />

      {fullscreen && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden items-center gap-2 md:flex">
          <Badge tone="neutral">
            <Crosshair size={10} /> Scroll to zoom · drag to pan
          </Badge>
          <button
            type="button"
            onClick={() => setDockTab('trade')}
            className="pointer-events-auto rounded-md border border-nova-line bg-[#141821]/90 px-2 py-1 text-[10px] text-nova-muted backdrop-blur hover:text-nova-text"
          >
            Trade panel
          </button>
        </div>
      )}
    </div>
  );
}
