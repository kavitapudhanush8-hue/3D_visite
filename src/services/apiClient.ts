const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export interface ApiErrorPayload {
  detail?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: {
    id: number;
    email: string;
    username: string;
  };
}

export interface AssistantCitation {
  title: string;
  section?: string | null;
  page?: number | null;
  source_id?: string | null;
}

export interface AssistantAskResponse {
  answer: string;
  confidence: 'supported' | 'insufficient_evidence' | 'illustrative_only';
  sources: AssistantCitation[];
  disclaimer: string;
}

export interface VisionAnalysisResponse {
  detected_category: string;
  suggested_vehicle_id: string | null;
  suggested_label: string;
  confidence: number;
  visible_features: string[];
  internal_limitation_notice: string;
  matched_model_available: boolean;
}

export interface InspectionSessionRecord {
  id: number;
  title: string;
  vehicle_id: string;
  selected_part_id: string | null;
  visual_mode: string;
  exploded: boolean;
  notes: string;
  created_at: string;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as ApiErrorPayload;
      if (payload.detail) {
        message = payload.detail;
      }
    } catch {
      // keep HTTP status fallback
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  register(email: string, username: string, password: string) {
    return requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, username, password }),
    });
  },

  login(email: string, password: string) {
    return requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  logout(token: string) {
    return requestJson<{ status: string }>(
      '/auth/logout',
      { method: 'POST' },
      token
    );
  },

  askAssistant(payload: {
    vehicle_id: string;
    part_id: string | null;
    question: string;
  }) {
    return requestJson<AssistantAskResponse>('/assistant/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  analyzeVehicleImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<VisionAnalysisResponse>('/vision/analyze', {
      method: 'POST',
      body: formData,
    });
  },

  listSessions(token: string) {
    return requestJson<{ items: InspectionSessionRecord[]; total: number }>(
      '/users/me/sessions',
      {},
      token
    );
  },

  createSession(
    token: string,
    payload: {
      title: string;
      vehicle_id: string;
      selected_part_id: string | null;
      visual_mode: string;
      exploded: boolean;
      notes: string;
    }
  ) {
    return requestJson<InspectionSessionRecord>(
      '/users/me/sessions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  deleteSession(token: string, sessionId: number) {
    return requestJson<void>(
      `/users/me/sessions/${sessionId}`,
      { method: 'DELETE' },
      token
    );
  },
};
