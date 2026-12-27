import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  apiRequest,
  getAuthToken,
  setAuthToken,
  type PublicBootstrapData,
  type UserProfile,
} from '../lib/api';
import { BRAND } from '../lib/constants';
import { auth } from '../lib/firebase';
import {
  mapPublishedManuscriptToPaperSummary,
  subscribePublishedManuscripts,
  testFirestoreConnection,
} from '../lib/editorialService';
import type { FirestoreManuscript } from '../lib/editorialTypes';
import { mergePublishedPapers } from '../lib/editorialUtils';
import { buildFirebaseUserProfile } from '../lib/firebaseAuthErrors';

function getMountBase(): string {
  if (typeof window === 'undefined') return '';
  const envBase = import.meta.env.BASE_URL;
  if (typeof envBase === 'string' && envBase.startsWith('/') && envBase !== '/') {
    return envBase.replace(/\/+$/, '');
  }
  if (typeof document !== 'undefined') {
    const scripts = document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]');
    for (const script of scripts) {
      try {
        const parsed = new URL(script.src, window.location.href);
        const assetsIdx = parsed.pathname.indexOf('/assets/');
        if (assetsIdx > 0) {
          return parsed.pathname.slice(0, assetsIdx).replace(/\/+$/, '');
        }
      } catch {
        // ignore invalid script src
      }
    }
  }
  return '';
}

function hasConfiguredApiBase(): boolean {
  const apiBase = (import.meta.env as Record<string, unknown>).VITE_API_BASE_URL;
  return typeof apiBase === 'string' && /^https?:\/\//i.test(apiBase.trim());
}

function isStaticDeployment(): boolean {
  if (typeof window === 'undefined') return false;
  if (hasConfiguredApiBase()) return false;
  const host = window.location.hostname.toLowerCase();
  const staticFlag = (import.meta.env as Record<string, unknown>).VITE_STATIC_MODE === 'true';
  return (
    staticFlag ||
    host.endsWith('.github.io') ||
    window.location.protocol === 'file:' ||
    getMountBase() !== ''
  );
}

function shouldUseHashRouting(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    isStaticDeployment() ||
    host.endsWith('.github.io') ||
    window.location.protocol === 'file:' ||
    getMountBase() !== '' ||
    window.location.hash.startsWith('#/')
  );
}

function readCurrentRoute(): { pathname: string; search: string } {
  if (typeof window === 'undefined') return { pathname: '/', search: '' };
  if (window.location.hash.startsWith('#/')) {
    const raw = window.location.hash.slice(1);
    const [p, q] = raw.split('?');
    return { pathname: p || '/', search: q ? `?${q}` : '' };
  }
  let pathname = window.location.pathname || '/';
  const mountBase = getMountBase();
  if (mountBase && (pathname === mountBase || pathname.startsWith(`${mountBase}/`))) {
    pathname = pathname.slice(mountBase.length) || '/';
  }
  if (shouldUseHashRouting() && (pathname === '' || pathname === '/')) {
    return { pathname: '/', search: window.location.search || '' };
  }
  return {
    pathname: pathname || '/',
    search: window.location.search || '',
  };
}

const STATIC_FALLBACK_BOOTSTRAP: PublicBootstrapData = {
  isStaticFallback: true,
  founderActivated: false,
  founderPasswordConfigured: false,
  founderCodeRequired: false,
  smtpConfigured: false,
  settings: {
    editorialEmail: BRAND.defaultEditorialEmail,
    founderBio:
      "Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of Aequivara International Law Review (AILR), published under Koko Legal Publications. He is the author of It's Okk Koko – An Incomplete Tale, a literary work exploring emotions, relationships, and the complexities of incomplete stories. His debut book has achieved over 3,000 sales, reflecting its growing readership.\n\nAlongside his literary work, Kunal has authored 10 published articles in respected journals and legal publications, contributing to discussions on law, research, and contemporary issues. With a strong interest in legal scholarship, scholarly publishing, and meaningful writing, he aims to create opportunities for emerging researchers and promote intellectual expression through academic platforms.",
    founderWebsite: '',
    founderLinkedin: '',
    founderOrcid: '',
    founderPhotoFileId: '',
    issnNotice: BRAND.issn,
    callForPapersActive: true,
    callForPapersDeadline: 'Rolling Submissions — Inaugural Volume 1, Issue 1',
    callForPapersSummary:
      'Aequivara International Law Review invites original, unpublished research papers, case commentaries, legislative analyses, and legal articles from scholars, practitioners, and students of law across all fifteen core domains of legal research.',
    paymentInstructions:
      'Website publication on Aequivara International Law Review is 100% FREE (₹0). For optional Platform Assistance, choose an individual service (SSRN ₹599, Academia.edu ₹299, Scribd ₹249, Zenodo ₹399, Figshare ₹399, Google Scholar Discoverability Guidance ₹249) or a combined package (Academic Sharing ₹499, Research Repository ₹699, Research Submission ₹1,099, Complete Research Visibility ₹1,699). Scan the official UPI QR Code, pay directly to UPI ID kunalgameing20050830@oksbi, or transfer via Bank IMPS/NEFT and submit your UTR payment reference.',
  },
  issues: [
    {
      id: 1,
      volume: 1,
      issue_number: 1,
      title: 'Inaugural Issue — Foundations of Contemporary Legal Scholarship',
      season_year: '2026 · Volume I',
      publication_date: '2026-01-15',
      cover_subtitle: 'International Academic Legal Research & Jurisprudence',
      editorial_note:
        'Volume 1, Issue 1 marks the official launch of Aequivara International Law Review (AILR), published by Koko Legal Publications. Submissions are open for double-blind peer review.',
      is_current: 1,
      status: 'published',
      paper_count: 1,
    },
  ],
  publishedPapers: [
    {
      id: 1,
      tracking_id: 'AILR-2026-0001',
      slug: 'founding-editorial-note-aequivara-international-law-review',
      author_name: BRAND.founder,
      author_affiliation: 'Founder & Publisher, Koko Legal Publications',
      author_bio:
        "Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of Aequivara International Law Review (AILR), published under Koko Legal Publications. He is the author of It's Okk Koko – An Incomplete Tale, a literary work exploring emotions, relationships, and the complexities of incomplete stories. His debut book has achieved over 3,000 sales, reflecting its growing readership.",
      co_authors: [],
      content_type: 'legal_article',
      category: 'Jurisprudence',
      title: 'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
      abstract:
        'This inaugural editorial note introduces the institutional mission, editorial independence, double-blind peer-review commitment, and scholarly scope of Aequivara International Law Review (AILR), inspired by the Latin ideal of equality, fairness, and justice, published by Koko Legal Publications.',
      keywords:
        'Aequivara International Law Review, AILR, Legal Scholarship, Jurisprudence, Editorial Independence, Open Legal Discourse',
      body_text:
        'Aequivara International Law Review (AILR) is established by Koko Legal Publications as an international academic legal research journal dedicated to advancing justice through knowledge and critical jurisprudential inquiry. Its name draws from the Latin concept of equality, fairness, and justice.\n\nI. Institutional Purpose\n\nLegal systems evolve through sustained dialogue between constitutional principles, statutory interpretation, judicial reasoning, and contemporary societal change. Aequivara International Law Review seeks to provide a transparent, rigorous, and internationally presentable forum where scholars, legal practitioners, researchers, and law students may engage with pressing questions of law across domestic, comparative, and international domains.\n\nII. Commitment to Editorial Integrity\n\nEvery scholarly submission to Aequivara International Law Review undergoes structured editorial screening and double-blind peer review prior to final publication approval. Editorial decisions rest exclusively on originality, analytical depth, methodological clarity, and scholarly merit.\n\nIII. Invitation to the Legal Community\n\nWith Volume 1, Issue 1, Aequivara International Law Review formally opens its pages to original research papers, legal articles, legislative commentaries, and analytical legal blogs across fifteen foundational and emerging areas of law.',
      file_id: null,
      file_name: '',
      publication_tier: 'free_website',
      payment_status: 'not_applicable',
      is_daily_news: 0,
      news_date: '',
      issue_id: 1,
      published_at: '2026-01-15T00:00:00.000Z',
      volume: 1,
      issue_number: 1,
      issue_title: 'Inaugural Issue — Foundations of Contemporary Legal Scholarship',
      season_year: '2026 · Volume I',
    },
  ],
  editorialBoard: [],
  announcements: [
    {
      id: 1,
      title: 'Call for Papers — Volume 1, Issue 1 (Inaugural Issue)',
      body: 'Aequivara International Law Review (AILR) invites original manuscripts across Constitutional Law, Corporate Law, International Law, Cyber Law, Jurisprudence, and all 15 legal research categories. Website publication is free.',
      created_at: '2026-01-15T00:00:00.000Z',
    },
  ],
};

interface AppContextValue {
  pathname: string;
  search: string;
  navigate: (to: string) => void;
  resolveHref: (to: string) => string;
  bootstrap: PublicBootstrapData | null;
  loadingBootstrap: boolean;
  refreshBootstrap: () => Promise<void>;
  user: UserProfile | null;
  authReady: boolean;
  setSession: (token: string | null, user: UserProfile | null) => void;
  refreshFounderClaims: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  notice: { type: 'success' | 'error'; text: string } | null;
  showNotice: (type: 'success' | 'error', text: string) => void;
  clearNotice: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialRoute = readCurrentRoute();
  const staticMode = isStaticDeployment();
  const [pathname, setPathname] = useState<string>(initialRoute.pathname);
  const [search, setSearch] = useState<string>(initialRoute.search);
  const [bootstrap, setBootstrap] = useState<PublicBootstrapData | null>(
    staticMode ? STATIC_FALLBACK_BOOTSTRAP : null
  );
  const [publishedFirestoreManuscripts, setPublishedFirestoreManuscripts] = useState<
    FirestoreManuscript[]
  >([]);
  const [loadingBootstrap, setLoadingBootstrap] = useState<boolean>(!staticMode);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const authSourceRef = useRef<'firebase' | 'server' | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const resolveHref = useCallback((to: string) => {
    const [nextPath, nextSearch] = to.split('?');
    const normalizedPath = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    const normalizedSearch = nextSearch ? `?${nextSearch}` : '';
    return shouldUseHashRouting()
      ? `#${normalizedPath}${normalizedSearch}`
      : `${normalizedPath}${normalizedSearch}`;
  }, []);

  const navigate = useCallback((to: string) => {
    const [nextPath, nextSearch] = to.split('?');
    const normalizedPath = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    const normalizedSearch = nextSearch ? `?${nextSearch}` : '';
    if (shouldUseHashRouting()) {
      window.location.hash = `#${normalizedPath}${normalizedSearch}`;
    } else {
      window.history.pushState({}, '', `${normalizedPath}${normalizedSearch}`);
    }
    setPathname(normalizedPath);
    setSearch(normalizedSearch);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleRouteChange = () => {
      const next = readCurrentRoute();
      setPathname(next.pathname);
      setSearch(next.search);
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  const refreshBootstrap = useCallback(async () => {
    if (isStaticDeployment()) {
      setBootstrap(STATIC_FALLBACK_BOOTSTRAP);
      setLoadingBootstrap(false);
      return;
    }
    try {
      const data = await apiRequest<PublicBootstrapData>('/api/public/bootstrap', {
        timeoutMs: 8000,
      });
      if (data && data.settings) {
        setBootstrap(data);
      } else {
        setBootstrap(STATIC_FALLBACK_BOOTSTRAP);
      }
    } catch {
      // Static GitHub Pages or offline hosting: gracefully render authentic journal content instead of blank screen
      setBootstrap(STATIC_FALLBACK_BOOTSTRAP);
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
    void testFirestoreConnection();
    const unsubPublished = subscribePublishedManuscripts(
      (items) => {
        setPublishedFirestoreManuscripts(items);
      },
      () => {
        // Logged structurally in editorialService; fallback/bootstrap content remains rendered
      }
    );
    return () => unsubPublished();
  }, [refreshBootstrap]);

  const mergedBootstrap = useMemo<PublicBootstrapData | null>(() => {
    if (!bootstrap) return null;
    if (publishedFirestoreManuscripts.length === 0) return bootstrap;

    const currentIssue =
      bootstrap.issues.find((i) => i.is_current === 1) || bootstrap.issues[0] || null;
    const mappedFirestorePapers = publishedFirestoreManuscripts.map((ms, idx) =>
      mapPublishedManuscriptToPaperSummary(ms, currentIssue, -(idx + 1))
    );

    return {
      ...bootstrap,
      publishedPapers: mergePublishedPapers(bootstrap.publishedPapers, mappedFirestorePapers),
    };
  }, [bootstrap, publishedFirestoreManuscripts]);

  useEffect(() => {
    let mounted = true;
    const authSafetyTimer = window.setTimeout(() => {
      if (mounted) setAuthReady(true);
    }, 5000);

    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        async (firebaseUser) => {
          window.clearTimeout(authSafetyTimer);
          if (!mounted) return;
          if (firebaseUser) {
            authSourceRef.current = 'firebase';
            setAuthToken(null);
            try {
              const tokenResult = await firebaseUser.getIdTokenResult();
              if (!mounted) return;
              setUser(buildFirebaseUserProfile(firebaseUser, tokenResult.claims));
            } catch {
              if (!mounted) return;
              setUser(buildFirebaseUserProfile(firebaseUser));
            }
            setAuthReady(true);
          } else {
            if (authSourceRef.current !== 'server') {
              authSourceRef.current = null;
              setUser(null);
            }
            setAuthReady(true);
          }
        },
        () => {
          window.clearTimeout(authSafetyTimer);
          if (mounted) setAuthReady(true);
        }
      );
    } catch {
      window.clearTimeout(authSafetyTimer);
      if (mounted) setAuthReady(true);
    }

    return () => {
      mounted = false;
      window.clearTimeout(authSafetyTimer);
      unsubscribe();
    };
  }, []);

  const refreshFounderClaims = useCallback(async (): Promise<UserProfile | null> => {
    const current = auth.currentUser;
    if (!current) return null;
    await current.reload().catch(() => {});
    const tokenResult = await current.getIdTokenResult(true);
    const updated = buildFirebaseUserProfile(current, tokenResult.claims);
    authSourceRef.current = 'firebase';
    setAuthToken(null);
    setUser(updated);
    return updated;
  }, []);

  const setSession = useCallback((token: string | null, nextUser: UserProfile | null) => {
    authSourceRef.current = token ? 'server' : nextUser ? 'firebase' : null;
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase signOut error and clear state cleanly
    }
    if (getAuthToken()) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } catch {
        // Ignore logout network error and clear local memory state
      }
    }
    authSourceRef.current = null;
    setAuthToken(null);
    setUser(null);
    setNotice({ type: 'success', text: 'You have been signed out securely.' });
    navigate('/auth');
  }, [navigate]);

  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <AppContext.Provider
      value={{
        pathname,
        search,
        navigate,
        resolveHref,
        bootstrap: mergedBootstrap,
        loadingBootstrap,
        refreshBootstrap,
        user,
        authReady,
        setSession,
        refreshFounderClaims,
        logout,
        notice,
        showNotice,
        clearNotice,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
