import Bayong from './Bayong';

export default function GameMissing({ code }: { code?: string }) {
  return (
    <div className="host-bg fixed inset-0 flex flex-col items-center justify-center gap-5 px-6 text-center">
      <Bayong width={120} number={1} />
      <h1 className="font-display text-4xl gold-fill">Walang ganitong laro</h1>
      <p className="max-w-sm text-white/70">
        {code ? (
          <>
            There is no game with the code <b className="font-mono text-gold-200">{code}</b>. It may have been deleted.
          </>
        ) : (
          'That game code isn’t valid. Check the link or type the code again.'
        )}
      </p>
      <a href="/" className="rounded-2xl bg-gold-400 px-6 py-3 font-bold text-wine-950">
        Create or join a game
      </a>
    </div>
  );
}
