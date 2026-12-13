import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { documentKeys, TYPE_LABEL } from '@/entities/document';
import { useSession } from '@/entities/session';
import { PersonalDataPanel, usePersonalData } from '@/features/personal-data';
import {
  addApprover,
  addStage,
  Directory,
  fromTemplate,
  inRoute,
  moveStage,
  problems,
  removeApprover,
  removeStage,
  RouteEditor,
  toggleMode,
  toRequest,
  type DraftStage,
  type StageActions,
} from '@/features/route-editor';
import { api, documentTypes, type Details, type DocumentDraft, type DocumentType, type Person } from '@/shared/api';
import { applyMasks } from '@/shared/lib/highlight';
import { Button, Failure, Loading } from '@/shared/ui';
import styles from './EditorPage.module.css';

type Step = 'text' | 'route';

const EMPTY: DocumentDraft = { type: 'CONTRACT', title: '', body: '' };

/** The route a rejected document went on last time: the usual wish is to send it the same way. */
function lastRoute(details: Details): DraftStage[] {
  const last = details.rounds.at(-1);
  return last
    ? fromTemplate(last.stages.map((s) => ({ mode: s.mode, approvers: s.approvals.map((a) => a.approver) })))
    : [];
}

export default function EditorPage() {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const existing = useQuery({ queryKey: documentKeys.one(id ?? 0), queryFn: () => api().document(id!), enabled: !!id });

  if (id && existing.isPending) return <Loading />;
  if (existing.error) return <Failure error={existing.error} onRetry={() => existing.refetch()} />;
  if (existing.data && !existing.data.can.edit) {
    return (
      <Failure error={new Error('Этот документ сейчас нельзя изменить: он на согласовании или уже согласован.')} />
    );
  }
  // Remounted per document, so the form starts from what was loaded and later refetches do not overwrite typing.
  return <Editor key={id ?? 'new'} id={id} loaded={existing.data ?? null} />;
}

function Editor({ id, loaded }: { id: number | null; loaded: Details | null }) {
  const [search, setSearch] = useSearchParams();
  const step: Step = search.get('step') === 'route' && id ? 'route' : 'text';
  const navigate = useNavigate();
  const queries = useQueryClient();
  const { user } = useSession();

  const initial = loaded ? { type: loaded.summary.type, title: loaded.summary.title, body: loaded.body } : EMPTY;
  const [draft, setDraft] = useState<DocumentDraft>(initial);
  const [saved, setSaved] = useState<DocumentDraft>(initial);
  const [version, setVersion] = useState(loaded?.version ?? 0);
  const [edited, setEdited] = useState<DraftStage[] | null>(() => (loaded?.rounds.length ? lastRoute(loaded) : null));
  const [selected, setSelected] = useState<string | null>(null);
  const [checkPii, setCheckPii] = useState(false);

  const dirty = draft.type !== saved.type || draft.title !== saved.title || draft.body !== saved.body;
  const pii = usePersonalData(id ?? 0, checkPii && !!id && !dirty);
  const people = useQuery({ queryKey: ['employees'], queryFn: () => api().employees(), staleTime: Infinity });
  const template = useQuery({
    queryKey: ['route-template', draft.type],
    queryFn: () => api().routeTemplate(draft.type),
    enabled: !!id,
  });
  // Until the author touches the route, it is the template of the document's type.
  const fromType = useMemo(() => (template.data ? fromTemplate(template.data) : null), [template.data]);
  const stages = edited ?? fromType;
  const setStages = (change: (s: DraftStage[]) => DraftStage[]) => setEdited(change(stages ?? []));

  const save = useMutation({
    mutationFn: async () => {
      if (!id) return api().create(draft);
      return api().edit(id, version, draft);
    },
    onSuccess: (details) => {
      queries.setQueryData(documentKeys.one(details.summary.id), details);
      queries.invalidateQueries({ queryKey: documentKeys.all });
      setSaved(draft);
      setVersion(details.version);
      if (!id) navigate(`/documents/${details.summary.id}/edit`, { replace: true });
    },
  });

  const submit = useMutation({
    mutationFn: async () => {
      if (dirty) await save.mutateAsync();
      return api().submit(id!, toRequest(stages ?? []));
    },
    onSuccess: (details) => {
      queries.setQueryData(documentKeys.one(details.summary.id), details);
      queries.invalidateQueries({ queryKey: documentKeys.all });
      queries.invalidateQueries({ queryKey: ['notifications'] });
      navigate(`/documents/${details.summary.id}`, { replace: true });
    },
  });

  const author: Person | null = loaded
    ? loaded.summary.author
    : user && { id: user.id, name: user.name, fullName: user.fullName, position: user.position, department: '' };

  const person = (personId: number) => people.data?.find((p) => p.id === personId);
  const actions: StageActions = {
    onDrop: (stageKey, personId) => {
      const p = person(personId);
      if (!p || p.id === author?.id) return;
      setStages((s) => (stageKey ? addApprover(s, stageKey, p) : addStage(s, p)));
    },
    onRemovePerson: (stageKey, personId) => setStages((s) => removeApprover(s, stageKey, personId)),
    onToggleMode: (stageKey) => setStages((s) => toggleMode(s, stageKey)),
    onMove: (stageKey, by) => setStages((s) => moveStage(s, stageKey, by)),
    onRemoveStage: (stageKey) => setStages((s) => removeStage(s, stageKey)),
    onSelect: setSelected,
    onAddStage: () =>
      setStages((s) => {
        const next = addStage(s);
        setSelected(next.at(-1)!.key);
        return next;
      }),
  };

  const routeProblems = problems(stages ?? [], author?.id ?? 0);
  const textReady = draft.title.trim() && draft.body.trim();
  const goRoute = () => setSearch({ step: 'route' }, { replace: false });
  const resubmission = (loaded?.rounds.length ?? 0) > 0;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>{id ? (resubmission ? 'Доработка документа' : 'Черновик') : 'Новый документ'}</h1>
        <ol className={styles.steps}>
          <li aria-current={step === 'text' ? 'step' : undefined}>
            <button type="button" onClick={() => setSearch({}, { replace: false })}>
              <span>1</span> Текст
            </button>
          </li>
          <li aria-current={step === 'route' ? 'step' : undefined}>
            <button type="button" disabled={!id} onClick={goRoute}>
              <span>2</span> Маршрут
            </button>
          </li>
        </ol>
      </header>

      {step === 'text' ? (
        <div className={styles.textStep}>
          <article className={styles.paper}>
            <div className={styles.types} role="radiogroup" aria-label="Вид документа">
              {documentTypes.map((t: DocumentType) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={draft.type === t}
                  onClick={() => setDraft({ ...draft, type: t })}
                >
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
            <input
              className={styles.title}
              placeholder="Заголовок документа"
              aria-label="Заголовок"
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
            <label className="visually-hidden" htmlFor="body">
              Текст документа
            </label>
            <textarea
              id="body"
              className={styles.body}
              placeholder="Текст документа…"
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </article>

          <aside className={styles.side}>
            <section className={styles.card}>
              <div className={styles.saveState}>
                {dirty ? 'Есть несохранённые изменения' : id ? 'Сохранено' : 'Ещё не сохранено'}
              </div>
              <div className={styles.actions}>
                <Button
                  variant="primary"
                  disabled={!textReady || (!dirty && !!id)}
                  busy={save.isPending}
                  onClick={() => save.mutate()}
                >
                  Сохранить
                </Button>
                {id && (
                  <Button
                    variant="secondary"
                    disabled={!textReady}
                    busy={save.isPending}
                    onClick={async () => {
                      if (dirty) await save.mutateAsync();
                      goRoute();
                    }}
                  >
                    К маршруту →
                  </Button>
                )}
              </div>
              {save.error && <p className={styles.error}>{save.error.message}</p>}
            </section>

            <section className={styles.card}>
              <h3>Персональные данные</h3>
              {!id ? (
                <p className={styles.muted}>
                  Сохраните черновик, и текст можно будет проверить на ИНН, СНИЛС, паспорта и телефоны.
                </p>
              ) : dirty ? (
                <p className={styles.muted}>Сохраните изменения, чтобы проверить текущий текст.</p>
              ) : !checkPii ? (
                <Button variant="secondary" onClick={() => setCheckPii(true)}>
                  Проверить текст
                </Button>
              ) : (
                <PersonalDataPanel
                  findings={pii.data}
                  loading={pii.isPending}
                  error={pii.error}
                  onMask={() => {
                    if (pii.data) setDraft({ ...draft, body: applyMasks(draft.body, pii.data) });
                    setCheckPii(false);
                  }}
                />
              )}
            </section>
          </aside>
        </div>
      ) : (
        <div className={styles.routeStep}>
          <div className={styles.routeMain}>
            <p className={styles.lead}>
              Документ идёт по этапам слева направо. На одном этапе несколько человек согласуют параллельно: нужны визы
              всех или достаточно одной. Перетащите сотрудника на этап или на «Новый этап»; длинный маршрут сдвигается
              мышью.
            </p>
            {stages && author && (
              <RouteEditor author={author} stages={stages} selectedKey={selected} actions={actions} />
            )}
            <div className={styles.routeBar}>
              <div className={styles.routeInfo}>
                {routeProblems.length ? (
                  <span className={styles.error}>{routeProblems[0]}</span>
                ) : (
                  <span className={styles.muted}>
                    Этапов: {stages?.length}. На каждый этап — сутки, просрочку увидят согласующий и автор.
                  </span>
                )}
              </div>
              <Button
                variant="quiet"
                disabled={!template.data?.length}
                onClick={() => template.data && setEdited(fromTemplate(template.data))}
              >
                Типовой маршрут
              </Button>
              <Button
                variant="primary"
                disabled={routeProblems.length > 0}
                busy={submit.isPending}
                onClick={() => submit.mutate()}
              >
                {resubmission ? 'Отправить новую редакцию' : 'Отправить на согласование'}
              </Button>
            </div>
            {submit.error && <p className={styles.error}>{submit.error.message}</p>}
          </div>
          <aside className={styles.directory}>
            <h3>Сотрудники</h3>
            {people.data && author ? (
              <Directory
                people={people.data}
                authorId={author.id}
                isInRoute={(pid) => inRoute(stages ?? [], pid)}
                pickLabel="Добавить на этап"
                onPick={(p) =>
                  actions.onDrop(
                    selected && stages?.some((s) => s.key === selected) ? selected : (stages?.at(-1)?.key ?? null),
                    p.id,
                  )
                }
              />
            ) : (
              <Loading />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
