import styles from './XPBar.module.css';

export interface XPBarProps {
  level: number;
  /** XP earned within the current level. */
  current: number;
  /** XP needed to finish the current level. */
  needed: number;
}

export function XPBar({ level, current, needed }: XPBarProps) {
  const pct = needed > 0 ? Math.min(current / needed, 1) * 100 : 0;
  return (
    <div className={styles.wrap}>
      <div className={styles.row}>
        <span className={styles.level}>Level {level}</span>
        <span>
          {current} / {needed} XP
        </span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={`Level ${level} progress`}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={current}
      >
        <div className={styles.fill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
