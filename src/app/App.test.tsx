import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  beforeEach(() => {
    window.location.hash = '#/';
  });

  it('renders the shell with main navigation', async () => {
    render(<App />);
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    for (const name of ['Today', 'Journey', 'Practice', 'Stats', 'Settings']) {
      expect(screen.getByRole('link', { name: new RegExp(name) })).toBeInTheDocument();
    }
  });

  it('shows the Today page with a session to start', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /Today’s session|All done/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start today|Practise anyway/ })).toBeInTheDocument();
  });

  it('applies the paper (light) theme by default', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: /Today’s session|All done/ });
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
