/** A keyboard key hint. Inherits its color, so it works on any button. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      style={{
        display: 'inline-block',
        minWidth: 24,
        padding: '1px 6px',
        borderRadius: 3,
        border: '1px solid currentColor',
        opacity: 0.7,
        background: 'transparent',
        color: 'inherit',
        fontFamily: 'var(--font-ui)',
        fontSize: 'var(--text-xs)',
        fontWeight: 500,
        lineHeight: 1.4,
        textAlign: 'center',
      }}
    >
      {children}
    </kbd>
  );
}
