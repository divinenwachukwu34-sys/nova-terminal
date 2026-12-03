import { useEffect, useState } from 'react';
import { BellPlus } from 'lucide-react';
import type { PriceAlert } from '../../types';
import { useAlertStore } from '../../stores/alertStore';
import { useMarketStore } from '../../stores/marketStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../ui/Modal';
import { Field, Input, Select } from '../ui/Form';
import { Button } from '../ui/Button';
import { metaFor } from '../../lib/catalog';

export function AlertDialog({
  open,
  onClose,
  symbol: initialSymbol,
}: {
  open: boolean;
  onClose: () => void;
  symbol?: string;
}) {
  const selectedSymbol = useMarketStore((state) => state.selectedSymbol);
  const tickers = useMarketStore((state) => state.tickers);
  const addAlert = useAlertStore((state) => state.add);
  const toast = useUiStore((state) => state.toast);
  const [symbol, setSymbol] = useState(initialSymbol ?? selectedSymbol);
  const [type, setType] = useState<PriceAlert['type']>('price');
  const [condition, setCondition] = useState<PriceAlert['condition']>('above');
  const [value, setValue] = useState('');

  const price = tickers[symbol]?.price ?? metaFor(symbol)?.basePrice ?? 0;

  useEffect(() => {
    if (!open) return;
    setSymbol(initialSymbol ?? selectedSymbol);
    setType('price');
    setCondition('above');
    setValue(String(Number(price.toFixed(4)) || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSymbol, selectedSymbol]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    addAlert({ symbol, type, condition, value: numeric });
    toast({
      title: 'Alert created',
      message: `${symbol} ${type === 'price' ? 'price' : type === 'percent' ? '24h change' : '1H RSI'} ${condition} ${numeric}`,
      tone: 'success',
    });
    onClose();
  };

  const quick = (percent: number) => {
    if (type === 'price') setValue(String(Number((price * (1 + percent / 100)).toFixed(6))));
    else setValue(String(percent));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create price alert"
      description="Alerts are evaluated in your browser against the live ticker stream."
      size="sm"
    >
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Instrument">
          <Select value={symbol} onChange={(event) => setSymbol(event.target.value)}>
            {Object.keys(tickers).length === 0 && <option value={symbol}>{symbol}</option>}
            {Object.values(tickers)
              .sort((a, b) => a.symbol.localeCompare(b.symbol))
              .map((ticker) => (
                <option key={ticker.symbol} value={ticker.symbol}>
                  {ticker.symbol} — {ticker.name}
                </option>
              ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Metric">
            <Select value={type} onChange={(event) => setType(event.target.value as PriceAlert['type'])}>
              <option value="price">Price</option>
              <option value="percent">24h change %</option>
              <option value="rsi">1H RSI</option>
            </Select>
          </Field>
          <Field label="Condition">
            <Select
              value={condition}
              onChange={(event) => setCondition(event.target.value as PriceAlert['condition'])}
            >
              <option value="above">Crosses above</option>
              <option value="below">Crosses below</option>
            </Select>
          </Field>
        </div>
        <Field label="Value" hint={type === 'price' ? `Last ${price}` : type === 'rsi' ? '0 – 100' : 'percent'}>
          <Input
            type="number"
            step="any"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={String(price)}
          />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {(type === 'rsi'
            ? [30, 50, 70]
            : type === 'price'
              ? [-5, -2, 2, 5]
              : [-5, -2, 2, 5]
          ).map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => quick(step)}
              className="chip hover:border-[#354054] hover:text-nova-text"
            >
              {type === 'rsi' ? step : type === 'price' ? `${step > 0 ? '+' : ''}${step}%` : `${step > 0 ? '+' : ''}${step}%`}
            </button>
          ))}
        </div>
        <Button type="submit" variant="primary" full icon={<BellPlus size={14} />}>
          Create alert
        </Button>
      </form>
    </Modal>
  );
}
