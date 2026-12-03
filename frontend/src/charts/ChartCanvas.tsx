import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type ChartOptions,
  type DeepPartial,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, ChartType } from '../types';
import type { IndicatorConfig } from '../indicators/types';
import { atr, bollinger, ema, macd, rsi, sma, stochastic, wma } from '../indicators/calc';
import type { Preferences } from '../stores/uiStore';
import { cn, formatCompact, formatPercent, formatPrice } from '../lib/utils';

export interface ChartHandle {
  chart: IChartApi;
  series: ISeriesApi<SeriesType>;
  fit: () => void;
  screenshot: () => HTMLCanvasElement | null;
}

interface ChartCanvasProps {
  candles: Candle[];
  symbol: string;
  timeframe: string;
  chartType: ChartType;
  indicators: IndicatorConfig[];
  preferences: Preferences;
  precision: number;
  onReady?: (handle: ChartHandle | null) => void;
  className?: string;
  legend?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return `rgba(139,92,246,${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const toLineData = (candles: Candle[], series: (number | null)[]) =>
  candles.flatMap((candle, index) => {
    const value = series[index];
    return value === null || value === undefined
      ? []
      : [{ time: candle.time as UTCTimestamp, value }];
  });

export function ChartCanvas({
  candles,
  symbol,
  timeframe,
  chartType,
  indicators,
  preferences,
  precision,
  onReady,
  className,
  legend = true,
}: ChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const applyDataRef = useRef<(next: Candle[]) => void>(() => undefined);
  const candlesRef = useRef(candles);
  candlesRef.current = candles;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const [hovered, setHovered] = useState<Candle | null>(null);
  const [ready, setReady] = useState(false);

  const indicatorKey = useMemo(
    () =>
      indicators
        .map((ind) => `${ind.id}:${ind.enabled ? 1 : 0}:${ind.color}:${JSON.stringify(ind.params)}`)
        .join('|'),
    [indicators],
  );

  const rebuildKey = [
    symbol,
    timeframe,
    chartType,
    indicatorKey,
    preferences.upColor,
    preferences.downColor,
    preferences.accent,
    preferences.showGrid,
    precision,
  ].join('~');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setHovered(null);
    chartRef.current?.remove();
    chartRef.current = null;
    seriesRef.current = null;

    const up = preferences.upColor;
    const down = preferences.downColor;
    const accent = preferences.accent;
    const priceFormat = {
      type: 'price' as const,
      precision,
      minMove: 1 / Math.pow(10, precision),
    };
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 420;

    const chart = createChart(container, {
      width,
      height,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#7c879b',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 10,
        attributionLogo: false,
      },
      localization: {
        priceFormatter: (price: number) =>
          formatPrice(price, price >= 100 ? Math.min(precision, 2) : precision),
      },
      grid: {
        vertLines: { color: preferences.showGrid ? 'rgba(255,255,255,0.032)' : 'transparent' },
        horzLines: { color: preferences.showGrid ? 'rgba(255,255,255,0.032)' : 'transparent' },
      },
      rightPriceScale: {
        borderColor: '#232a37',
        scaleMargins: { top: 0.08, bottom: 0.08 },
        entireTextOnly: true,
      },
      timeScale: {
        borderColor: '#232a37',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 5,
        barSpacing: 8,
        minBarSpacing: 1,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#53627a',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#252d3d',
        },
        horzLine: {
          color: '#53627a',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#252d3d',
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      autoSize: false,
    } as DeepPartial<ChartOptions>);
    chartRef.current = chart;

    const updaters: Array<(next: Candle[]) => void> = [];
    const initials = candlesRef.current;

    const closeData = (list: Candle[]) =>
      list.map((candle) => ({ time: candle.time as UTCTimestamp, value: candle.close }));
    const ohlcData = (list: Candle[]) =>
      list.map((candle) => ({
        time: candle.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      }));

    let main: any;
    if (chartType === 'line') {
      main = chart.addSeries(LineSeries, {
        color: accent,
        lineWidth: 2,
        priceFormat,
        priceLineVisible: true,
        lastValueVisible: true,
        crosshairMarkerVisible: true,
        crosshairMarkerRadius: 4,
      });
      updaters.push((next) => main.setData(closeData(next)));
    } else if (chartType === 'area') {
      main = chart.addSeries(AreaSeries, {
        lineColor: accent,
        topColor: hexToRgba(accent, 0.26),
        bottomColor: hexToRgba(accent, 0.01),
        lineWidth: 2,
        priceFormat,
        priceLineVisible: true,
        lastValueVisible: true,
      });
      updaters.push((next) => main.setData(closeData(next)));
    } else if (chartType === 'baseline') {
      main = chart.addSeries(BaselineSeries, {
        baseValue: { type: 'price', price: initials[0]?.close ?? 0 },
        topLineColor: up,
        topFillColor1: hexToRgba(up, 0.24),
        topFillColor2: hexToRgba(up, 0.02),
        bottomLineColor: down,
        bottomFillColor1: hexToRgba(down, 0.02),
        bottomFillColor2: hexToRgba(down, 0.24),
        lineWidth: 2,
        priceFormat,
        priceLineVisible: true,
      });
      updaters.push((next) => main.setData(closeData(next)));
    } else if (chartType === 'bars') {
      main = chart.addSeries(BarSeries, {
        upColor: up,
        downColor: down,
        thinBars: true,
        priceFormat,
      });
      updaters.push((next) => main.setData(ohlcData(next)));
    } else {
      main = chart.addSeries(CandlestickSeries, {
        upColor: chartType === 'hollow' ? 'rgba(0,0,0,0)' : up,
        downColor: down,
        borderUpColor: up,
        borderDownColor: down,
        wickUpColor: up,
        wickDownColor: down,
        borderVisible: true,
        priceFormat,
      });
      updaters.push((next) => main.setData(ohlcData(next)));
    }
    main.setData(
      chartType === 'line' || chartType === 'area' || chartType === 'baseline'
        ? closeData(initials)
        : ohlcData(initials),
    );
    seriesRef.current = main as ISeriesApi<SeriesType>;

    const byId = new Map(indicators.map((ind) => [ind.id, ind]));
    const closesOf = (list: Candle[]) => list.map((c) => c.close);

    const addOverlay = (
      ind: IndicatorConfig | undefined,
      compute: (list: Candle[]) => (number | null)[],
      options?: { color?: string; title?: string; style?: LineStyle; width?: number },
    ) => {
      if (!ind?.enabled) return;
      const series = chart.addSeries(LineSeries, {
        color: options?.color ?? ind.color,
        lineWidth: (options?.width ?? 1) as 1 | 2,
        lineStyle: options?.style,
        title: options?.title ?? '',
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        priceFormat,
      });
      series.setData(toLineData(initials, compute(initials)));
      updaters.push((next) => series.setData(toLineData(next, compute(next))));
    };

    const smaInd = byId.get('sma');
    addOverlay(smaInd, (list) => sma(closesOf(list), smaInd?.params.length ?? 20), {
      title: smaInd?.enabled ? `SMA ${smaInd.params.length ?? 20}` : '',
    });
    const emaInd = byId.get('ema');
    addOverlay(emaInd, (list) => ema(closesOf(list), emaInd?.params.length ?? 50), {
      title: emaInd?.enabled ? `EMA ${emaInd.params.length ?? 50}` : '',
    });
    const wmaInd = byId.get('wma');
    addOverlay(wmaInd, (list) => wma(closesOf(list), wmaInd?.params.length ?? 20), {
      title: wmaInd?.enabled ? `WMA ${wmaInd.params.length ?? 20}` : '',
    });
    const bb = byId.get('bollinger');
    if (bb?.enabled) {
      addOverlay(bb, (list) => bollinger(closesOf(list), bb.params.length ?? 20, bb.params.stdDev ?? 2).upper, {
        color: hexToRgba(bb.color, 0.85),
      });
      addOverlay(bb, (list) => bollinger(closesOf(list), bb.params.length ?? 20, bb.params.stdDev ?? 2).middle, {
        color: hexToRgba(bb.color, 0.5),
        style: LineStyle.Dotted,
      });
      addOverlay(bb, (list) => bollinger(closesOf(list), bb.params.length ?? 20, bb.params.stdDev ?? 2).lower, {
        color: hexToRgba(bb.color, 0.85),
      });
    }

    let nextPane = 1;
    const volumeInd = byId.get('volume');
    let volumePane: number | null = null;
    if (volumeInd?.enabled) {
      volumePane = nextPane++;
      const volumeSeries = chart.addSeries(
        HistogramSeries,
        { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false },
        volumePane,
      );
      const applyVolume = (list: Candle[]) =>
        volumeSeries.setData(
          list.map((candle) => ({
            time: candle.time as UTCTimestamp,
            value: candle.volume,
            color: candle.close >= candle.open ? hexToRgba(up, 0.34) : hexToRgba(down, 0.34),
          })),
        );
      applyVolume(initials);
      updaters.push(applyVolume);
    }

    const volumeSmaInd = byId.get('volumeSma');
    if (volumeSmaInd?.enabled) {
      const pane = volumePane ?? nextPane++;
      const series = chart.addSeries(
        LineSeries,
        {
          color: volumeSmaInd.color,
          lineWidth: 1,
          title: `Vol SMA ${volumeSmaInd.params.length ?? 20}`,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      const compute = (list: Candle[]) =>
        sma(list.map((c) => c.volume), volumeSmaInd.params.length ?? 20);
      series.setData(toLineData(initials, compute(initials)));
      updaters.push((next) => series.setData(toLineData(next, compute(next))));
    }

    const rsiInd = byId.get('rsi');
    if (rsiInd?.enabled) {
      const pane = nextPane++;
      const series = chart.addSeries(
        LineSeries,
        {
          color: rsiInd.color,
          lineWidth: 2,
          title: `RSI ${rsiInd.params.length ?? 14}`,
          priceLineVisible: false,
          lastValueVisible: true,
          crosshairMarkerVisible: true,
        },
        pane,
      );
      for (const level of [70, 30]) {
        series.createPriceLine({
          price: level,
          color: level === 70 ? hexToRgba(down, 0.5) : hexToRgba(up, 0.5),
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: false,
          title: '',
        });
      }
      const compute = (list: Candle[]) => rsi(closesOf(list), rsiInd.params.length ?? 14);
      series.setData(toLineData(initials, compute(initials)));
      updaters.push((next) => series.setData(toLineData(next, compute(next))));
    }

    const macdInd = byId.get('macd');
    if (macdInd?.enabled) {
      const pane = nextPane++;
      const hist = chart.addSeries(
        HistogramSeries,
        { priceLineVisible: false, lastValueVisible: false, title: 'MACD' },
        pane,
      );
      const macdLine = chart.addSeries(
        LineSeries,
        {
          color: macdInd.color,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      const signalLine = chart.addSeries(
        LineSeries,
        {
          color: '#f59e0b',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      const applyMacd = (list: Candle[]) => {
        const result = macd(
          closesOf(list),
          macdInd.params.fast ?? 12,
          macdInd.params.slow ?? 26,
          macdInd.params.signal ?? 9,
        );
        hist.setData(
          list.flatMap((candle, index) => {
            const value = result.histogram[index];
            return value === null || value === undefined
              ? []
              : [
                  {
                    time: candle.time as UTCTimestamp,
                    value,
                    color: value >= 0 ? hexToRgba(up, 0.4) : hexToRgba(down, 0.4),
                  },
                ];
          }),
        );
        macdLine.setData(toLineData(list, result.macd));
        signalLine.setData(toLineData(list, result.signal));
      };
      applyMacd(initials);
      updaters.push(applyMacd);
    }

    const stochInd = byId.get('stoch');
    if (stochInd?.enabled) {
      const pane = nextPane++;
      const kSeries = chart.addSeries(
        LineSeries,
        {
          color: stochInd.color,
          lineWidth: 1,
          title: 'Stoch',
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      const dSeries = chart.addSeries(
        LineSeries,
        {
          color: '#f59e0b',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      for (const level of [80, 20]) {
        kSeries.createPriceLine({
          price: level,
          color: '#3b4558',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: false,
          title: '',
        });
      }
      const applyStoch = (list: Candle[]) => {
        const result = stochastic(
          list,
          stochInd.params.k ?? 14,
          stochInd.params.d ?? 3,
          stochInd.params.smooth ?? 3,
        );
        kSeries.setData(toLineData(list, result.k));
        dSeries.setData(toLineData(list, result.d));
      };
      applyStoch(initials);
      updaters.push(applyStoch);
    }

    const atrInd = byId.get('atr');
    if (atrInd?.enabled) {
      const pane = nextPane++;
      const series = chart.addSeries(
        LineSeries,
        {
          color: atrInd.color,
          lineWidth: 1,
          title: `ATR ${atrInd.params.length ?? 14}`,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        pane,
      );
      const compute = (list: Candle[]) => atr(list, atrInd.params.length ?? 14);
      series.setData(toLineData(initials, compute(initials)));
      updaters.push((next) => series.setData(toLineData(next, compute(next))));
    }

    const panes = chart.panes();
    if (panes[0]) panes[0].setStretchFactor(3.2);
    for (let index = 1; index < panes.length; index++) panes[index].setStretchFactor(0.85);

    const candleByTime = new Map<number, Candle>();
    const refreshCandleMap = (list: Candle[]) => {
      candleByTime.clear();
      for (const candle of list) candleByTime.set(candle.time, candle);
    };
    refreshCandleMap(initials);

    let hoverTime: number | null = null;
    const applyCrosshair = () => {
      setHovered(hoverTime === null ? null : candleByTime.get(hoverTime) ?? null);
    };
    const crosshairHandler = (param: Parameters<Parameters<IChartApi['subscribeCrosshairMove']>[0]>[0]) => {
      hoverTime = param.time ? Number(param.time) : null;
      setHovered(hoverTime === null ? null : candleByTime.get(hoverTime) ?? null);
    };
    chart.subscribeCrosshairMove(crosshairHandler);

    applyDataRef.current = (next: Candle[]) => {
      if (!next.length) return;
      for (const updater of updaters) updater(next);
      refreshCandleMap(next);
      applyCrosshair();
    };

    const visibleBars = Math.max(60, Math.floor(width / 7));
    if (initials.length > visibleBars) {
      chart.timeScale().setVisibleLogicalRange({
        from: initials.length - visibleBars,
        to: initials.length + 5,
      });
    } else {
      chart.timeScale().fitContent();
    }

    const resizeObserver = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      chart.applyOptions({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
    });
    resizeObserver.observe(container);

    const handle: ChartHandle = {
      chart,
      series: main as ISeriesApi<SeriesType>,
      fit: () => chart.timeScale().fitContent(),
      screenshot: () => {
        try {
          return chart.takeScreenshot();
        } catch {
          return null;
        }
      },
    };
    onReadyRef.current?.(handle);
    setReady(true);

    return () => {
      resizeObserver.disconnect();
      chart.unsubscribeCrosshairMove(crosshairHandler);
      chart.remove();
      applyDataRef.current = () => undefined;
      if (chartRef.current === chart) chartRef.current = null;
      seriesRef.current = null;
      onReadyRef.current?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebuildKey]);

  useEffect(() => {
    if (!ready) return;
    applyDataRef.current(candles);
  }, [candles, ready]);

  const hoveredCandle = hovered ?? candles[candles.length - 1] ?? null;
  const hoveredIndex = hoveredCandle ? candles.findIndex((c) => c.time === hoveredCandle.time) : -1;
  const previous = hoveredIndex > 0 ? candles[hoveredIndex - 1] : null;
  const change = hoveredCandle && previous ? hoveredCandle.close - previous.close : 0;
  const changePct = previous && previous.close ? (change / previous.close) * 100 : 0;

  return (
    <div className={cn('relative h-full w-full', className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {legend && hoveredCandle && (
        <div className="pointer-events-none absolute left-3 top-2 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 pr-16 text-[10px] font-medium text-nova-muted">
          <span className="mono text-[10.5px] uppercase text-nova-text">{symbol}</span>
          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[9.5px] uppercase tracking-wide text-nova-muted">
            {timeframe}
          </span>
          <span>
            O <span className="num text-nova-text">{formatPrice(hoveredCandle.open, precision)}</span>
          </span>
          <span>
            H <span className="num text-up">{formatPrice(hoveredCandle.high, precision)}</span>
          </span>
          <span>
            L <span className="num text-down">{formatPrice(hoveredCandle.low, precision)}</span>
          </span>
          <span>
            C <span className="num text-nova-text">{formatPrice(hoveredCandle.close, precision)}</span>
          </span>
          <span className={cn('num', change >= 0 ? 'text-up' : 'text-down')}>
            {formatPercent(changePct)}
          </span>
          <span className="hidden sm:inline">
            VOL <span className="num text-nova-text">{formatCompact(hoveredCandle.volume)}</span>
          </span>
        </div>
      )}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-nova-muted">
          Loading chart…
        </div>
      )}
    </div>
  );
}
