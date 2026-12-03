export type IndicatorId =
  | 'sma'
  | 'ema'
  | 'wma'
  | 'bollinger'
  | 'volume'
  | 'volumeSma'
  | 'rsi'
  | 'macd'
  | 'stoch'
  | 'atr';

export interface IndicatorConfig {
  id: IndicatorId;
  label: string;
  enabled: boolean;
  color: string;
  params: Record<string, number>;
}

export interface ParamDefinition {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export const INDICATOR_PARAMS: Record<IndicatorId, ParamDefinition[]> = {
  sma: [{ key: 'length', label: 'Length', min: 2, max: 400, step: 1, default: 20 }],
  ema: [{ key: 'length', label: 'Length', min: 2, max: 400, step: 1, default: 50 }],
  wma: [{ key: 'length', label: 'Length', min: 2, max: 400, step: 1, default: 20 }],
  bollinger: [
    { key: 'length', label: 'Length', min: 2, max: 200, step: 1, default: 20 },
    { key: 'stdDev', label: 'Std Dev', min: 0.5, max: 4, step: 0.1, default: 2 },
  ],
  volume: [],
  volumeSma: [{ key: 'length', label: 'Length', min: 2, max: 100, step: 1, default: 20 }],
  rsi: [{ key: 'length', label: 'Length', min: 2, max: 100, step: 1, default: 14 }],
  macd: [
    { key: 'fast', label: 'Fast', min: 2, max: 100, step: 1, default: 12 },
    { key: 'slow', label: 'Slow', min: 3, max: 200, step: 1, default: 26 },
    { key: 'signal', label: 'Signal', min: 2, max: 100, step: 1, default: 9 },
  ],
  stoch: [
    { key: 'k', label: 'K', min: 2, max: 100, step: 1, default: 14 },
    { key: 'd', label: 'D', min: 1, max: 50, step: 1, default: 3 },
    { key: 'smooth', label: 'Smooth', min: 1, max: 50, step: 1, default: 3 },
  ],
  atr: [{ key: 'length', label: 'Length', min: 2, max: 100, step: 1, default: 14 }],
};

export const INDICATOR_DESCRIPTIONS: Record<IndicatorId, string> = {
  sma: 'Simple moving average of close price.',
  ema: 'Exponential moving average, weights recent prices more.',
  wma: 'Weighted moving average with linear weights.',
  bollinger: 'Volatility envelope around a moving average.',
  volume: 'Traded volume per candle, coloured by direction.',
  volumeSma: 'Moving average of volume, plotted in the volume pane.',
  rsi: 'Relative Strength Index momentum oscillator (0–100).',
  macd: 'Moving Average Convergence Divergence with signal line.',
  stoch: 'Stochastic oscillator comparing close to its range.',
  atr: 'Average True Range — a volatility measure.',
};
