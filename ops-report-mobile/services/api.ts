export const BASE_URL = 'https://sisops-bsi.site';

type StateData = {
  attendance?: unknown[];
  work?: unknown[];
  temperature?: Record<string, unknown> | null;
  reimbursement?: unknown[];
  reimburse?: unknown[];
  items?: unknown[];
  request?: unknown[];
  server?: unknown[];
  internet?: unknown[];
  expenses?: unknown[];
  preferences?: Record<string, unknown>;
  [key: string]: unknown;
};

export type ApiState = {
  ok: boolean;
  initialized: boolean;
  data: StateData | null;
  preferences: Record<string, unknown>;
  updatedAt: string | null;
  temperatureSync: Record<string, unknown> | null;
  workSync: Record<string, unknown> | null;
  internetSync: Record<string, unknown> | null;
};

export type ApiInternetState = {
  ok: boolean;
  initialized: boolean;
  entries: unknown[];
  state?: Record<string, unknown> | null;
};

const timeoutMs = 20_000;

function apiError(status: number, statusText: string) {
  if (status === 401 || status === 403) {
    return 'Akses ke server ditolak. Periksa konfigurasi Cloudflare Access.';
  }
  if (status >= 500) {
    return 'Server OPS Report sedang bermasalah. Silakan coba lagi.';
  }
  return `Server mengembalikan HTTP ${status}${statusText ? ` (${statusText})` : ''}.`;
}

async function fetchJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const method = (options.method ?? 'GET').toUpperCase();
  const separator = path.includes('?') ? '&' : '?';
  const url = method === 'GET' ? `${BASE_URL}${path}${separator}_ts=${Date.now()}` : `${BASE_URL}${path}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        ...options.headers,
      },
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(apiError(response.status, response.statusText));

    const body = await response.text();
    if (!body.trim()) throw new Error('Server mengembalikan respons kosong.');

    try {
      return JSON.parse(body) as T;
    } catch {
      throw new Error('Respons server bukan JSON yang valid.');
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Koneksi ke server melebihi 20 detik. Periksa jaringan lalu coba lagi.');
    }
    if (error instanceof TypeError) {
      throw new Error('Server tidak dapat dijangkau. Periksa koneksi internet Anda.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  health: () => fetchJson<{ ok: boolean; service: string; build: string }>('/api/health'),
  state: () => fetchJson<ApiState>('/api/state'),
  internetState: () => fetchJson<ApiInternetState>('/api/internet/state'),
  temperatureStatus: () =>
    fetchJson<{ ok: boolean; syncing: boolean; state: Record<string, unknown> }>('/api/temperature/status'),
  workStatus: () => fetchJson<{ ok: boolean; state: Record<string, unknown> }>('/api/work/status'),
  syncTemperature: () =>
    fetchJson<{ ok: boolean; rows?: number; partial?: boolean; errors?: string[]; updatedAt?: string; error?: string }>(
      '/api/temperature/sync',
      { method: 'POST' },
    ),
  syncWork: () =>
    fetchJson<{ ok: boolean; rows?: number; updatedAt?: string; error?: string }>('/api/work/sync', {
      method: 'POST',
    }),
};

export type AttendanceItem = {
  name: string;
  date: string;
  timeIn: string;
  timeOut: string;
  status: string;
  sortKey: number;
};

export type WorkItem = {
  date: string;
  category: string;
  title: string;
  problem: string;
  solution: string;
  sortKey: number;
};

export type ServerReading = {
  date: string;
  room: string;
  time: string;
  temperature: string;
  temperatureNumber: number | null;
  humidity: string;
  status: string;
  paraf: string;
  hasReading: boolean;
  isHoliday: boolean;
  sortKey: number;
};

export type ReimbursementItem = {
  nomor: string;
  tanggal: string;
  nama: string;
  keterangan: string;
  total: string;
  status: string;
  sortKey: number;
};

export type RequestItem = {
  nomor: string;
  tanggal: string;
  barang: string;
  jumlah: string;
  keperluan: string;
  status: string;
  sortKey: number;
};

export type InternetEntry = {
  id: string;
  type: 'checklist' | 'speedtest';
  date: string;
  area: string;
  status: string;
  notes: string;
  activity: string;
  time: string;
  morningTime: string;
  morningSpeed: string;
  afternoonTime: string;
  afternoonSpeed: string;
  sortKey: number;
};

const MONTHS: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

export function parseDateTimestamp(value: unknown, timeValue?: unknown): number {
  const raw = text(value).trim();
  if (!raw) return 0;

  let year = 0;
  let month = 0;
  let day = 0;

  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const named = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (slash) {
    day = Number(slash[1]);
    month = Number(slash[2]);
    year = Number(slash[3]);
    if (month > 12 && day <= 12) {
      const tmp = day;
      day = month;
      month = tmp;
    }
  } else if (named) {
    day = Number(named[1]);
    month = MONTHS[named[2].toLowerCase()] ?? 0;
    year = Number(named[3]);
  }

  if (!year || !month || !day) return 0;

  const clock = text(timeValue).trim().match(/^(\d{1,2}):(\d{2})/);
  const hour = clock ? Number(clock[1]) : 0;
  const minute = clock ? Number(clock[2]) : 0;

  return new Date(year, month - 1, day, hour, minute).getTime() || 0;
}

function text(value: unknown) {
  return value == null ? '' : String(value);
}

export function cleanTemperatureText(value: unknown): string {
  const raw = text(value).trim();
  if (!raw) return '';
  const cleaned = raw
    .replace(/\uFFFD+/g, '°')
    .replace(/\?+\s*C\b/gi, '°C')
    .replace(/°+\s*C\b/gi, '°C')
    .trim();
  if (/^-?\d+(?:[.,]\d+)?$/.test(cleaned)) {
    return `${cleaned.replace(',', '.')}°C`;
  }
  return cleaned;
}

function parseTemperatureNumber(cleaned: string): number | null {
  const match = cleaned.match(/-?\d+(?:[.,]\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0].replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatCurrency(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `Rp${value.toLocaleString('id-ID')}`;
  }
  const raw = text(value).trim();
  if (!raw) return '—';
  if (/^\d+$/.test(raw)) {
    return `Rp${Number(raw).toLocaleString('id-ID')}`;
  }
  return raw;
}

function attendanceRow(row: unknown): AttendanceItem {
  if (Array.isArray(row)) {
    const date = text(row[1]).trim();
    const timeIn = text(row[2]).trim();
    return {
      name: text(row[0]).trim(),
      date,
      timeIn,
      timeOut: text(row[3]).trim(),
      status: text(row[4]).trim(),
      sortKey: parseDateTimestamp(date, timeIn),
    };
  }

  const item = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
  const date = text(item.date ?? item.tanggal).trim();
  const timeIn = text(item.timeIn ?? item.masuk ?? item.jamMasuk).trim();
  return {
    name: text(item.name ?? item.nama).trim(),
    date,
    timeIn,
    timeOut: text(item.timeOut ?? item.pulang ?? item.jamPulang).trim(),
    status: text(item.status).trim(),
    sortKey: parseDateTimestamp(date, timeIn),
  };
}

function workRow(row: unknown): WorkItem {
  if (Array.isArray(row)) {
    const date = text(row[0]).trim();
    return {
      date,
      category: text(row[1]).trim(),
      title: text(row[2]).trim(),
      problem: text(row[3]).trim(),
      solution: text(row[4]).trim(),
      sortKey: parseDateTimestamp(date),
    };
  }

  const item = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
  const date = text(item.date ?? item.tanggal).trim();
  return {
    date,
    category: text(item.category ?? item.kategori).trim(),
    title: text(item.title ?? item.judul).trim(),
    problem: text(item.problem ?? item.detail ?? item.masalah).trim(),
    solution: text(item.solution ?? item.solusi).trim(),
    sortKey: parseDateTimestamp(date),
  };
}

function serverRow(row: unknown): ServerReading | null {
  if (!Array.isArray(row)) return null;
  const date = text(row[0]).trim();
  const room = text(row[1]).trim();
  if (!date || !room) return null;

  const time = text(row[2]).trim();
  const temperature = cleanTemperatureText(row[3]);
  const humidity = text(row[4]).trim();
  const status = text(row[5]).trim() || 'Normal';
  const paraf = text(row[6]).trim();
  const hasReading = Boolean(temperature);
  const isHoliday = !hasReading && status.toLowerCase() !== 'normal' && status !== '';

  return {
    date,
    room,
    time,
    temperature,
    temperatureNumber: parseTemperatureNumber(temperature),
    humidity,
    status,
    paraf,
    hasReading,
    isHoliday,
    sortKey: parseDateTimestamp(date, time),
  };
}

function record(row: unknown): Record<string, unknown> {
  return row && typeof row === 'object' && !Array.isArray(row) ? (row as Record<string, unknown>) : {};
}

function reimbursementRow(row: unknown): ReimbursementItem {
  const item = record(row);
  const tanggal = text(Array.isArray(row) ? row[1] : item.tanggal).trim();
  return {
    nomor: text(Array.isArray(row) ? row[0] : item.nomor).trim(),
    tanggal,
    nama: text(Array.isArray(row) ? row[2] : item.nama ?? item.pemohon).trim(),
    keterangan: text(Array.isArray(row) ? row[3] : item.keterangan ?? item.judul).trim(),
    total: formatCurrency(Array.isArray(row) ? row[4] : item.total),
    status: text(Array.isArray(row) ? row[5] : item.status).trim() || 'Menunggu',
    sortKey: parseDateTimestamp(tanggal),
  };
}

function requestRow(row: unknown): RequestItem {
  const item = record(row);
  const tanggal = text(Array.isArray(row) ? row[1] : item.tanggal).trim();
  return {
    nomor: text(Array.isArray(row) ? row[0] : item.nomor).trim(),
    tanggal,
    barang: text(Array.isArray(row) ? row[2] : item.barang ?? item.judul ?? item.nama).trim(),
    jumlah: text(Array.isArray(row) ? row[3] : item.jumlah).trim(),
    keperluan: text(Array.isArray(row) ? row[4] : item.keperluan ?? item.keterangan).trim(),
    status: text(Array.isArray(row) ? row[5] : item.status).trim() || 'Menunggu',
    sortKey: parseDateTimestamp(tanggal),
  };
}

function internetRow(row: unknown): InternetEntry | null {
  const item = record(row);
  const id = text(item.id).trim();
  const date = text(item.date).trim();
  if (!id || !date) return null;
  const type = item.type === 'speedtest' ? 'speedtest' : 'checklist';
  const time = text(item.time).trim();
  return {
    id,
    type,
    date,
    area: text(item.area).trim() || 'Lantai 5',
    status: text(item.status).trim() || 'Up',
    notes: text(item.notes).trim(),
    activity: text(item.activity).trim() || 'Pengecekan internet',
    time,
    morningTime: text(item.morningTime).trim(),
    morningSpeed: text(item.morningSpeed).trim(),
    afternoonTime: text(item.afternoonTime).trim(),
    afternoonSpeed: text(item.afternoonSpeed).trim(),
    sortKey: parseDateTimestamp(date, time || text(item.afternoonTime) || text(item.morningTime)),
  };
}

export function normalizeState(state: ApiState | null, internetState?: ApiInternetState | null) {
  const data = state?.data && typeof state.data === 'object' ? state.data : {};
  const attendance = (Array.isArray(data.attendance) ? data.attendance.map(attendanceRow) : []).sort(
    (a, b) => b.sortKey - a.sortKey,
  );
  const work = (Array.isArray(data.work) ? data.work.map(workRow) : []).sort((a, b) => b.sortKey - a.sortKey);
  const server = (Array.isArray(data.server) ? data.server.map(serverRow).filter((r): r is ServerReading => Boolean(r)) : []).sort(
    (a, b) => b.sortKey - a.sortKey || a.room.localeCompare(b.room),
  );
  const reimbursementRaw = Array.isArray(data.reimbursement)
    ? data.reimbursement
    : Array.isArray(data.reimburse)
      ? data.reimburse
      : [];
  const reimbursement = reimbursementRaw.map(reimbursementRow).sort((a, b) => b.sortKey - a.sortKey);
  const requestRaw = Array.isArray(data.items) ? data.items : Array.isArray(data.request) ? data.request : [];
  const items = requestRaw.map(requestRow).sort((a, b) => b.sortKey - a.sortKey);

  const rawInternet = Array.isArray(internetState?.entries)
    ? internetState.entries
    : Array.isArray(data.internet)
      ? data.internet
      : [];
  const internet = rawInternet
    .map(internetRow)
    .filter((entry): entry is InternetEntry => Boolean(entry))
    .sort((a, b) => b.sortKey - a.sortKey);

  return {
    ok: state?.ok ?? false,
    initialized: state?.initialized ?? false,
    updatedAt: state?.updatedAt ?? null,
    attendance,
    work,
    temperature: data.temperature ?? null,
    server,
    reimbursement,
    items,
    internet,
    preferences: state?.preferences ?? data.preferences ?? {},
    temperatureSync: state?.temperatureSync ?? null,
    workSync: state?.workSync ?? null,
    internetSync: state?.internetSync ?? internetState?.state ?? null,
    raw: state,
  };
}
