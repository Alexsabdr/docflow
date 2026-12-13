import { useMemo, useState } from 'react';
import { Initials } from '@/entities/person';
import type { Person } from '@/shared/api';
import { PERSON_MIME } from './dnd';
import styles from './Directory.module.css';

interface Props {
  people: Person[];
  authorId: number;
  isInRoute: (id: number) => boolean;
  onPick: (person: Person) => void;
  pickLabel: string;
}

/** The staff list grouped by department; drag a person onto a stage, or press the button to add them. */
export function Directory({ people, authorId, isInRoute, onPick, pickLabel }: Props) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = people.filter((p) => !q || `${p.fullName} ${p.position} ${p.department}`.toLowerCase().includes(q));
    const map = new Map<string, Person[]>();
    found.forEach((p) => map.set(p.department, [...(map.get(p.department) ?? []), p]));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'ru'));
  }, [people, query]);

  return (
    <div className={styles.directory}>
      <input
        className={styles.search}
        type="search"
        placeholder="Найти сотрудника"
        aria-label="Найти сотрудника"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className={styles.groups}>
        {groups.map(([department, list]) => (
          <section key={department}>
            <h4>{department}</h4>
            <ul>
              {list.map((p) => {
                const author = p.id === authorId;
                const used = isInRoute(p.id);
                return (
                  <li
                    key={p.id}
                    className={`${styles.person} ${used ? styles.used : ''}`}
                    draggable={!author}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(PERSON_MIME, String(p.id));
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                  >
                    <Initials person={p} size={30} />
                    <span className={styles.text}>
                      <strong>{p.name}</strong>
                      <small>{author ? 'автор документа' : used ? 'уже в маршруте' : p.position}</small>
                    </span>
                    {!author && (
                      <button type="button" onClick={() => onPick(p)} aria-label={`${pickLabel}: ${p.name}`}>
                        +
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
