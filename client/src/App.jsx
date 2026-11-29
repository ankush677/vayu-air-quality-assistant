import { AnimatePresence, motion } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import AppLayout from './layouts/AppLayout';
import { Toasts } from './components/ui';
import Overview from './pages/Overview';
import Planner from './pages/Planner';
import Replay from './pages/Replay';
import Indoor from './pages/Indoor';
import Missions from './pages/Missions';
import SettingsPage from './pages/Settings';

const PAGES = { overview: Overview, planner: Planner, replay: Replay, indoor: Indoor, missions: Missions, settings: SettingsPage };

function Router() {
  const { page } = useApp();
  const Page = PAGES[page] || Overview;
  return (
    <AppLayout>
      <AnimatePresence mode="wait">
        <motion.div key={page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}><Page /></motion.div>
      </AnimatePresence>
    </AppLayout>
  );
}

export default function App() {
  return <AppProvider><Router /><Toasts /></AppProvider>;
}
