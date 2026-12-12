import type { AuthConfig, AuthUser } from '../types';

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let unauthorizedHandler: (() => void) | null = null;
let inMemorySessionToken: string | null = null;

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const port = window.location.port;
    const isLocalFullstack = (host === 'localhost' || host === '127.0.0.1') && (port === '3000' || port === '');
    // In AI Studio (*.run.app) or local full-stack dev, Express serves /api on the same origin.
    if (host.endsWith('.run.app') || isLocalFullstack) {
      return '';
    }
  }
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  return raw.endsWith('/api') ? raw.slice(0, -4) : raw;
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function getApiOrigin(): string {
  const base = getApiBaseUrl();
  if (!base) return window.location.origin;
  try {
    return new URL(base, window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function parseErrorResponse(res: Response, fallbackPrefix: string): Promise<{ message: string; data: Record<string, unknown> }> {
  const rawText = await res.text().catch(() => '');
  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object') {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      // Upstream gateway returned non-JSON (e.g. Netlify/Render 502 HTML page)
    }
  }

  if (typeof data.error === 'string' && data.error.trim()) {
    return { message: data.error, data };
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return {
      message: `${fallbackPrefix} (${res.status}). Backend server is unreachable or failed to respond. Check VITE_API_URL / Netlify proxy and backend server logs.`,
      data,
    };
  }

  return { message: `${fallbackPrefix} (${res.status})`, data };
}

async function requestJson<T>(url: string, options?: RequestInit, skipUnauthorizedHook = false): Promise<T> {
  const headers = new Headers(options?.headers || {});
  headers.set('X-Requested-With', 'KnowSphere3D');
  if (inMemorySessionToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemorySessionToken}`);
  }

  let res: Response;
  try {
    res = await fetch(apiUrl(url), {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (networkErr) {
    const detail = networkErr instanceof Error ? networkErr.message : 'Network error';
    throw new ApiError(
      `Unable to reach the KnowSphere 3D backend server (${detail}). Verify VITE_API_URL and backend CORS configuration.`,
      0
    );
  }

  if (!res.ok) {
    if (res.status === 401) {
      inMemorySessionToken = null;
      if (!skipUnauthorizedHook && unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    const { message, data } = await parseErrorResponse(res, 'Request failed');
    throw new ApiError(message, res.status, data);
  }

  const rawText = await res.text();
  if (!rawText) {
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new ApiError(
      'Received an invalid non-JSON response from /api. Ensure VITE_API_URL in Netlify points to your Node.js backend server.',
      502
    );
  }
}

export const api = {
  auth: {
    getConfig: () => requestJson<AuthConfig>('/api/auth/config', undefined, true),

    me: () =>
      requestJson<{ authenticated: boolean; user: AuthUser }>('/api/auth/me', undefined, true),

    login: async (payload: { email: string; password: string; rememberMe: boolean }) => {
      const res = await requestJson<{ user: AuthUser; sessionToken?: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        true
      );
      if (res.sessionToken) inMemorySessionToken = res.sessionToken;
      return res;
    },

    register: (payload: {
      fullName: string;
      email: string;
      password: string;
      confirmPassword: string;
    }) =>
      requestJson<{ requiresVerification: boolean; email: string; message: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        true
      ),

    verifyEmail: (token: string) =>
      requestJson<{ verified: boolean; email: string | null; message: string }>(
        '/api/auth/verify-email',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        },
        true
      ),

    resendVerification: (email: string) =>
      requestJson<{ sent: boolean; message: string }>(
        '/api/auth/resend-verification',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        },
        true
      ),

    forgotPassword: (email: string) =>
      requestJson<{ sent: boolean; message: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        },
        true
      ),

    resetPassword: (payload: { token: string; password: string; confirmPassword: string }) =>
      requestJson<{ reset: boolean; message: string }>(
        '/api/auth/reset-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        true
      ),

    getGoogleAuthUrl: (rememberMe: boolean) => {
      const params = new URLSearchParams({
        rememberMe: rememberMe ? 'true' : 'false',
        frontendOrigin: window.location.origin,
      });
      return requestJson<{ url: string; redirectUri: string }>(
        `/api/auth/google/url?${params.toString()}`,
        undefined,
        true
      );
    },

    exchangeGoogleHandoff: async (handoffToken: string, rememberMe: boolean) => {
      const res = await requestJson<{ user: AuthUser; sessionToken?: string }>(
        '/api/auth/google/handoff',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ handoffToken, rememberMe }),
        },
        true
      );
      if (res.sessionToken) inMemorySessionToken = res.sessionToken;
      return res;
    },

    googleTokenLogin: async (payload: {
      credential?: string;
      code?: string;
      redirectUri?: string;
      rememberMe?: boolean;
    }) => {
      const res = await requestJson<{ user: AuthUser; sessionToken?: string }>(
        '/api/auth/google',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        true
      );
      if (res.sessionToken) inMemorySessionToken = res.sessionToken;
      return res;
    },

    logout: async () => {
      try {
        return await requestJson<{ loggedOut: boolean }>(
          '/api/auth/logout',
          { method: 'POST' },
          true
        );
      } finally {
        inMemorySessionToken = null;
      }
    },
  },

  getDashboardStats: () => requestJson<import('../types').DashboardStats>('/api/dashboard/stats'),

  getDocuments: () =>
    requestJson<{ documents: import('../types').DocumentItem[] }>('/api/documents'),

  getDocumentDetail: (id: number) =>
    requestJson<{
      document: import('../types').DocumentItem;
      facts: import('../types').FactItem[];
      entities: import('../types').EntityItem[];
    }>(`/api/documents/${id}`),

  uploadDocument: async (file: File, enableOcr: boolean) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('enableOcr', String(enableOcr));
    const headers: Record<string, string> = { 'X-Requested-With': 'KnowSphere3D' };
    if (inMemorySessionToken) {
      headers.Authorization = `Bearer ${inMemorySessionToken}`;
    }
    let res: Response;
    try {
      res = await fetch(apiUrl('/api/documents/upload'), {
        method: 'POST',
        headers,
        credentials: 'include',
        body: formData,
      });
    } catch (networkErr) {
      const detail = networkErr instanceof Error ? networkErr.message : 'Network error';
      throw new ApiError(`Upload failed: backend server unreachable (${detail}).`, 0);
    }
    if (!res.ok) {
      if (res.status === 401) {
        inMemorySessionToken = null;
        if (unauthorizedHandler) unauthorizedHandler();
      }
      const { message, data } = await parseErrorResponse(res, 'Upload failed');
      throw new ApiError(message, res.status, data);
    }
    return (await res.json()) as {
      document: import('../types').DocumentItem;
      previewText: string;
      triples: Array<{
        subject: string;
        predicate: string;
        object: string;
        pageNumber: number;
        extractionMethod: string;
      }>;
      entities: Array<{ entityName: string; entityType: string }>;
      pipelineStages: Array<{ stage: string; status: string; detail: string }>;
    };
  },

  ingestTextDocument: (title: string, content: string) =>
    requestJson<{
      document: import('../types').DocumentItem;
      previewText: string;
      triples: Array<{
        subject: string;
        predicate: string;
        object: string;
        pageNumber: number;
        extractionMethod: string;
      }>;
      entities: Array<{ entityName: string; entityType: string }>;
    }>('/api/documents/text-ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content }),
    }),

  deleteDocument: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/documents/${id}`, { method: 'DELETE' }),

  clearAllDocuments: () =>
    requestJson<{ cleared: boolean }>('/api/documents', { method: 'DELETE' }),

  getKnowledgeBase: (params?: { documentId?: number | null; search?: string; predicate?: string }) => {
    const qs = new URLSearchParams();
    if (params?.documentId) qs.set('documentId', String(params.documentId));
    if (params?.search) qs.set('search', params.search);
    if (params?.predicate) qs.set('predicate', params.predicate);
    const query = qs.toString();
    return requestJson<{
      totals: { facts: number; filteredFacts: number; entities: number; relationships: number };
      documents: Array<{ id: number; filename: string }>;
      predicates: string[];
      facts: import('../types').FactItem[];
      entities: import('../types').EntityItem[];
      graph: { nodes: import('../types').GraphNode[]; edges: import('../types').GraphEdge[] };
    }>(`/api/knowledge-base${query ? `?${query}` : ''}`);
  },

  askQuestion: (questionText: string, documentId: number) =>
    requestJson<import('../types').QuestionAnswerResponse>('/api/questions/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionText, documentId }),
    }),

  getQuestionHistory: () =>
    requestJson<{ history: import('../types').QuestionHistoryItem[] }>('/api/questions/history'),

  getQuestionPatterns: () =>
    requestJson<{ patterns: string[] }>('/api/questions/patterns'),

  getRules: () => requestJson<{ rules: import('../types').RuleItem[] }>('/api/reasoning/rules'),

  addRule: (payload: {
    ruleName: string;
    antecedentPredicate: string;
    antecedent2Predicate?: string;
    consequentPredicate: string;
  }) =>
    requestJson<{ rule: import('../types').RuleItem }>('/api/reasoning/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  toggleRule: (id: number, enabled: boolean) =>
    requestJson<{ rule: import('../types').RuleItem }>(`/api/reasoning/rules/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    }),

  deleteRule: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/reasoning/rules/${id}`, { method: 'DELETE' }),

  runForwardChain: (documentId: number | null, maxDepth = 5) =>
    requestJson<import('../types').ForwardChainResponse>('/api/reasoning/forward-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, maxDepth }),
    }),

  runBackwardChain: (payload: {
    documentId: number | null;
    subject: string;
    predicate: string;
    object: string;
  }) =>
    requestJson<{ proofTree: import('../types').BackwardProofNode }>('/api/reasoning/backward-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getEvaluationDataset: () =>
    requestJson<{
      dataset: Array<{
        questionId: string;
        questionText: string;
        expectedAnswer: string;
        expectedAnswerable: boolean;
        targetFilename: string;
      }>;
      pastRuns: Array<{
        run_id: string;
        timestamp: string;
        total: number;
        tp: number;
        fp: number;
        fn: number;
        tn: number;
      }>;
      latestResults: Array<{
        id: number;
        run_id: string;
        question_id: string;
        question_text: string;
        expected_answer: string;
        actual_answer: string;
        verdict: 'TP' | 'FP' | 'FN' | 'TN';
        search_method: string;
      }>;
    }>('/api/evaluation/dataset'),

  runEvaluation: () =>
    requestJson<import('../types').EvaluationRunSummary>('/api/evaluation/run', { method: 'POST' }),

  getSettings: () =>
    requestJson<{
      settings: Record<string, string>;
      systemInfo: {
        appName: string;
        engine: string;
        nlpUsed: boolean;
        ragUsed: boolean;
        vectorDbUsed: boolean;
        llmUsed: boolean;
        database: string;
        supportedFormats: string[];
      };
    }>('/api/settings'),

  updateSettings: (updates: Record<string, string | number | boolean>) =>
    requestJson<{ saved: boolean }>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    }),
};
