import { lazy, Suspense, type ReactNode } from 'react';
import { createHashRouter, Navigate } from 'react-router';
import { useSession } from '@/entities/session';
import { Loading } from '@/shared/ui';
import { AppLayout } from './layout/AppLayout';

const LoginPage = lazy(() => import('@/pages/login/LoginPage'));
const InboxPage = lazy(() => import('@/pages/inbox/InboxPage'));
const DocumentsPage = lazy(() => import('@/pages/documents/DocumentsPage'));
const DocumentPage = lazy(() => import('@/pages/document/DocumentPage'));
const EditorPage = lazy(() => import('@/pages/editor/EditorPage'));
const RegistryPage = lazy(() => import('@/pages/registry/RegistryPage'));

function Guard({ clerk, children }: { clerk?: boolean; children: ReactNode }) {
  const { user } = useSession();
  if (!user) return <Navigate to="/login" replace />;
  if (clerk && user.role !== 'CLERK') return <Navigate to="/" replace />;
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}

/** The clerk starts the day at the registry; everyone else at their inbox. */
function Home() {
  const { user } = useSession();
  if (user?.role === 'CLERK') return <Navigate to="/registry" replace />;
  return (
    <Guard>
      <InboxPage />
    </Guard>
  );
}

function LoginRoute() {
  const { user } = useSession();
  if (user) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}

const guarded = (page: ReactNode, clerk = false) => <Guard clerk={clerk}>{page}</Guard>;

// Hash routing: the demo is served from GitHub Pages, which cannot rewrite deep links to index.html.
export const router = createHashRouter([
  { path: '/login', element: <LoginRoute /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'inbox', element: guarded(<InboxPage />) },
      { path: 'documents', element: guarded(<DocumentsPage />) },
      { path: 'documents/new', element: guarded(<EditorPage />) },
      { path: 'documents/:id', element: guarded(<DocumentPage />) },
      { path: 'documents/:id/edit', element: guarded(<EditorPage />) },
      { path: 'registry', element: guarded(<RegistryPage />, true) },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
