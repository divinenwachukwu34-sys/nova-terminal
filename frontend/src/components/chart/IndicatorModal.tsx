import { useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Switch } from '../ui/Form';
import { useIndicatorStore } from '../../stores/chartStore';
import { INDICATOR_DESCRIPTIONS, INDICATOR_PARAMS } from '../../indicators/types';

export function IndicatorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const indicators = useIndicatorStore((state) => state.indicators);
  const setEnabled = useIndicatorStore((state) => state.setEnabled);
  const update = useIndicatorStore((state) => state.update);
  const resetAll = useIndicatorStore((state) => state.resetAll);
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <SlidersHorizontal size={15} className="text-accent" /> Indicators
        </span>
      }
      description="Overlays render on the price pane; oscillators open in dedicated panes."
      size="md"
      footer={
        <>
          <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={resetAll}>
            Reset defaults
          </Button>
          <Button size="sm" variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="max-h-[58vh] space-y-1 overflow-y-auto pr-1">
        {indicators.map((indicator) => {
          const params = INDICATOR_PARAMS[indicator.id] ?? [];
          const isOpen = expanded === indicator.id;
          return (
            <div
              key={indicator.id}
              className="rounded-lg border border-nova-line bg-white/[0.015]"
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <span className="h-6 w-1 rounded-full" style={{ backgroundColor: indicator.color }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium text-nova-text">{indicator.label}</p>
                  <p className="truncate text-[10.5px] text-nova-muted">
                    {INDICATOR_DESCRIPTIONS[indicator.id]}
                  </p>
                </div>
                {params.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : indicator.id)}
                    className="rounded-md px-1.5 py-1 text-[10px] text-nova-muted hover:bg-white/[0.05] hover:text-nova-text"
                  >
                    {isOpen ? 'Hide' : 'Settings'}
                  </button>
                )}
                <Switch checked={indicator.enabled} onChange={(value) => setEnabled(indicator.id, value)} />
              </div>
              {isOpen && params.length > 0 && (
                <div className="grid grid-cols-2 gap-3 border-t border-nova-line px-3 py-3 sm:grid-cols-3">
                  {params.map((param) => (
                    <label key={param.key} className="block text-[10px] font-medium uppercase tracking-wide text-nova-muted">
                      {param.label}
                      <input
                        type="number"
                        min={param.min}
                        max={param.max}
                        step={param.step}
                        value={indicator.params[param.key] ?? param.default}
                        onChange={(event) =>
                          update(indicator.id, {
                            params: {
                              ...indicator.params,
                              [param.key]: Number(event.target.value),
                            },
                          })
                        }
                        className="input mt-1 h-8 px-2 text-[12px]"
                      />
                    </label>
                  ))}
                  <label className="block text-[10px] font-medium uppercase tracking-wide text-nova-muted">
                    Colour
                    <input
                      type="color"
                      value={indicator.color}
                      onChange={(event) => update(indicator.id, { color: event.target.value })}
                      className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-nova-line bg-transparent"
                    />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
