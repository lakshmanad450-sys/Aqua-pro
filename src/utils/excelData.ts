import * as XLSX from 'xlsx';
import {
  AGE_GROUPS,
  BLOOD_GROUPS,
  PROFILE_THEMES,
  Swimmer,
} from '../types/swim';

export interface ExcelLoginCredential {
  role: 'coach' | 'individual';
  username: string;
  password: string;
  swimmerId?: string;
}

export interface ExcelData {
  swimmers: Swimmer[];
  credentials: ExcelLoginCredential[];
}

export function parseExcelData(
  buffer: ArrayBuffer,
  defaults: Swimmer[] = []
): ExcelData {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const swimmerSheet = workbook.Sheets['Swimmers'];
  const usersSheet = workbook.Sheets['Users'];

  if (!swimmerSheet || !usersSheet) {
    throw new Error('The Excel file must contain "Swimmers" and "Users" sheets.');
  }

  const swimmerRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(swimmerSheet);
  const userRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(usersSheet);

  const swimmers = swimmerRows.map((row, index) => {
    const fallback = defaults[index];
    const id = String(row.SwimmerId ?? row.ID ?? fallback?.id ?? `sw-${index + 1}`).trim();
    const ageGroup = String(row.AgeGroup ?? fallback?.ageGroup ?? 'Group I');
    const bloodGroup = String(row.BloodGroup ?? fallback?.bloodGroup ?? '');
    const profileTheme = String(row.ProfileTheme ?? fallback?.profileTheme ?? 'olympic');
    const squad = String(row.Squad ?? fallback?.squad ?? 'Senior A');
    const gender = String(row.Gender ?? fallback?.gender ?? '');

    return {
      id,
      code: String(row.Code ?? fallback?.code ?? `#${String(index + 1).padStart(2, '0')}`),
      name: String(row.Name ?? fallback?.name ?? `Swimmer ${index + 1}`),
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
      primaryStroke: String(row.PrimaryStroke ?? fallback?.primaryStroke ?? 'Freestyle'),
      photoUrl: row.PhotoUrl ? String(row.PhotoUrl) : fallback?.photoUrl,
      profileTheme: PROFILE_THEMES.some((theme) => theme.id === profileTheme)
        ? (profileTheme as Swimmer['profileTheme'])
        : (fallback?.profileTheme ?? 'olympic'),
      dateOfBirth: row.DateOfBirth ? String(row.DateOfBirth) : (fallback?.dateOfBirth ?? ''),
      gender:
        gender === 'Male' || gender === 'Female' || gender === 'Other'
          ? (gender as Swimmer['gender'])
          : fallback?.gender,
      fatherName: row.FatherName ? String(row.FatherName) : (fallback?.fatherName ?? ''),
      motherName: row.MotherName ? String(row.MotherName) : (fallback?.motherName ?? ''),
      bloodGroup: BLOOD_GROUPS.includes(bloodGroup as never)
        ? (bloodGroup as Swimmer['bloodGroup'])
        : (fallback?.bloodGroup ?? 'O+'),
      phone: row.Phone ? String(row.Phone) : (fallback?.phone ?? ''),
      emergencyPhone: row.EmergencyPhone ? String(row.EmergencyPhone) : fallback?.emergencyPhone,
      address: row.Address ? String(row.Address) : fallback?.address,
      schoolOrClub: row.SchoolOrClub ? String(row.SchoolOrClub) : fallback?.schoolOrClub,
      joiningDate: row.JoiningDate ? String(row.JoiningDate) : fallback?.joiningDate,
      medicalNotes: row.MedicalNotes ? String(row.MedicalNotes) : fallback?.medicalNotes,
      accessPin: String(row.Password ?? fallback?.accessPin ?? ''),
      targetTimings: fallback?.targetTimings ?? [],
    } satisfies Swimmer;
  });

  const credentials = userRows.map((row) => ({
    role:
      String(row.Role).trim().toLowerCase() === 'coach'
        ? ('coach' as const)
        : ('individual' as const),
    username: String(row.Username ?? '').trim(),
    password: String(row.Password ?? '').trim(),
    swimmerId: row.SwimmerId ? String(row.SwimmerId).trim() : undefined,
  }));

  return { swimmers, credentials };
}
