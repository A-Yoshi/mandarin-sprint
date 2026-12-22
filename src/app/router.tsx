import { createHashRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { RouteError } from './RouteError';

/**
 * Hash routing: GitHub Pages has no server rewrites, so /#/settings is the
 * only kind of deep link that never 404s. Feature pages load lazily.
 */
export const routes = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    // Shown for the moment before the first lazy page loads (and silences a router warning).
    HydrateFallback: () => null,
    children: [
      {
        index: true,
        lazy: () => import('../features/today/TodayPage').then((m) => ({ Component: m.TodayPage })),
      },
      {
        path: 'session',
        lazy: () =>
          import('../features/study/SessionPage').then((m) => ({ Component: m.SessionPage })),
      },
      {
        path: 'journey',
        lazy: () =>
          import('../features/journey/JourneyPage').then((m) => ({ Component: m.JourneyPage })),
      },
      {
        path: 'practice',
        lazy: () =>
          import('../features/practice/PracticeHub').then((m) => ({ Component: m.PracticeHub })),
      },
      {
        path: 'practice/exercises',
        lazy: () =>
          import('../features/exercises/ExercisesPage').then((m) => ({
            Component: m.ExercisesPage,
          })),
      },
      {
        path: 'practice/conversations',
        lazy: () =>
          import('../features/conversations/ConversationsPage').then((m) => ({
            Component: m.ConversationsPage,
          })),
      },
      {
        path: 'practice/conversations/:id',
        lazy: () =>
          import('../features/conversations/ConversationsPage').then((m) => ({
            Component: m.ConversationPage,
          })),
      },
      {
        path: 'practice/tones',
        lazy: () =>
          import('../features/practice/ToneTrainer').then((m) => ({ Component: m.ToneTrainer })),
      },
      {
        path: 'practice/listen',
        lazy: () =>
          import('../features/listening/ListeningPage').then((m) => ({
            Component: m.ListeningPage,
          })),
      },
      {
        path: 'practice/shadow',
        lazy: () =>
          import('../features/listening/ShadowingPage').then((m) => ({
            Component: m.ShadowingPage,
          })),
      },
      {
        path: 'practice/speak',
        lazy: () =>
          import('../features/speaking/SpeakingPage').then((m) => ({
            Component: m.SpeakingPage,
          })),
      },
      {
        path: 'practice/characters',
        lazy: () =>
          import('../features/characters/CharactersPage').then((m) => ({
            Component: m.CharactersPage,
          })),
      },
      {
        path: 'practice/characters/:char',
        lazy: () =>
          import('../features/characters/CharactersPage').then((m) => ({
            Component: m.CharacterDetailPage,
          })),
      },
      {
        path: 'practice/chart',
        lazy: () =>
          import('../features/practice/PinyinChartPage').then((m) => ({
            Component: m.PinyinChartPage,
          })),
      },
      {
        path: 'missions',
        lazy: () =>
          import('../features/missions/MissionsPage').then((m) => ({ Component: m.MissionsPage })),
      },
      {
        path: 'missions/:id',
        lazy: () =>
          import('../features/missions/MissionsPage').then((m) => ({ Component: m.MissionPage })),
      },
      {
        path: 'reading',
        lazy: () =>
          import('../features/missions/ReadingPage').then((m) => ({ Component: m.ReadingPage })),
      },
      {
        path: 'reading/:id',
        lazy: () =>
          import('../features/missions/ReadingPage').then((m) => ({ Component: m.PassagePage })),
      },
      {
        path: 'bootcamp',
        lazy: () =>
          import('../features/bootcamp/BootcampHome').then((m) => ({ Component: m.BootcampHome })),
      },
      {
        path: 'bootcamp/:day',
        lazy: () =>
          import('../features/bootcamp/BootcampDayPage').then((m) => ({
            Component: m.BootcampDayPage,
          })),
      },
      {
        path: 'stats',
        lazy: () => import('../features/stats/StatsPage').then((m) => ({ Component: m.StatsPage })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('../features/settings/SettingsPage').then((m) => ({ Component: m.SettingsPage })),
      },
      {
        path: 'lab',
        lazy: () => import('../features/lab/LabPage').then((m) => ({ Component: m.LabPage })),
      },
    ],
  },
];

export const createRouter = () => createHashRouter(routes);
