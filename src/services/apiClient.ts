import {
  AccuracyStatus,
  ComponentKind,
  ComponentPart,
  VehicleCategory,
  VehicleDefinition,
  VehicleSpecificationProfile,
} from '../types/vehicle';
import { PROTOTYPE_CAR } from '../data/vehicles/prototypeCar';
import { PROTOTYPE_MOTORCYCLE } from '../data/vehicles/prototypeMotorcycle';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export function resolveApiAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/api/')) {
    try {
      const origin = new URL(
        API_BASE_URL,
        typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000'
      ).origin;
      return `${origin}${url}`;
    } catch {
      return url;
    }
  }
  return url;
}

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
    role?: string;
  };
}

export interface ApiVehicleSummary {
  id: string;
  category: string;
  sub_category: string;
  make: string;
  model: string;
  year: number | null;
  variant: string | null;
  fuel_type: string;
  country: string | null;
  display_name: string;
  short_description: string;
  thumbnail_url: string | null;
  accuracy: string;
  accuracy_note: string;
  asset_url: string | null;
  asset_format: string;
  model_available: boolean;
  is_published: boolean;
  specs: VehicleSpecificationProfile;
}

export interface ApiVehicleListResponse {
  items: ApiVehicleSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiComponentOut {
  id: number;
  vehicle_id: string;
  assembly_id?: number | null;
  part_key: string;
  name: string;
  group_name: string;
  kind: string;
  parent_part_key: string | null;
  mesh_names?: string[];
  description: string;
  primary_function: string;
  working_principle?: string;
  physical_position?: string;
  maintenance_info?: string;
  common_failures?: string;
  safety_precautions?: string;
  material: string;
  material_verified: boolean;
  accuracy: string;
  explode_offset?: [number, number, number];
  related_ids: string[];
  specifications: Array<{
    label: string;
    value: string;
    unit?: string;
    verified: boolean;
  }>;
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

export interface AdminVehicleSummary extends ApiVehicleSummary {
  component_count: number;
  asset_count: number;
  document_count: number;
}

export interface AdminAssetUploadResponse {
  asset_id: number;
  vehicle_id: string;
  asset_type: string;
  file_format: string;
  file_url: string | null;
  file_size_bytes: number;
  validation_status: string;
  discovered_mesh_names: string[];
  document_chunks_created: number;
  notes: string;
}

export interface AdminUploadRecord {
  id: number;
  vehicle_id: string | null;
  asset_type: string;
  filename: string;
  status: string;
  notes: string;
  created_at: string;
}

export interface AdminVehicleCreatePayload {
  id: string;
  category: 'motorcycle' | 'car';
  sub_category: string;
  make: string;
  model: string;
  year: number | null;
  variant: string | null;
  fuel_type: string;
  country: string | null;
  short_description: string;
  accuracy: AccuracyStatus;
  accuracy_note: string;
  specs: VehicleSpecificationProfile;
}

export interface AdminComponentUpsertPayload {
  part_key: string;
  name: string;
  group_name: string;
  kind: ComponentKind;
  parent_part_key?: string | null;
  mesh_names: string[];
  description: string;
  primary_function: string;
  working_principle?: string;
  physical_position?: string;
  material: string;
  material_verified?: boolean;
  accuracy: AccuracyStatus;
  explode_offset: [number, number, number];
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

export interface VehicleQueryParams {
  category?: string;
  sub_category?: string;
  year?: number;
  fuel_type?: string;
  q?: string;
  model_available?: boolean;
  sort_by?: 'make' | 'model' | 'year';
  sort_dir?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export function mapApiVehicleToDefinition(
  item: ApiVehicleSummary,
  apiParts?: ApiComponentOut[]
): VehicleDefinition {
  const localPrototype =
    item.id === PROTOTYPE_MOTORCYCLE.id
      ? PROTOTYPE_MOTORCYCLE
      : item.id === PROTOTYPE_CAR.id
        ? PROTOTYPE_CAR
        : null;

  const parts: ComponentPart[] = apiParts
    ? apiParts.map((p) => {
        const localMatch = localPrototype?.parts.find((lp) => lp.id === p.part_key);
        return {
          id: p.part_key,
          vehicleId: p.vehicle_id,
          name: p.name,
          group: p.group_name,
          kind: p.kind as ComponentKind,
          parentId: p.parent_part_key,
          meshNames: p.mesh_names && p.mesh_names.length > 0 ? p.mesh_names : localMatch?.meshNames ?? [p.part_key],
          description: p.description,
          primaryFunction: p.primary_function,
          workingPrinciple: p.working_principle || localMatch?.workingPrinciple,
          physicalPosition: p.physical_position || localMatch?.physicalPosition,
          maintenanceInfo: p.maintenance_info || localMatch?.maintenanceInfo,
          commonFailures: p.common_failures || localMatch?.commonFailures,
          safetyPrecautions: p.safety_precautions || localMatch?.safetyPrecautions,
          material: p.material,
          materialVerified: p.material_verified,
          accuracy: (p.accuracy as AccuracyStatus) || 'illustrative',
          explodeOffset:
            p.explode_offset && p.explode_offset.length === 3
              ? p.explode_offset
              : localMatch?.explodeOffset ?? [0, 0.35, 0],
          relatedIds: p.related_ids,
          specifications: p.specifications,
          sourceIds: localPrototype?.sources.map((s) => s.id) ?? [],
        };
      })
    : localPrototype?.parts ?? [];

  const assetFormat =
    item.asset_format === 'glb' ||
    item.asset_format === 'gltf' ||
    item.asset_format === 'procedural'
      ? item.asset_format
      : 'unavailable';

  return {
    id: item.id,
    category: (item.category === 'car' ? 'car' : 'motorcycle') as VehicleCategory,
    subCategory: item.sub_category || 'Concept',
    make: item.make,
    model: item.model,
    year: item.year,
    variant: item.variant,
    fuelType: item.fuel_type || 'Unavailable',
    country: item.country,
    displayName: item.display_name,
    shortDescription: item.short_description,
    thumbnailUrl: item.thumbnail_url,
    accuracy: (item.accuracy as AccuracyStatus) || 'unavailable',
    accuracyNote: item.accuracy_note,
    assetUrl: item.asset_url,
    assetFormat,
    modelAvailable: item.model_available,
    scaleLabel:
      item.accuracy === 'verified' ? 'OEM 1:1' : 'ILLUSTRATIVE 1:1',
    specs: item.specs || {},
    parts,
    sources: localPrototype?.sources ?? [],
    assemblySequence: localPrototype?.assemblySequence ?? [],
  };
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
  listVehicles(params: VehicleQueryParams = {}) {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.sub_category) qs.set('sub_category', params.sub_category);
    if (params.year !== undefined) qs.set('year', String(params.year));
    if (params.fuel_type) qs.set('fuel_type', params.fuel_type);
    if (params.q) qs.set('q', params.q);
    if (params.model_available !== undefined) {
      qs.set('model_available', String(params.model_available));
    }
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    if (params.sort_dir) qs.set('sort_dir', params.sort_dir);
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return requestJson<ApiVehicleListResponse>(
      `/vehicles${query ? `?${query}` : ''}`
    );
  },

  getVehicle(vehicleId: string) {
    return requestJson<ApiVehicleSummary>(
      `/vehicles/${encodeURIComponent(vehicleId)}`
    );
  },

  getVehicleParts(vehicleId: string) {
    return requestJson<{ items: ApiComponentOut[]; total: number }>(
      `/vehicles/${encodeURIComponent(vehicleId)}/parts`
    );
  },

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

  adminListVehicles(token: string) {
    return requestJson<AdminVehicleSummary[]>('/admin/vehicles', {}, token);
  },

  adminCreateVehicle(token: string, payload: AdminVehicleCreatePayload) {
    return requestJson<AdminVehicleSummary>(
      '/admin/vehicles',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  adminUpdateVehicle(
    token: string,
    vehicleId: string,
    payload: Partial<Omit<AdminVehicleCreatePayload, 'id'>>
  ) {
    return requestJson<AdminVehicleSummary>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  adminDeleteVehicle(token: string, vehicleId: string) {
    return requestJson<void>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}`,
      { method: 'DELETE' },
      token
    );
  },

  adminPublishVehicle(token: string, vehicleId: string, isPublished: boolean) {
    return requestJson<AdminVehicleSummary>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ is_published: isPublished }),
      },
      token
    );
  },

  adminUpsertComponent(
    token: string,
    vehicleId: string,
    payload: AdminComponentUpsertPayload
  ) {
    return requestJson<ApiComponentOut>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}/components`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  adminDeleteComponent(token: string, vehicleId: string, partKey: string) {
    return requestJson<void>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}/components/${encodeURIComponent(partKey)}`,
      { method: 'DELETE' },
      token
    );
  },

  adminUploadVehicleAsset(
    token: string,
    vehicleId: string,
    assetType: 'image' | '3d_model' | 'manual',
    file: File,
    title?: string
  ) {
    const formData = new FormData();
    formData.append('asset_type', assetType);
    if (title) {
      formData.append('title', title);
    }
    formData.append('file', file);
    return requestJson<AdminAssetUploadResponse>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}/assets`,
      {
        method: 'POST',
        body: formData,
      },
      token
    );
  },

  adminListUploads(token: string, vehicleId: string) {
    return requestJson<AdminUploadRecord[]>(
      `/admin/vehicles/${encodeURIComponent(vehicleId)}/uploads`,
      {},
      token
    );
  },
};
