import {
  AGE_GROUPS,
  BLOOD_GROUPS,
  PROFILE_THEMES,
  Swimmer,
} from '../types/swim';

export interface GoogleSheetCredential {
  role: 'coach' | 'individual';
  username: string;
  password: string;
  swimmerId?: string;
}

export interface GoogleSheetData {
  swimmers: Swimmer[];
  credentials: GoogleSheetCredential[];
}

const SHEET_ID =
  '1kOJ8boAnoSxun4KKXcr1BPIVkkDNASm_OPyzxaWU28w';

export const GOOGLE_SHEETS_WRITE_URL =
  'https://script.google.com/macros/s/AKfycbyltjNWKGaTw--TN1nr4SW2g7-5hWvrJgimleTpLcj8Y4VZd1tSct94JJt_6Hq_5KZRvA/exec';

export async function updateSwimmerInGoogleSheet(
  swimmerId: string,
  username: string,
  password: string,
  patch: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const sheetPatch: Record<string, unknown> = {};
  const fieldMap: Record<string, string> = {
    name: 'Name',
    dateOfBirth: 'DateOfBirth',
    gender: 'Gender',
    bloodGroup: 'BloodGroup',
    fatherName: 'FatherName',
    motherName: 'MotherName',
    phone: 'Phone',
    emergencyPhone: 'EmergencyPhone',
    address: 'Address',
    schoolOrClub: 'SchoolOrClub',
    joiningDate: 'JoiningDate',
    medicalNotes: 'MedicalNotes',
    profileTheme: 'ProfileTheme',
    photoUrl: 'PhotoUrl',
    code: 'Code',
    ageGroup: 'AgeGroup',
    squad: 'Squad',
    primaryStroke: 'PrimaryStroke',
  };

  Object.entries(patch).forEach(([key, value]) => {
    const header = fieldMap[key];
    if (header) sheetPatch[header] = value;
  });

  const response = await fetch(GOOGLE_SHEETS_WRITE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'updateSwimmer',
      username,
      password,
      swimmerId,
      patch: sheetPatch,
    }),
  });
  if (!response.ok) throw new Error(`Google Sheets write returned HTTP ${response.status}`);
  return (await response.json()) as { success: boolean; error?: string };
}

export async function sendChatToGoogleSheet(
  swimmerId: string,
  username: string,
  password: string,
  sender: 'coach' | 'swimmer',
  message: string,
  messageId: string
): Promise<{ success: boolean; error?: string }> {
  const response = await fetch(GOOGLE_SHEETS_WRITE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'sendChat',
      username,
      password,
      swimmerId,
      sender,
      message,
      messageId,
      createdAt: new Date().toISOString(),
    }),
  });
  if (!response.ok) throw new Error(`Google Sheets chat returned HTTP ${response.status}`);
  return (await response.json()) as { success: boolean; error?: string };
}

export async function loadChatsFromGoogleSheet(
  swimmerId: string,
  username: string,
  password: string
): Promise<{
  success: boolean;
  messages?: Array<{
    id: string;
    swimmerId: string;
    sender: 'coach' | 'swimmer';
    message: string;
    createdAt: number;
    readBy: ('coach' | 'swimmer')[];
  }>;
  error?: string;
}> {
  const response = await fetch(GOOGLE_SHEETS_WRITE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'getChats',
      username,
      password,
      swimmerId,
    }),
  });
  if (!response.ok) throw new Error(`Google Sheets chat returned HTTP ${response.status}`);
  return (await response.json()) as {
    success: boolean;
    messages?: Array<{
      id: string;
      swimmerId: string;
      sender: 'coach' | 'swimmer';
      message: string;
      createdAt: number;
      readBy: ('coach' | 'swimmer')[];
    }>;
    error?: string;
  };
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === '"' && quoted && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(field);
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
  }

  if (rows.length === 0) return [];

  const canonicalHeaders = [
    'SwimmerId',
    'Code',
    'Name',
    'AgeGroup',
    'Squad',
    'PrimaryStroke',
    'ProfileTheme',
    'DateOfBirth',
    'Gender',
    'FatherName',
    'MotherName',
    'BloodGroup',
    'Phone',
    'EmergencyPhone',
    'Address',
    'SchoolOrClub',
    'JoiningDate',
    'MedicalNotes',
  ];

  const firstRow = rows[0].map((header) => header.trim());
  const mergedHeaderData =
    firstRow.length === canonicalHeaders.length &&
    firstRow[0].toLowerCase().startsWith('swimmerid ');

  if (mergedHeaderData) {
    const firstDataRow = firstRow.map((value, index) => {
      const header = canonicalHeaders[index];
      return value.slice(header.length).trim();
    });
    const dataRows = [firstDataRow, ...rows.slice(1)];
    return dataRows.map((values) =>
      Object.fromEntries(
        canonicalHeaders.map((header, index) => [header, (values[index] ?? '').trim()])
      )
    );
  }

  const headers = firstRow;
  return rows.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? '').trim()]))
  );
}

async function fetchSheetTab(sheetName: 'Swimmers' | 'Users'): Promise<Record<string, string>[]> {
  const response = await fetch(
    `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}&cachebust=${Date.now()}`,
    { cache: 'no-store' }
  );
  if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status}`);
  const text = await response.text();
  if (!text.trim()) return [];
  return parseCsv(text);
}

export async function loadGoogleSheetData(
  defaults: Swimmer[] = []
): Promise<GoogleSheetData> {
  const [swimmerRows, userRows] = await Promise.all([
    fetchSheetTab('Swimmers'),
    fetchSheetTab('Users'),
  ]);

  const credentials = userRows.map((row) => ({
    role:
      row.Role.trim().toLowerCase() === 'coach'
        ? ('coach' as const)
        : ('individual' as const),
    username: row.Username.trim(),
    password: row.Password.trim(),
    swimmerId: row.SwimmerId.trim() || undefined,
  }));

  if (swimmerRows.length === 0) {
    return { swimmers: defaults, credentials };
  }

  const swimmers = swimmerRows.map((row, index) => {
    const fallback = defaults[index];
    const id = row.SwimmerId || row.ID || fallback?.id || `sw-${index + 1}`;
    const ageGroup = row.AgeGroup || fallback?.ageGroup || 'Group I';
    const bloodGroup = row.BloodGroup || fallback?.bloodGroup || '';
    const profileTheme = row.ProfileTheme || fallback?.profileTheme || 'olympic';
    const squad = row.Squad || fallback?.squad || 'Senior A';
    const gender = row.Gender || fallback?.gender || '';

    return {
      id,
      code: row.Code || fallback?.code || `#${String(index + 1).padStart(2, '0')}`,
      name: row.Name || fallback?.name || `Swimmer ${index + 1}`,
      ageGroup: AGE_GROUPS.includes(ageGroup as never)
        ? (ageGroup as Swimmer['ageGroup'])
        : (fallback?.ageGroup ?? 'Group I'),
      squad:
        squad === 'Senior A' ||
        squad === 'Senior B' ||
        squad === 'Junior Performance' ||
        squad === 'Distance Group'
          ? (squad as Swimmer['squad'])
          : (fallback?.squad ?? 'Senior A'),
      primaryStroke: row.PrimaryStroke || fallback?.primaryStroke || 'Freestyle',
      photoUrl: row.PhotoUrl || fallback?.photoUrl,
      profileTheme: PROFILE_THEMES.some((theme) => theme.id === profileTheme)
        ? (profileTheme as Swimmer['profileTheme'])
        : (fallback?.profileTheme ?? 'olympic'),
      dateOfBirth: row.DateOfBirth || fallback?.dateOfBirth || '',
      gender:
        gender === 'Male' || gender === 'Female' || gender === 'Other'
          ? (gender as Swimmer['gender'])
          : fallback?.gender,
      fatherName: row.FatherName || fallback?.fatherName || '',
      motherName: row.MotherName || fallback?.motherName || '',
      bloodGroup: BLOOD_GROUPS.includes(bloodGroup as never)
        ? (bloodGroup as Swimmer['bloodGroup'])
        : (fallback?.bloodGroup ?? 'O+'),
      phone: row.Phone || fallback?.phone || '',
      emergencyPhone: row.EmergencyPhone || fallback?.emergencyPhone,
      address: row.Address || fallback?.address,
      schoolOrClub: row.SchoolOrClub || fallback?.schoolOrClub,
      joiningDate: row.JoiningDate || fallback?.joiningDate,
      medicalNotes: row.MedicalNotes || fallback?.medicalNotes,
      accessPin: row.Password || fallback?.accessPin || '',
      targetTimings: fallback?.targetTimings ?? [],
    } satisfies Swimmer;
  });

  return { swimmers, credentials };
}
