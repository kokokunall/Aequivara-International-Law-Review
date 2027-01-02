import React from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import {
  ArchivePage,
  CurrentIssuePage,
  PaperDetailPage,
  PreviousIssuesPage,
} from './pages/JournalPages';
import { ResearchPage } from './pages/ResearchPage';
import { BlogDetailPage, BlogsPage } from './pages/BlogsPage';
import { LegalNewsDetailPage, LegalNewsPage } from './pages/LegalNewsPage';
import { VisibilityPage } from './pages/VisibilityPage';
import {
  AboutPage,
  AimsScopePage,
  AuthorGuidelinesPage,
  ContactPage,
  EditorialBoardPage,
  FounderProfilePage,
  InternshipsPage,
  PolicyDocumentPage,
} from './pages/InstitutionalPages';
import { ApplyEditorPage } from './pages/ApplyEditorPage';
import {
  AuthPage,
  EditorActivationPage,
  FounderActivationPage,
} from './pages/AuthPages';
import { AuthorDashboard } from './pages/AuthorDashboard';
import { EditorDashboard } from './pages/EditorDashboard';
import { FounderDashboard } from './pages/FounderDashboard';

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function RouterView() {
  const { pathname, navigate } = useApp();
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (cleanPath === '/') return <HomePage />;
  if (cleanPath === '/about') return <AboutPage />;
  if (cleanPath === '/aims-and-scope') return <AimsScopePage />;
  if (cleanPath === '/editorial-board') return <EditorialBoardPage />;
  if (cleanPath === '/author-guidelines') return <AuthorGuidelinesPage />;
  if (cleanPath === '/internships') return <InternshipsPage />;
  if (cleanPath === '/publication-ethics') return <PolicyDocumentPage type="ethics" />;
  if (cleanPath === '/peer-review-policy') return <PolicyDocumentPage type="peer-review" />;
  if (cleanPath === '/publication-charges') return <PolicyDocumentPage type="charges" />;
  if (cleanPath === '/privacy-policy') return <PolicyDocumentPage type="privacy" />;
  if (cleanPath === '/terms') return <PolicyDocumentPage type="terms" />;
  if (cleanPath === '/copyright-policy') return <PolicyDocumentPage type="copyright" />;
  if (cleanPath === '/plagiarism-policy') return <PolicyDocumentPage type="plagiarism" />;
  if (cleanPath === '/retraction-policy') return <PolicyDocumentPage type="retraction" />;
  if (cleanPath === '/founder') return <FounderProfilePage />;
  if (cleanPath === '/contact') return <ContactPage />;
  if (cleanPath === '/apply-editor') return <ApplyEditorPage />;
  if (cleanPath === '/visibility-assistance') return <VisibilityPage />;
  if (cleanPath === '/research') return <ResearchPage />;
  if (cleanPath.startsWith('/research/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/research/'.length));
    return <PaperDetailPage slug={slug} />;
  }
  if (cleanPath === '/daily-blogs' || cleanPath === '/blogs') return <BlogsPage />;
  if (cleanPath.startsWith('/daily-blogs/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/daily-blogs/'.length));
    return <BlogDetailPage slug={slug} />;
  }
  if (cleanPath.startsWith('/blogs/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/blogs/'.length));
    return <BlogDetailPage slug={slug} />;
  }
  if (cleanPath === '/legal-news' || cleanPath === '/news') return <LegalNewsPage />;
  if (cleanPath.startsWith('/legal-news/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/legal-news/'.length));
    return <LegalNewsDetailPage slug={slug} />;
  }
  if (cleanPath.startsWith('/news/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/news/'.length));
    return <LegalNewsDetailPage slug={slug} />;
  }
  if (cleanPath === '/current-issue') return <CurrentIssuePage />;
  if (cleanPath === '/previous-issues') return <PreviousIssuesPage />;
  if (cleanPath === '/archive') return <ArchivePage />;
  if (cleanPath === '/articles') return <ArchivePage onlyArticles />;

  if (cleanPath.startsWith('/paper/')) {
    const slug = safeDecodeSegment(cleanPath.slice('/paper/'.length));
    return <PaperDetailPage slug={slug} />;
  }

  if (cleanPath === '/auth' || cleanPath === '/login') return <AuthPage defaultTab="login" />;
  if (cleanPath === '/register') return <AuthPage defaultTab="register" />;
  if (cleanPath === '/founder-activation') return <FounderActivationPage />;
  if (cleanPath === '/activate-editor') return <EditorActivationPage />;

  if (cleanPath === '/submit' || cleanPath === '/submit-manuscript') {
    return <AuthorDashboard openSubmitImmediately />;
  }
  if (cleanPath === '/dashboard' || cleanPath === '/dashboard/author') return <AuthorDashboard />;
  if (cleanPath === '/dashboard/editor') return <EditorDashboard />;
  if (cleanPath === '/founder-console' || cleanPath === '/dashboard/founder') {
    return <FounderDashboard />;
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="font-serif text-4xl font-semibold text-[#0B192C]">Page Not Found</h1>
      <p className="text-sm text-[#5B6676]">
        The requested Aequivara International Law Review page could not be located.
      </p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
      >
        Return to Homepage
      </button>
    </div>
  );
}

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode; onResetHome: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onResetHome: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Unable to Display This Page
          </h1>
          <p className="text-sm text-[#5B6676]">
            The page encountered an unexpected issue while rendering. Please reload or return to
            the journal homepage.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C]/30 text-[#0B192C] bg-white cursor-pointer"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onResetHome();
              }}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              Return to Homepage
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function IsolatedRouterView() {
  const { pathname, navigate } = useApp();
  return (
    <RouteErrorBoundary key={pathname} onResetHome={() => navigate('/')}>
      <RouterView />
    </RouteErrorBoundary>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected display error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#161B24] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5DEC9] p-8 space-y-4 text-center shadow-sm">
            <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Aequivara International Law Review
            </h1>
            <p className="text-sm text-[#5B6676]">
              The page encountered an unexpected issue while rendering. Please reload or return to
              the journal homepage.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  if (window.location.hash.startsWith('#/')) {
                    window.location.hash = '#/';
                    window.location.reload();
                  } else {
                    window.location.assign('/');
                  }
                }}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                Return to Homepage
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <Layout>
          <IsolatedRouterView />
        </Layout>
        <Analytics />
      </AppProvider>
    </AppErrorBoundary>
  );
}
