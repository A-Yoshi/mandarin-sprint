import { Link, type LinkProps } from 'react-router-dom';
import styles from './Button.module.css';

export interface ButtonLinkProps extends LinkProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'reward';
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
}

/** A router link styled as a button (no nested interactive elements). */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  block,
  className,
  ...rest
}: ButtonLinkProps) {
  const classes = [
    styles.button,
    styles[variant],
    size !== 'md' && styles[size],
    block && styles.block,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <Link className={classes} style={{ textDecoration: 'none' }} {...rest} />;
}
