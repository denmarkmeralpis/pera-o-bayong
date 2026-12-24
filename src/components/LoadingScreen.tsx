import Bayong from './Bayong';

export default function LoadingScreen({ label = 'Inihahanda ang entablado…' }: { label?: string }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 host-bg">
      <div className="float-y">
        <Bayong width={120} number={1} glow />
      </div>
      <p className="font-display text-2xl text-gold-300 tracking-wide animate-pulse">{label}</p>
    </div>
  );
}
