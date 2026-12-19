import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { connectAudio, connectTheme } from '../state/audioBridge';
import { useProgress } from '../state/progress';
import { createRouter } from './router';

export function App() {
  const [router] = useState(createRouter);
  useEffect(() => {
    const offTheme = connectTheme();
    const offAudio = connectAudio();
    void useProgress.getState().init();
    return () => {
      offTheme();
      offAudio();
    };
  }, []);
  return <RouterProvider router={router} />;
}
