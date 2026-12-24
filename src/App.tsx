import { Suspense, lazy } from 'react';
import LoadingScreen from './components/LoadingScreen';

const DisplayApp = lazy(() => import('./display/DisplayApp'));
const HostApp = lazy(() => import('./host/HostApp'));
const Landing = lazy(() => import('./landing/Landing'));

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  let page = <Landing />;
  if (path.startsWith('/display') || path.startsWith('/tv')) page = <DisplayApp />;
  else if (path.startsWith('/host') || path.startsWith('/control')) page = <HostApp />;
  return <Suspense fallback={<LoadingScreen />}>{page}</Suspense>;
}
