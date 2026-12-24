import { useEffect, useState } from 'react';
import Bayong from '../components/Bayong';

interface Join {
  hostUrl: string;
  displayUrl: string;
  hostQr: string;
  addresses: string[];
}

export default function Landing() {
  const [join, setJoin] = useState<Join | null>(null);
  useEffect(() => {
    fetch('/api/join')
      .then((r) => r.json())
      .then(setJoin)
      .catch(() => {});
  }, []);
  return (
    <div className="host-bg flex min-h-full flex-col items-center justify-center gap-8 px-6 py-10">
      <div className="flex items-end gap-4">
        {[1, 2, 3].map((n, i) => (
          <div key={n} className="float-y" style={{ animationDelay: `${i * 0.4}s` }}>
            <Bayong width={i === 1 ? 120 : 96} number={n} variant={i} glow={i === 1} />
          </div>
        ))}
      </div>
      <div className="text-center">
        <h1 className="font-display text-5xl gold-fill sm:text-7xl">PERA O BAYONG?</h1>
        <p className="font-script text-3xl font-bold text-white/90">Family Christmas Edition</p>
      </div>
      <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
        <a href="/display" className="host-card flex flex-col items-center gap-2 p-6 text-center transition hover:scale-[1.02]">
          <span className="text-5xl">📺</span>
          <span className="font-display text-2xl text-gold-300">TV Display</span>
          <span className="text-sm text-white/60">Open this on the computer connected to the TV or projector. Click once for sound & fullscreen.</span>
        </a>
        <a href="/host" className="host-card flex flex-col items-center gap-2 p-6 text-center transition hover:scale-[1.02]">
          <span className="text-5xl">📱</span>
          <span className="font-display text-2xl text-gold-300">Host Controller</span>
          <span className="text-sm text-white/60">Run the show from your phone. Needs the host PIN.</span>
        </a>
      </div>
      {join && (
        <div className="host-card flex flex-col items-center gap-4 p-5 sm:flex-row">
          <img src={join.hostQr} alt="Host controller QR code" className="h-44 w-44 rounded-2xl" />
          <div className="text-center sm:text-left">
            <div className="font-display text-xl text-gold-300">Scan with the host's phone</div>
            <div className="mt-1 break-all font-mono text-sm text-white/80">{join.hostUrl}</div>
            <div className="mt-3 text-xs text-white/50">TV display: {join.displayUrl}</div>
            <div className="text-xs text-white/50">Phone and TV computer must be on the same Wi-Fi.</div>
          </div>
        </div>
      )}
    </div>
  );
}
