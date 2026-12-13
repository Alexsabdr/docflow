import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Initials } from '@/entities/person';
import { useSession } from '@/entities/session';
import { Button, Field } from '@/shared/ui';
import styles from './LoginPage.module.css';

/** The people of the demo company, the same as the backend seeds. Everyone's password is "demo". */
const STAFF = [
  {
    login: 'ivanov',
    fullName: 'Иванов Пётр Сергеевич',
    position: 'Менеджер по закупкам',
    department: 'Отдел закупок',
    role: 'автор договоров',
  },
  {
    login: 'petrova',
    fullName: 'Петрова Анна Викторовна',
    position: 'Ведущий юрист',
    department: 'Юридический отдел',
    role: 'согласует',
  },
  {
    login: 'sidorov',
    fullName: 'Сидоров Олег Ильич',
    position: 'Финансовый контролёр',
    department: 'Финансовая служба',
    role: 'согласует',
  },
  {
    login: 'belova',
    fullName: 'Белова Ирина Николаевна',
    position: 'Специалист по безопасности',
    department: 'Служба безопасности',
    role: 'согласует',
  },
  {
    login: 'kovaleva',
    fullName: 'Ковалёва Мария Андреевна',
    position: 'Операционный директор',
    department: 'Дирекция',
    role: 'утверждает',
  },
  {
    login: 'orlova',
    fullName: 'Орлова Нина Павловна',
    position: 'Делопроизводитель',
    department: 'Канцелярия',
    role: 'регистрирует',
  },
];

export default function LoginPage() {
  const { login } = useSession();
  const navigate = useNavigate();
  const [form, setForm] = useState({ login: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function enter(name: string, password: string) {
    setBusy(name);
    setError(null);
    try {
      await login(name, password);
      navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось войти');
    } finally {
      setBusy(null);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    enter(form.login, form.password);
  }

  return (
    <div className={styles.page}>
      <section className={styles.intro}>
        <h1>
          Docflow
          <span>согласование документов</span>
        </h1>
        <p>
          Договор идёт по маршруту: юристы, финансы, директор. Каждый ставит визу или возвращает с причиной, канцелярия
          присваивает номер. Персональные данные подсвечиваются и вырезаются из копий для внешних адресатов.
        </p>
        <h2>Войти как сотрудник</h2>
        <ul className={styles.passes}>
          {STAFF.map((p) => (
            <li key={p.login}>
              <button type="button" className={styles.pass} onClick={() => enter(p.login, 'demo')} disabled={!!busy}>
                <span className={styles.clip} aria-hidden />
                <Initials person={p} size={40} />
                <span className={styles.passText}>
                  <strong>{p.fullName.split(' ').slice(0, 2).join(' ')}</strong>
                  <small>{p.position}</small>
                  <em>{busy === p.login ? 'входим…' : p.role}</em>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <form className={styles.form} onSubmit={submit}>
        <h2>Вход по логину</h2>
        <Field
          label="Логин"
          autoComplete="username"
          value={form.login}
          onChange={(e) => setForm({ ...form, login: e.target.value })}
          required
        />
        <Field
          label="Пароль"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          hint="У демо-сотрудников пароль demo"
          error={error}
          required
        />
        <Button type="submit" variant="primary" busy={busy === form.login}>
          Войти
        </Button>
      </form>
    </div>
  );
}
