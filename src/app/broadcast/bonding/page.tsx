'use client';

import { useCallback, useEffect, useState } from 'react';
import { Cable, Clipboard, RefreshCw, X } from 'lucide-react';
import BroadcastTabs from '../BroadcastTabs';

type Slot = {
  slot: number;
  state: 'free' | 'allocated';
  presenter?: string | null;
  allocatedAt?: string | null;
  srtlaPort: number;
  srtPort: number;
  srtlaUrl?: string | null;
  goIrlActive?: boolean;
  srtRelayActive?: boolean;
  bridgeActive?: boolean;
};

export default function BondingPage() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [presenter, setPresenter] = useState('presenter21');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/bonding', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setSlots(Array.isArray(data.slots) ? data.slots : []);
      setError('');
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [load]);

  async function post(action: 'allocate' | 'release', payload: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/bonding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="p-6 space-y-6">
      <BroadcastTabs />
      <div>
        <h1 className="text-2xl font-bold text-white">Bonding</h1>
        <p className="text-sm text-white/50">
          Ten SRTLA bonding slots for IRL Pro, Moblin, or BELABOX. Each slot publishes into the selected MediaMTX presenter path.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="rounded-lg border border-white/10 bg-white/5 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-white">Slots</h2>
            <button onClick={() => void load()} className="flex items-center gap-1.5 text-xs text-white/60 hover:text-white">
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
          {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
          <div className="grid gap-3">
            {slots.map((slot) => (
              <div key={slot.slot} className="rounded-lg border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded bg-white/10 text-sm font-bold text-white">
                      {slot.slot}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {slot.state === 'allocated' ? slot.presenter : 'Free'}
                      </p>
                      <p className="text-[11px] text-white/45">
                        SRTLA UDP {slot.srtlaPort} · SRT {slot.srtPort}
                        {slot.state === 'allocated' && ` · go-irl ${slot.goIrlActive ? 'up' : 'down'} · relay ${slot.srtRelayActive ? 'up' : 'down'} · bridge ${slot.bridgeActive ? 'up' : 'down'}`}
                      </p>
                    </div>
                  </div>
                  {slot.state === 'allocated' && (
                    <button
                      onClick={() => void post('release', { slot: slot.slot })}
                      disabled={busy}
                      className="flex items-center gap-1 rounded border border-red-400/30 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-400/10 disabled:opacity-50"
                    >
                      <X size={13} /> Release
                    </button>
                  )}
                </div>
                {slot.state === 'allocated' && slot.srtlaUrl && (
                  <div className="mt-3 flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded bg-black/40 p-2 text-[11px] text-amber-300">
                      {slot.srtlaUrl}
                    </code>
                    <button
                      onClick={() => void copyUrl(slot.srtlaUrl!)}
                      className="flex items-center gap-1 rounded border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10"
                    >
                      <Clipboard size={13} /> {copied === slot.srtlaUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {slots.length === 0 && !error && <p className="py-8 text-center text-sm text-white/40">Loading slots…</p>}
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2">
            <Cable size={18} className="text-amber-400" />
            <h2 className="font-semibold text-white">Allocate bonded presenter</h2>
          </div>
          <p className="text-xs leading-relaxed text-white/45">
            Assign a free slot to a presenter, then enter the generated SRTLA URL in IRL Pro, Moblin, or BELABOX. Plain SRT publishing to the same present path must be stopped first.
          </p>
          <label className="block text-sm text-white/70">
            Presenter path
            <select
              value={presenter}
              onChange={(e) => setPresenter(e.target.value)}
              className="mt-1 w-full rounded border border-white/20 bg-black/40 px-3 py-2 text-white"
            >
              {Array.from({ length: 50 }, (_, i) => `presenter${i + 1}`).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => void post('allocate', { presenter })}
            disabled={busy || slots.every((slot) => slot.state === 'allocated')}
            className="w-full rounded bg-amber-500 px-4 py-2 text-sm font-bold text-black disabled:opacity-40"
          >
            {slots.every((slot) => slot.state === 'allocated') ? 'All slots in use' : busy ? 'Allocating…' : 'Allocate slot'}
          </button>
          <div className="border-t border-white/10 pt-3 text-xs text-white/45">
            <p className="font-semibold text-white/70">SRTLA client URL</p>
            <p className="mt-1">Protocol: SRTLA</p>
            <p>Mode: caller</p>
            <p>Passphrase: generated per allocation</p>
          </div>
        </section>
      </div>
    </div>
  );
}
