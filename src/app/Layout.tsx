import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { RewardWatcher } from './RewardWatcher';
import { StorageBanner } from './StorageBanner';
import { UpdateBanner } from './UpdateBanner';
import { MotionConfig } from 'motion/react';
import { sfx } from '../audio/sfx';
import { useSettings } from '../state/settings';
import { Button } from '../ui/Button';
import { IconMap, IconPractice, IconSettings, IconSound, IconStats, IconToday } from '../ui/icons';
import { ToastRegion } from '../ui/ToastRegion';
import { toast } from '../ui/toast';
import { ShortcutSheet } from './ShortcutSheet';
import { useHotkey } from './useHotkey';
import styles from './Layout.module.css';

const NAV = [
  { to: '/', label: 'Today', icon: <IconToday />, end: true },
  { to: '/journey', label: 'Journey', icon: <IconMap /> },
  { to: '/practice', label: 'Practice', icon: <IconPractice /> },
  { to: '/stats', label: 'Stats', icon: <IconStats /> },
  { to: '/settings', label: 'Settings', icon: <IconSettings /> },
];

export function Layout() {
  const muted = useSettings((s) => s.muted);
  const toggleMute = useSettings((s) => s.toggleMute);
  const [showKeys, setShowKeys] = useState(false);

  const onToggleMute = () => {
    toggleMute();
    const nowMuted = useSettings.getState().muted;
    if (!nowMuted) sfx.play('tap');
    toast(nowMuted ? 'Sound off' : 'Sound on');
  };

  useHotkey('m', onToggleMute);
  useHotkey('?', () => setShowKeys(true));

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className={styles.skip}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <div className={styles.shell}>
        <header className={styles.topbar}>
          <Link to="/" className={styles.brand}>
            <span className={styles.brandMark} lang="zh-Hans" aria-hidden="true">
              中
            </span>
            Mandarin Sprint
          </Link>
          <div className={styles.topActions}>
            <Button
              variant="ghost"
              iconOnly
              aria-label={muted ? 'Turn sound on (M)' : 'Turn sound off (M)'}
              aria-pressed={muted}
              onClick={onToggleMute}
            >
              <IconSound muted={muted} />
            </Button>
            <Button
              variant="ghost"
              iconOnly
              aria-label="Keyboard shortcuts (?)"
              onClick={() => setShowKeys(true)}
            >
              ?
            </Button>
          </div>
        </header>
        <nav className={styles.nav} aria-label="Main">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              {n.icon}
              {n.label}
            </NavLink>
          ))}
        </nav>
        <main id="main" tabIndex={-1} className={styles.main}>
          <StorageBanner />
          <UpdateBanner />
          <Outlet />
        </main>
      </div>
      <ShortcutSheet open={showKeys} onClose={() => setShowKeys(false)} />
      <RewardWatcher />
      <ToastRegion />
    </MotionConfig>
  );
}
