import { DEFAULT_SETTINGS, legacyPinyinMode, migrateSettings, useSettings } from './settings';

describe('settings store', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettings.getState().reset();
  });

  it('defaults to the paper (light) theme and 33 new words a day', () => {
    expect(useSettings.getState().theme).toBe('light');
    expect(useSettings.getState().newWordsPerDay).toBe(33);
  });

  it('updates and persists to localStorage', () => {
    useSettings.getState().update({ theme: 'light', slowRate: 0.7 });
    const saved = JSON.parse(localStorage.getItem('mandarin-sprint.settings') ?? '{}');
    expect(saved.state).toMatchObject({ theme: 'light', slowRate: 0.7 });
    expect(saved.state).not.toHaveProperty('update');
  });

  it('toggles mute and resets', () => {
    useSettings.getState().toggleMute();
    expect(useSettings.getState().muted).toBe(true);
    useSettings.getState().reset();
    expect(useSettings.getState()).toMatchObject(DEFAULT_SETTINGS);
  });
});

describe('pinyin settings from version 1', () => {
  it('moves saved settings to "after you answer" and drops the old switches', () => {
    expect(migrateSettings({ showPinyin: true, pinyinOnFront: true, theme: 'dark' }, 1)).toEqual({
      pinyinMode: 'answer',
      theme: 'dark',
    });
    expect(migrateSettings({ showPinyin: false }, 1)).toEqual({ pinyinMode: 'answer' });
    expect(migrateSettings({ pinyinMode: 'never' }, 2)).toEqual({ pinyinMode: 'never' });
  });

  it('keeps a backup file’s old choice exactly', () => {
    expect(legacyPinyinMode({ showPinyin: true, pinyinOnFront: true })).toBe('always');
    expect(legacyPinyinMode({ showPinyin: true, pinyinOnFront: false })).toBe('answer');
    expect(legacyPinyinMode({ showPinyin: false })).toBe('never');
    expect(legacyPinyinMode({})).toBeNull();
  });
});
