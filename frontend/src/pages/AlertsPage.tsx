import { useMemo, useState } from 'react';
import { Activity, BellRing, CheckCircle2, Clock, ShieldAlert, Sparkles } from 'lucide-react';
import { useAlertStore } from '../stores/alertStore';
import { useMarketStore } from '../stores/marketStore';
import { Page, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Badge, Stat } from '../components/ui/Bits';
import { AlertList } from '../components/alerts/AlertList';
import { useUiStore } from '../stores/uiStore';

export function AlertsPage() {
  const alerts = useAlertStore((state) => state.alerts);
  const tickers = useMarketStore((state) => state.tickers);
  const toast = useUiStore((state) => state.toast);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  const stats = useMemo(() => {
    const active = alerts.filter((alert) => alert.enabled).length;
    const triggered = alerts.filter((alert) => alert.triggeredAt).length;
    const symbols = new Set(alerts.map((alert) => alert.symbol)).size;
    const nearest = alerts
      .filter((alert) => alert.enabled && alert.type === 'price')
      .map((alert) => {
        const price = tickers[alert.symbol]?.price;
        if (!price) return Number.POSITIVE_INFINITY;
        return Math.abs((price - alert.value) / price) * 100;
      })
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b)[0];
    return { active, triggered, symbols, nearest };
  }, [alerts, tickers]);

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      toast({ title: 'Notifications unsupported', message: 'This browser does not expose the Notification API.', tone: 'warning' });
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      toast({ title: 'Desktop alerts enabled', message: 'Triggered alerts will raise a system notification.', tone: 'success' });
      try {
        new Notification('NOVA Terminal', { body: 'Desktop alerts are now active.' });
      } catch {
        /* ignore */
      }
    } else {
      toast({ title: 'Notifications blocked', message: 'You can re-enable them in browser settings.', tone: 'warning' });
    }
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Alert engine"
        title="Price alerts"
        description="Price and momentum alerts are evaluated locally against the live ticker stream (crypto) and simulated marks (FX & equities). RSI alerts poll 1H candles every minute."
        actions={
          <>
            <Badge tone={permission === 'granted' ? 'success' : 'neutral'}>
              Notifications: {permission === 'unsupported' ? 'unsupported' : permission}
            </Badge>
            <Button
              size="sm"
              variant="secondary"
              icon={<BellRing size={13} />}
              onClick={() => void requestNotifications()}
              disabled={permission === 'granted' || permission === 'unsupported'}
            >
              {permission === 'granted' ? 'Desktop alerts on' : 'Enable desktop alerts'}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Active" value={String(stats.active)} tone="up" icon={<Activity size={14} />} sub="Monitoring now" />
        <Stat label="Triggered" value={String(stats.triggered)} icon={<CheckCircle2 size={14} />} sub="Historical fires" />
        <Stat label="Symbols covered" value={String(stats.symbols)} icon={<ShieldAlert size={14} />} sub="Across watchlists" />
        <Stat
          label="Nearest to price"
          value={stats.nearest !== undefined && Number.isFinite(stats.nearest) ? `${stats.nearest.toFixed(2)}%` : '—'}
          icon={<Clock size={14} />}
          sub="Closest armed price alert"
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-[1fr_300px]">
        <div className="panel min-h-[420px] overflow-hidden">
          <AlertList />
        </div>
        <div className="space-y-3">
          <div className="panel p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-nova-text">
              <Sparkles size={13} className="text-accent" /> How alerts work
            </p>
            <ul className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-nova-muted">
              <li>
                <span className="text-nova-text">Price</span> alerts fire when the last price crosses your threshold in
                the chosen direction.
              </li>
              <li>
                <span className="text-nova-text">24h change</span> alerts track the rolling percentage change shown on
                tickers.
              </li>
              <li>
                <span className="text-nova-text">1H RSI</span> alerts evaluate RSI(14) on one-hour candles every minute.
              </li>
              <li>Triggered alerts pause automatically. Re-enable from the list to re-arm them.</li>
            </ul>
          </div>
          <div className="panel p-4">
            <p className="mb-2 text-[12px] font-semibold text-nova-text">Browser permissions</p>
            <p className="text-[11px] leading-relaxed text-nova-muted">
              In-app toasts always fire. Desktop notifications require permission and may be suppressed by your OS or
              focus mode. Alerts are client-side only and reset if you clear site storage.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-nova-green" />
              <span className="text-[10px] text-nova-muted">Alert engine running</span>
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4">
            <p className="text-[11px] font-medium text-amber-300">Simulation notice</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-amber-200/60">
              Alerts do not place orders. Nothing in NOVA Terminal is financial advice. Crypto data is live; FX and
              equities are clearly labelled simulations.
            </p>
          </div>
        </div>
      </div>
    </Page>
  );
}
