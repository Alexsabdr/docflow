import type { Person } from '@/shared/api';
import styles from './Initials.module.css';

/** Colour comes from the department, so people of one department look related on the route. */
function hue(department: string): number {
  let h = 0;
  for (const c of department) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function initials(fullName: string): string {
  const [last = '', first = ''] = fullName.split(/\s+/);
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

export function Initials({ person, size = 32 }: { person: Pick<Person, 'fullName' | 'department'>; size?: number }) {
  return (
    <span
      className={styles.initials}
      style={
        { width: size, height: size, fontSize: size * 0.38, '--hue': hue(person.department) } as React.CSSProperties
      }
      aria-hidden
    >
      {initials(person.fullName)}
    </span>
  );
}
