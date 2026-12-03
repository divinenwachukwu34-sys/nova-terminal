import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BellRing,
  Check,
  Database,
  KeyRound,
  LogOut,
  Palette,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useUiStore, applyTheme, type Preferences } from '../stores/uiStore';
import { useIndicatorStore, useDrawingStore } from '../stores/chartStore';
import { api, ApiError } from '../services/api';
import { ACCENTS } from '../lib/catalog';
import { Page, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Badge, Avatar } from '../components/ui/Bits';
import { ColorField, Field, Input, Select, Switch } from '../components/ui/Form';
import { Modal } from '../components/ui/Modal';
import { cn } from '../lib/utils';
import type { Timeframe } from '../types';
import type { ChartType } from '../types';

const TIMEFRAME_OPTIONS: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w', '1M'];
const CHART_OPTIONS: { value: ChartType; label: string }[] = [
  { value: 'candles', label: 'Candlestick' },
  { value: 'hollow', label: 'Hollow candles' },
  { value: 'bars', label: 'OHLC bars' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'baseline', label: 'Baseline' },
];

export function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const updateName = useAuthStore((state) => state.updateName);
  const updatePreferences = useAuthStore((state) => state.updatePreferences);
  const logout = useAuthStore((state) => state.logout);
  const setAuthOpen = useUiStore((state) => state.setAuthOpen);
  const preferences = useUiStore((state) => state.preferences);
  const setPreferences = useUiStore((state) => state.setPreferences);
  const toast = useUiStore((state) => state.toast);
  const navigate = useNavigate();
  const resetIndicators = useIndicatorStore((state) => state.resetAll);
  const drawings = useDrawingStore((state) => state.drawings);
  const clearDrawings = useDrawingStore((state) => state.clear);

  const [name, setName] = useState(user?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.name]);

  const saveProfile = async () => {
    if (!user || name.trim().length < 2) return;
    setSavingProfile(true);
    try {
      await updateName(name.trim());
      toast({ title: 'Profile updated', message: 'Your display name was saved.', tone: 'success' });
    } catch (error) {
      toast({
        title: 'Could not save profile',
        message: error instanceof ApiError ? error.message : 'Try again.',
        tone: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePreferences = async () => {
    const prefs: Preferences = { ...preferences };
    setPreferences(prefs);
    applyTheme(prefs);
    if (!user) {
      toast({ title: 'Saved locally', message: 'Sign in to sync preferences across devices.', tone: 'info' });
      return;
    }
    setSavingPrefs(true);
    try {
      await updatePreferences({
        accent: prefs.accent,
        upColor: prefs.upColor,
        downColor: prefs.downColor,
        defaultTimeframe: prefs.defaultTimeframe,
        defaultChartType: prefs.defaultChartType,
        compactWatchlist: prefs.compactWatchlist,
        reduceMotion: prefs.reduceMotion,
        currency: prefs.currency,
      });
      toast({ title: 'Preferences synced', message: 'Saved to your NOVA account.', tone: 'success' });
    } catch {
      toast({ title: 'Saved locally', message: 'The server was unreachable; preferences remain on this device.', tone: 'warning' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast({ title: 'Password too short', message: 'Use at least 8 characters.', tone: 'error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', message: 'Re-enter the confirmation.', tone: 'error' });
      return;
    }
    setChangingPassword(true);
    try {
      await api.auth.changePassword(currentPassword, newPassword);
      toast({ title: 'Password changed', message: 'Use your new password next time you sign in.', tone: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast({
        title: 'Could not change password',
        message: error instanceof ApiError ? error.message : 'Try again.',
        tone: 'error',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const clearLocal = () => {
    const token = localStorage.getItem('nova.token');
    localStorage.clear();
    if (token) localStorage.setItem('nova.token', token);
    window.location.reload();
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Control centre"
        title="Settings"
        description="Manage your profile, terminal appearance, chart defaults, alert delivery and local data."
        actions={
          <>
            <Badge tone={user ? 'success' : 'neutral'}>{user ? 'Account connected' : 'Guest mode'}</Badge>
            <Button size="sm" variant="secondary" icon={<Save size={13} />} loading={savingPrefs} onClick={() => void savePreferences()}>
              Save preferences
            </Button>
          </>
        }
      />

      <div className="grid gap-3 xl:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <UserRound size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Profile</h2>
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true, 'login')}
                  className="ml-auto text-[10.5px] text-accent hover:underline"
                >
                  Sign in to enable
                </button>
              )}
            </div>
            <div className="p-4">
              {user ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <Avatar name={user.name} size={52} />
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    <Field label="Display name" htmlFor="settings-name">
                      <Input
                        id="settings-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your name"
                      />
                    </Field>
                    <Field label="Email" htmlFor="settings-email" hint="read-only">
                      <Input id="settings-email" value={user.email} readOnly className="opacity-70" />
                    </Field>
                    <div className="sm:col-span-2 flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        loading={savingProfile}
                        disabled={name.trim() === user.name || name.trim().length < 2}
                        onClick={() => void saveProfile()}
                      >
                        Save profile
                      </Button>
                      <span className="text-[10px] text-[#5d687c]">
                        Member since {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start gap-2 text-[12px] text-nova-muted">
                  <p>You are browsing as a guest. Watchlists, drawings, alerts and preferences persist locally in this browser.</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="primary" onClick={() => setAuthOpen(true, 'register')}>
                      Create free account
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setAuthOpen(true, 'login')}>
                      Sign in
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <Palette size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Appearance</h2>
            </div>
            <div className="space-y-4 p-4">
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-nova-muted">Accent theme</span>
                <div className="flex flex-wrap gap-2">
                  {ACCENTS.map((accent) => (
                    <button
                      key={accent.id}
                      type="button"
                      onClick={() => {
                        setPreferences({ accent: accent.color });
                        applyTheme({ ...preferences, accent: accent.color });
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors',
                        preferences.accent === accent.color
                          ? 'border-white/25 bg-white/[0.06] text-nova-text'
                          : 'border-nova-line text-nova-muted hover:text-nova-text',
                      )}
                    >
                      <span className="flex items-center">
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: accent.color }} />
                        <span
                          className="-ml-1 h-3.5 w-3.5 rounded-full border border-[#0b0d12]"
                          style={{ backgroundColor: accent.cyan }}
                        />
                      </span>
                      {accent.label}
                      {preferences.accent === accent.color && <Check size={11} />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ColorField
                  label="Bullish candle colour"
                  value={preferences.upColor}
                  onChange={(upColor) => {
                    setPreferences({ upColor });
                    applyTheme({ ...preferences, upColor });
                  }}
                  presets={['#22C55E', '#10B981', '#22D3EE', '#A3E635']}
                />
                <ColorField
                  label="Bearish candle colour"
                  value={preferences.downColor}
                  onChange={(downColor) => {
                    setPreferences({ downColor });
                    applyTheme({ ...preferences, downColor });
                  }}
                  presets={['#F43F5E', '#EF4444', '#F97316', '#FB7185']}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-nova-line bg-white/[0.015] px-3 py-2.5">
                  <Switch
                    checked={preferences.showGrid}
                    onChange={(showGrid) => setPreferences({ showGrid })}
                    label="Chart grid"
                    description="Faint horizontal and vertical guides"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-nova-line bg-white/[0.015] px-3 py-2.5">
                  <Switch
                    checked={preferences.showVolume}
                    onChange={(showVolume) => setPreferences({ showVolume })}
                    label="Volume pane"
                    description="Show the volume indicator by default"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-nova-line bg-white/[0.015] px-3 py-2.5">
                  <Switch
                    checked={preferences.compactWatchlist}
                    onChange={(compactWatchlist) => setPreferences({ compactWatchlist })}
                    label="Compact watchlist"
                    description="Single-line rows on large displays"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-nova-line bg-white/[0.015] px-3 py-2.5">
                  <Switch
                    checked={preferences.reduceMotion}
                    onChange={(reduceMotion) => setPreferences({ reduceMotion })}
                    label="Reduce motion"
                    description="Minimise animations across the terminal"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <SlidersHorizontal size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Chart defaults</h2>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Default timeframe">
                <Select
                  value={preferences.defaultTimeframe}
                  onChange={(event) => setPreferences({ defaultTimeframe: event.target.value as Timeframe })}
                >
                  {TIMEFRAME_OPTIONS.map((timeframe) => (
                    <option key={timeframe} value={timeframe}>
                      {timeframe}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Default chart type">
                <Select
                  value={preferences.defaultChartType}
                  onChange={(event) => setPreferences({ defaultChartType: event.target.value as ChartType })}
                >
                  {CHART_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Display currency" hint="Paper account is USD">
                <Select value={preferences.currency} onChange={(event) => setPreferences({ currency: event.target.value })}>
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro (display only)</option>
                  <option value="GBP">GBP — Pound Sterling (display only)</option>
                </Select>
              </Field>
              <div className="flex items-end">
                <Button size="sm" variant="secondary" full onClick={() => { setPreferences({ defaultTimeframe: '15m', defaultChartType: 'candles', showGrid: true, showVolume: true }); }}>
                  Restore chart defaults
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-3">
          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <KeyRound size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Security</h2>
            </div>
            <div className="p-4">
              {user ? (
                <form onSubmit={changePassword} className="space-y-3">
                  <Field label="Current password">
                    <Input
                      type="password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                  </Field>
                  <Field label="New password">
                    <Input
                      type="password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="Confirm new password" error={confirmPassword && confirmPassword !== newPassword ? 'Passwords differ' : undefined}>
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Repeat new password"
                      autoComplete="new-password"
                    />
                  </Field>
                  <Button type="submit" size="sm" variant="secondary" full loading={changingPassword} icon={<ShieldCheck size={13} />}>
                    Update password
                  </Button>
                </form>
              ) : (
                <p className="text-[11.5px] leading-relaxed text-nova-muted">
                  Sign in to manage passwords. Accounts are protected with bcrypt hashing and JWT sessions.
                </p>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <BellRing size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Alerts</h2>
            </div>
            <div className="space-y-2 p-4 text-[11px] text-nova-muted">
              <p>
                Alerts are stored locally and evaluated in the browser. Desktop notifications require permission.
              </p>
              <Button size="sm" variant="secondary" full onClick={() => navigate('/alerts')}>
                Manage alerts
              </Button>
            </div>
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-nova-line px-4 py-3">
              <Database size={14} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-nova-text">Data & storage</h2>
            </div>
            <div className="space-y-2.5 p-4 text-[11px] text-nova-muted">
              <div className="flex items-center justify-between">
                <span>Saved drawings</span>
                <span className="num text-nova-text">{Object.values(drawings).reduce((sum, list) => sum + list.length, 0)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Persistence</span>
                <Badge tone="cyan">JSON / Postgres</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Crypto feed</span>
                <Badge tone="success" dot>Binance</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>FX & equities</span>
                <Badge tone="warning">Simulated</Badge>
              </div>
              <div className="divider" />
              <Button
                size="sm"
                variant="secondary"
                full
                icon={<SlidersHorizontal size={12} />}
                onClick={() => {
                  resetIndicators();
                  toast({ title: 'Indicators reset', message: 'Indicator pane preferences restored.', tone: 'info' });
                }}
              >
                Reset indicators
              </Button>
              <Button
                size="sm"
                variant="secondary"
                full
                icon={<Trash2 size={12} />}
                onClick={() => setClearOpen(true)}
              >
                Clear local drawings & preferences
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-nova-red/20 bg-nova-red/[0.035] p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-nova-text">
              <Activity size={13} className="text-down" /> Session
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-nova-muted">
              {user ? `Signed in as ${user.email}` : 'Browsing as a guest'} · NOVA Terminal v1.0
            </p>
            <Button
              size="sm"
              variant="danger"
              full
              className="mt-3"
              icon={<LogOut size={12} />}
              onClick={() => {
                logout();
                toast({ title: 'Signed out', message: 'Guest mode restored.', tone: 'info' });
                navigate('/');
              }}
              disabled={!user}
            >
              Sign out
            </Button>
          </section>
        </div>
      </div>

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear local data?"
        description="Drawings, indicator settings, alerts, and locally saved preferences will be removed from this browser."
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={clearLocal}>
              Clear and reload
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2 text-[11.5px] text-nova-muted">
          <p>This does not delete your account, watchlists stored on the server, or paper trading history.</p>
          <button
            type="button"
            className="self-start text-[11px] text-down hover:underline"
            onClick={() => {
              const all = useDrawingStore.getState();
              for (const symbol of Object.keys(all.drawings)) clearDrawings(symbol);
              setClearOpen(false);
              toast({ title: 'Drawings cleared', message: 'Chart annotations removed.', tone: 'info' });
            }}
          >
            Only clear chart drawings
          </button>
        </div>
      </Modal>
    </Page>
  );
}
