import fs from 'node:fs';
import * as XLSX from 'xlsx';

fs.mkdirSync('public', { recursive: true });

const names = [
  'Aarav Sharma',
  'Maya Lin',
  "Liam O'Connor",
  'Sofia Alvarez',
  'Noah Takahashi',
  'Priya Nair',
  'Ethan Brooks',
  'Chloe Dubois',
  'Lucas Mendes',
  'Ananya Rao',
  'Daniel Kim',
  'Isha Kapoor',
  'Mateo Silva',
  'Zara Khan',
  'Oliver Grant',
  'Mei Wong',
  'Arjun Reddy',
  'Emma Wilson',
  'Kiran Joshi',
  'Isabella Rossi',
  'Leo Fernandes',
  'Nisha Menon',
  'Ryan Thomas',
  'Vivaan Kumar',
  'Grace Miller',
];

const swimmers = names.map((name, index) => ({
  SwimmerId: `sw-${String(index + 1).padStart(2, '0')}`,
  Code: `#${String(index + 1).padStart(2, '0')}`,
  Name: name,
  AgeGroup: `Group ${['I', 'II', 'III', 'IV', 'V', 'VI'][Math.min(Math.floor(index / 5), 5)]}`,
  Squad: index < 12 ? 'Senior A' : 'Senior B',
  PrimaryStroke: ['Freestyle', 'Butterfly', 'Backstroke', 'Breaststroke', 'Individual Medley'][index % 5],
  ProfileTheme: ['olympic', 'underwater', 'dawn', 'stadium', 'waves', 'night'][index % 6],
  DateOfBirth: '',
  Gender: '',
  FatherName: '',
  MotherName: '',
  BloodGroup: '',
  Phone: '',
  EmergencyPhone: '',
  Address: '',
  SchoolOrClub: '',
  JoiningDate: '',
  MedicalNotes: '',
  Password: String(1001 + index),
}));

const users = [
  { Role: 'coach', Username: 'coach', Password: '0000', SwimmerId: '' },
  ...swimmers.map((swimmer) => ({
    Role: 'individual',
    Username: swimmer.Code.replace('#', 'sw-'),
    Password: swimmer.Password,
    SwimmerId: swimmer.SwimmerId,
  })),
];

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(swimmers), 'Swimmers');
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(users), 'Users');
XLSX.writeFile(workbook, 'public/AquaPulse.xlsx');
