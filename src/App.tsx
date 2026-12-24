import { Suspense, lazy } from 'react';
import { parseGameCode } from '../shared/constants';
import GameMissing from './components/GameMissing';
import LoadingScreen from './components/LoadingScreen';

const DisplayApp = lazy(() => import('./display/DisplayApp'));
const HostApp = lazy(() => import('./host/HostApp'));
const Landing = lazy(() => import('./landing/Landing'));

/** /host/K7QM and /display/K7QM open a game. Without a code, the home page works out where to go. */
function currentPage() {
  const match = window.location.pathname.match(/^\/(display|tv|host|control)(?:\/([^/]*))?\/?$/i);
  if (!match) return <Landing />;
  const screen = /^(display|tv)$/i.test(match[1]) ? 'display' : 'host';
  if (!match[2]) return <Landing screen={screen} />;
  const code = parseGameCode(match[2]);
  if (!code) return <GameMissing />;
  return screen === 'display' ? <DisplayApp code={code} /> : <HostApp code={code} />;
}

export default function App() {
  return <Suspense fallback={<LoadingScreen />}>{currentPage()}</Suspense>;
}
