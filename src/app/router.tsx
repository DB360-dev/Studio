import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { RequireAuth, RedirectIfSignedIn } from '@/features/auth/RequireAuth'
import { Loading } from '@/components/common/EmptyState'

// Route-level code splitting: the review queue never ships to a publisher
// who only opens the scheduling screen.
const SignIn       = lazy(() => import('@/features/auth/SignInPage'))
const Join         = lazy(() => import('@/features/auth/JoinPage'))
const Dashboard    = lazy(() => import('@/features/dashboard/DashboardPage'))
const Products     = lazy(() => import('@/features/products/ProductsPage'))
const ProductDetail= lazy(() => import('@/features/products/ProductDetailPage'))
const Generation   = lazy(() => import('@/features/generation/GenerationPage'))
const BatchDetail  = lazy(() => import('@/features/generation/BatchDetailPage'))
const Review       = lazy(() => import('@/features/review/ReviewQueuePage'))
const Videos       = lazy(() => import('@/features/videos/VideosPage'))
const Publishing   = lazy(() => import('@/features/publishing/PublishingPage'))
const Presets      = lazy(() => import('@/features/generation/PresetsPage'))
const Team         = lazy(() => import('@/features/team/TeamPage'))

const page = (el: React.ReactNode) => <Suspense fallback={<Loading rows={4} />}>{el}</Suspense>

export const router = createBrowserRouter([
  // Public. A signed-in user landing here is bounced to the dashboard.
  { path: '/signin', element: <RedirectIfSignedIn>{page(<SignIn />)}</RedirectIfSignedIn> },
  { path: '/join',   element: <RedirectIfSignedIn>{page(<Join />)}</RedirectIfSignedIn> },

  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true,               element: page(<Dashboard />) },
      { path: 'products',          element: page(<Products />) },
      { path: 'products/:id',      element: page(<ProductDetail />) },
      { path: 'generation',        element: page(<Generation />) },
      { path: 'generation/:id',    element: page(<BatchDetail />) },
      { path: 'review',            element: page(<Review />) },
      { path: 'videos',            element: page(<Videos />) },
      { path: 'publishing',        element: page(<Publishing />) },
      { path: 'presets',           element: page(<Presets />) },
      { path: 'team',              element: page(<Team />) },
      { path: '*',                 element: <p className="text-[13px] text-muted">That page does not exist.</p> },
    ],
  },
])
