import { Card } from '../../ui/Card';

export function ComingSoon({ title, phase, what }: { title: string; phase: number; what: string }) {
  return (
    <div className="anim-fade-in" style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <h1 style={{ fontSize: 'var(--text-2xl)' }}>{title}</h1>
      <Card>
        <p style={{ margin: 0 }}>{what}</p>
        <p style={{ margin: '8px 0 0', color: 'var(--text-faint)', fontSize: 'var(--text-sm)' }}>
          Arrives in phase {phase}.
        </p>
      </Card>
    </div>
  );
}
