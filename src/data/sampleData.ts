import {
  AttendanceStore,
  FeePayment,
  MEMBERSHIP_CYCLE_MONTHS,
  MONTHLY_COACHING_FEE,
  MembershipRenewal,
  PaymentMethod,
  QUARTERLY_MEMBERSHIP_FEE,
  SwimRecord,
  Swimmer,
  TargetTiming,
} from '../types/swim';
import { addExactMonthsISO, daysAgoISO, getMonthKey } from '../utils/timeUtils';

const BASE_SWIMMERS: Omit<Swimmer, 'accessPin' | 'targetTimings'>[] = [
  {
    id: 'sw-01',
    code: '#01',
    name: 'Aarav Sharma',
    ageGroup: 'Group I',
    squad: 'Senior A',
    primaryStroke: 'Freestyle',
    profileTheme: 'olympic',
    dateOfBirth: '2003-03-14',
    gender: 'Male',
    fatherName: 'Rajesh Sharma',
    motherName: 'Meera Sharma',
    bloodGroup: 'O+',
    phone: '+91 98450 11201',
    emergencyPhone: '+91 98450 11202',
    schoolOrClub: 'National Aquatic Centre',
    joiningDate: '2023-04-01',
    address: 'Indiranagar 2nd Stage, Bengaluru',
    medicalNotes: 'No known allergies',
  },
  {
    id: 'sw-02',
    code: '#02',
    name: 'Maya Lin',
    ageGroup: 'Group I',
    squad: 'Senior A',
    primaryStroke: 'Butterfly',
    profileTheme: 'underwater',
    dateOfBirth: '2004-07-22',
    gender: 'Female',
    fatherName: 'David Lin',
    motherName: 'Grace Lin',
    bloodGroup: 'A+',
    phone: '+91 98450 11203',
    emergencyPhone: '+91 98450 11204',
    schoolOrClub: 'Bengaluru Swim Academy',
    joiningDate: '2023-05-10',
    address: 'Koramangala 4th Block, Bengaluru',
    medicalNotes: 'Cleared for high-intensity sets',
  },
  {
    id: 'sw-03',
    code: '#03',
    name: "Liam O'Connor",
    ageGroup: 'Group I',
    squad: 'Senior A',
    primaryStroke: 'Backstroke',
    profileTheme: 'stadium',
    dateOfBirth: '2002-11-08',
    gender: 'Male',
    fatherName: "Patrick O'Connor",
    motherName: "Claire O'Connor",
    bloodGroup: 'B+',
    phone: '+91 98450 11205',
    emergencyPhone: '+91 98450 11206',
    schoolOrClub: 'Stonehill Aquatic Club',
    joiningDate: '2022-09-01',
    address: 'Whitefield Main Rd, Bengaluru',
  },
  {
    id: 'sw-04',
    code: '#04',
    name: 'Sofia Alvarez',
    ageGroup: 'Group I',
    squad: 'Senior A',
    primaryStroke: 'Breaststroke',
    profileTheme: 'dawn',
    dateOfBirth: '2004-01-30',
    gender: 'Female',
    fatherName: 'Carlos Alvarez',
    motherName: 'Elena Alvarez',
    bloodGroup: 'AB+',
    phone: '+91 98450 11207',
    schoolOrClub: 'Inventure Swim Club',
    joiningDate: '2023-01-15',
    address: 'Sarjapur Road, Bengaluru',
  },
  {
    id: 'sw-05',
    code: '#05',
    name: 'Noah Takahashi',
    ageGroup: 'Group II',
    squad: 'Senior A',
    primaryStroke: 'Freestyle',
    profileTheme: 'waves',
    dateOfBirth: '2011-09-19',
    gender: 'Male',
    fatherName: 'Kenji Takahashi',
    motherName: 'Yuki Takahashi',
    bloodGroup: 'O+',
    phone: '+91 98450 11209',
    schoolOrClub: 'Canadian International School',
    joiningDate: '2023-06-05',
    address: 'Hebbal Kempapura, Bengaluru',
  },
  {
    id: 'sw-06',
    code: '#06',
    name: 'Priya Nair',
    ageGroup: 'Group II',
    squad: 'Senior A',
    primaryStroke: 'Individual Medley',
    profileTheme: 'night',
    dateOfBirth: '2012-02-11',
    gender: 'Female',
    fatherName: 'Suresh Nair',
    motherName: 'Lakshmi Nair',
    bloodGroup: 'B+',
    phone: '+91 98450 11211',
    emergencyPhone: '+91 98450 11212',
    schoolOrClub: 'Delhi Public School East',
    joiningDate: '2023-08-01',
    address: 'HSR Layout Sector 2, Bengaluru',
  },
  {
    id: 'sw-07',
    code: '#07',
    name: 'Ethan Brooks',
    ageGroup: 'Group II',
    squad: 'Senior A',
    primaryStroke: 'Freestyle',
    profileTheme: 'olympic',
    dateOfBirth: '2011-12-03',
    gender: 'Male',
    fatherName: 'Marcus Brooks',
    motherName: 'Hannah Brooks',
    bloodGroup: 'A-',
    phone: '+91 98450 11213',
    schoolOrClub: 'Bishop Cotton Boys',
    joiningDate: '2024-01-08',
    address: 'Lavelle Road, Bengaluru',
  },
  {
    id: 'sw-08',
    code: '#08',
    name: 'Chloe Dubois',
    ageGroup: 'Group II',
    squad: 'Senior B',
    primaryStroke: 'Backstroke',
    profileTheme: 'underwater',
    dateOfBirth: '2012-05-27',
    gender: 'Female',
    fatherName: 'Laurent Dubois',
    motherName: 'Sophie Dubois',
    bloodGroup: 'O-',
    phone: '+91 98450 11215',
    schoolOrClub: 'Trio World Academy',
    joiningDate: '2024-02-01',
    address: 'Sahakarnagar, Bengaluru',
  },
  {
    id: 'sw-09',
    code: '#09',
    name: 'Lucas Mendes',
    ageGroup: 'Group III',
    squad: 'Senior B',
    primaryStroke: 'Breaststroke',
    profileTheme: 'dawn',
    dateOfBirth: '2013-06-15',
    gender: 'Male',
    fatherName: 'Gabriel Mendes',
    motherName: 'Isabella Mendes',
    bloodGroup: 'B+',
    phone: '+91 98450 11217',
    schoolOrClub: 'St. Joseph High School',
    joiningDate: '2024-03-04',
    address: 'Richmond Town, Bengaluru',
  },
  {
    id: 'sw-10',
    code: '#10',
    name: 'Ananya Rao',
    ageGroup: 'Group III',
    squad: 'Senior B',
    primaryStroke: 'Butterfly',
    profileTheme: 'stadium',
    dateOfBirth: '2013-10-04',
    gender: 'Female',
    fatherName: 'Prakash Rao',
    motherName: 'Sunita Rao',
    bloodGroup: 'A+',
    phone: '+91 98450 11219',
    emergencyPhone: '+91 98450 11220',
    schoolOrClub: 'Vidya Niketan School',
    joiningDate: '2024-04-01',
    address: 'Jayanagar 4th Block, Bengaluru',
  },
  {
    id: 'sw-11',
    code: '#11',
    name: 'Daniel Kim',
    ageGroup: 'Group III',
    squad: 'Senior B',
    primaryStroke: 'Freestyle',
    profileTheme: 'waves',
    dateOfBirth: '2014-01-21',
    gender: 'Male',
    fatherName: 'Min-Jae Kim',
    motherName: 'Ji-Hye Kim',
    bloodGroup: 'O+',
    phone: '+91 98450 11221',
    schoolOrClub: 'TISB Academy',
    joiningDate: '2024-05-01',
    address: 'Bellandur, Bengaluru',
  },
  {
    id: 'sw-12',
    code: '#12',
    name: 'Hannah Lindqvist',
    ageGroup: 'Group III',
    squad: 'Distance Group',
    primaryStroke: 'Freestyle',
    profileTheme: 'night',
    dateOfBirth: '2013-08-09',
    gender: 'Female',
    fatherName: 'Erik Lindqvist',
    motherName: 'Astrid Lindqvist',
    bloodGroup: 'A+',
    phone: '+91 98450 11223',
    schoolOrClub: 'Oakridge International',
    joiningDate: '2024-05-15',
    address: 'Dommasandra, Bengaluru',
  },
  {
    id: 'sw-13',
    code: '#13',
    name: 'Mateo Silva',
    ageGroup: 'Group IV',
    squad: 'Distance Group',
    primaryStroke: 'Freestyle',
    profileTheme: 'olympic',
    dateOfBirth: '2015-03-17',
    gender: 'Male',
    fatherName: 'Diego Silva',
    motherName: 'Camila Silva',
    bloodGroup: 'B-',
    phone: '+91 98450 11225',
    schoolOrClub: 'Indus International',
    joiningDate: '2024-06-01',
    address: 'JP Nagar 7th Phase, Bengaluru',
  },
  {
    id: 'sw-14',
    code: '#14',
    name: 'Zara Patel',
    ageGroup: 'Group IV',
    squad: 'Senior B',
    primaryStroke: 'Individual Medley',
    profileTheme: 'underwater',
    dateOfBirth: '2015-07-02',
    gender: 'Female',
    fatherName: 'Vikram Patel',
    motherName: 'Neha Patel',
    bloodGroup: 'AB+',
    phone: '+91 98450 11227',
    schoolOrClub: 'Kumarans Public School',
    joiningDate: '2024-07-01',
    address: 'Banashankari 3rd Stage, Bengaluru',
  },
  {
    id: 'sw-15',
    code: '#15',
    name: 'Caleb Wright',
    ageGroup: 'Group IV',
    squad: 'Senior B',
    primaryStroke: 'Backstroke',
    profileTheme: 'dawn',
    dateOfBirth: '2015-11-28',
    gender: 'Male',
    fatherName: 'Nathan Wright',
    motherName: 'Rachel Wright',
    bloodGroup: 'O+',
    phone: '+91 98450 11229',
    schoolOrClub: 'Bethany High School',
    joiningDate: '2024-08-05',
    address: 'Koramangala 6th Block, Bengaluru',
  },
  {
    id: 'sw-16',
    code: '#16',
    name: 'Elena Rossi',
    ageGroup: 'Group IV',
    squad: 'Distance Group',
    primaryStroke: 'Freestyle',
    profileTheme: 'stadium',
    dateOfBirth: '2016-01-12',
    gender: 'Female',
    fatherName: 'Marco Rossi',
    motherName: 'Giulia Rossi',
    bloodGroup: 'A+',
    phone: '+91 98450 11231',
    schoolOrClub: 'Deens Academy',
    joiningDate: '2024-09-01',
    address: 'Whitefield ECC Rd, Bengaluru',
  },
  {
    id: 'sw-17',
    code: '#17',
    name: 'Rohan Kulkarni',
    ageGroup: 'Group V',
    squad: 'Junior Performance',
    primaryStroke: 'Breaststroke',
    profileTheme: 'waves',
    dateOfBirth: '2017-04-06',
    gender: 'Male',
    fatherName: 'Anil Kulkarni',
    motherName: 'Deepa Kulkarni',
    bloodGroup: 'B+',
    phone: '+91 98450 11233',
    emergencyPhone: '+91 98450 11234',
    schoolOrClub: 'Malleshwaram Vidya Mandir',
    joiningDate: '2025-01-10',
    address: 'Malleshwaram 8th Cross, Bengaluru',
  },
  {
    id: 'sw-18',
    code: '#18',
    name: 'Isla MacLeod',
    ageGroup: 'Group V',
    squad: 'Junior Performance',
    primaryStroke: 'Butterfly',
    profileTheme: 'night',
    dateOfBirth: '2017-08-19',
    gender: 'Female',
    fatherName: 'Callum MacLeod',
    motherName: 'Fiona MacLeod',
    bloodGroup: 'O+',
    phone: '+91 98450 11235',
    schoolOrClub: 'Mallya Aditi International',
    joiningDate: '2025-02-01',
    address: 'Yelahanka New Town, Bengaluru',
  },
  {
    id: 'sw-19',
    code: '#19',
    name: 'Owen Gallagher',
    ageGroup: 'Group V',
    squad: 'Junior Performance',
    primaryStroke: 'Freestyle',
    profileTheme: 'olympic',
    dateOfBirth: '2017-10-25',
    gender: 'Male',
    fatherName: 'Sean Gallagher',
    motherName: 'Maeve Gallagher',
    bloodGroup: 'A+',
    phone: '+91 98450 11237',
    schoolOrClub: 'Legacy School',
    joiningDate: '2025-03-01',
    address: 'Hennur Main Rd, Bengaluru',
  },
  {
    id: 'sw-20',
    code: '#20',
    name: 'Nadia Hassan',
    ageGroup: 'Group V',
    squad: 'Junior Performance',
    primaryStroke: 'Backstroke',
    profileTheme: 'underwater',
    dateOfBirth: '2018-02-14',
    gender: 'Female',
    fatherName: 'Tariq Hassan',
    motherName: 'Amira Hassan',
    bloodGroup: 'AB-',
    phone: '+91 98450 11239',
    schoolOrClub: 'Sophia High School',
    joiningDate: '2025-04-01',
    address: 'Benson Town, Bengaluru',
  },
  {
    id: 'sw-21',
    code: '#21',
    name: 'Kai Nakamura',
    ageGroup: 'Group VI',
    squad: 'Junior Performance',
    primaryStroke: 'Individual Medley',
    profileTheme: 'dawn',
    dateOfBirth: '2019-05-08',
    gender: 'Male',
    fatherName: 'Haruto Nakamura',
    motherName: 'Aoi Nakamura',
    bloodGroup: 'O+',
    phone: '+91 98450 11241',
    schoolOrClub: 'Neev Academy',
    joiningDate: '2025-06-01',
    address: 'Yemalur, Bengaluru',
  },
  {
    id: 'sw-22',
    code: '#22',
    name: 'Grace Thornton',
    ageGroup: 'Group VI',
    squad: 'Distance Group',
    primaryStroke: 'Freestyle',
    profileTheme: 'stadium',
    dateOfBirth: '2019-09-13',
    gender: 'Female',
    fatherName: 'Edward Thornton',
    motherName: 'Emily Thornton',
    bloodGroup: 'B+',
    phone: '+91 98450 11243',
    schoolOrClub: 'Head Start Educational',
    joiningDate: '2025-07-01',
    address: 'Koramangala 3rd Block, Bengaluru',
  },
  {
    id: 'sw-23',
    code: '#23',
    name: 'Vikram Deshmukh',
    ageGroup: 'Group VI',
    squad: 'Junior Performance',
    primaryStroke: 'Freestyle',
    profileTheme: 'waves',
    dateOfBirth: '2019-11-30',
    gender: 'Male',
    fatherName: 'Sanjay Deshmukh',
    motherName: 'Kavita Deshmukh',
    bloodGroup: 'A+',
    phone: '+91 98450 11245',
    emergencyPhone: '+91 98450 11246',
    schoolOrClub: 'BGS National Public School',
    joiningDate: '2025-08-15',
    address: 'Bannerghatta Road, Bengaluru',
  },
  {
    id: 'sw-24',
    code: '#24',
    name: 'Freya Sorensen',
    ageGroup: 'Group VI',
    squad: 'Senior B',
    primaryStroke: 'Breaststroke',
    profileTheme: 'night',
    dateOfBirth: '2020-01-22',
    gender: 'Female',
    fatherName: 'Mikkel Sorensen',
    motherName: 'Maja Sorensen',
    bloodGroup: 'O-',
    phone: '+91 98450 11247',
    schoolOrClub: 'Redbridge International',
    joiningDate: '2025-09-01',
    address: 'Electronic City Phase 1, Bengaluru',
  },
  {
    id: 'sw-25',
    code: '#25',
    name: 'Leo Castellanos',
    ageGroup: 'Group VI',
    squad: 'Distance Group',
    primaryStroke: 'Butterfly',
    profileTheme: 'olympic',
    dateOfBirth: '2019-07-04',
    gender: 'Male',
    fatherName: 'Javier Castellanos',
    motherName: 'Lucia Castellanos',
    bloodGroup: 'B+',
    phone: '+91 98450 11249',
    schoolOrClub: 'Harvest International',
    joiningDate: '2025-10-01',
    address: 'Kodathi Gate, Bengaluru',
  },
];

interface SeedSpec {
  swimmerIndex: number;
  stroke: string;
  distance: string;
  times: [number, number, number, number];
  targetSeconds: number;
  targetLabel?: string;
  note?: string;
}

const SEED_SPECS: SeedSpec[] = [
  { swimmerIndex: 0, stroke: 'Freestyle', distance: '50m', times: [25.405, 25.122, 24.854, 24.382], targetSeconds: 24.0, targetLabel: 'State Qualifying', note: 'Clean block start, strong finish' },
  { swimmerIndex: 1, stroke: 'Freestyle', distance: '50m', times: [26.854, 26.542, 26.218, 25.792], targetSeconds: 25.5, targetLabel: 'Women Open Cut', note: 'High tempo sprint freestyle' },
  { swimmerIndex: 3, stroke: 'Freestyle', distance: '50m', times: [27.412, 27.105, 26.824, 26.445], targetSeconds: 26.2, targetLabel: 'Senior Women Cut', note: 'Fast flip turn momentum' },
  { swimmerIndex: 4, stroke: 'Freestyle', distance: '50m', times: [25.882, 25.604, 25.308, 24.941], targetSeconds: 24.75, targetLabel: 'District Gold', note: 'Negative split drill carryover' },
  { swimmerIndex: 5, stroke: 'Freestyle', distance: '50m', times: [27.624, 27.318, 27.042, 26.685], targetSeconds: 26.5, targetLabel: 'Group II Cut', note: 'Clean streamlined breakout' },
  { swimmerIndex: 6, stroke: 'Freestyle', distance: '50m', times: [26.205, 26.051, 25.752, 26.186], targetSeconds: 25.5, targetLabel: 'Sub-25.5 Goal', note: 'Heavy leg fatigue from morning gym' },
  { swimmerIndex: 7, stroke: 'Freestyle', distance: '50m', times: [27.985, 27.684, 27.412, 27.115], targetSeconds: 26.9, targetLabel: 'Sub-27 Goal', note: 'Steady sprint cadence' },
  { swimmerIndex: 10, stroke: 'Freestyle', distance: '50m', times: [26.752, 26.428, 26.154, 25.821], targetSeconds: 25.9, targetLabel: 'Monthly Target', note: 'Improved breakout speed' },
  { swimmerIndex: 13, stroke: 'Freestyle', distance: '50m', times: [29.424, 29.018, 28.652, 28.214], targetSeconds: 28.0, targetLabel: 'Junior Cut', note: 'Strong closing 15m kick' },
  { swimmerIndex: 18, stroke: 'Freestyle', distance: '50m', times: [27.954, 27.602, 27.406, 26.952], targetSeconds: 27.0, targetLabel: 'Sub-27 Milestone', note: 'New PB in time trial' },
  { swimmerIndex: 22, stroke: 'Freestyle', distance: '50m', times: [28.504, 28.208, 28.055, 28.442], targetSeconds: 27.8, targetLabel: 'Season Goal', note: 'Late breathing at 35m mark' },
  { swimmerIndex: 23, stroke: 'Freestyle', distance: '50m', times: [31.954, 31.482, 30.985, 30.412], targetSeconds: 30.0, targetLabel: 'Kids District Cut', note: 'Great streamline push-off' },

  { swimmerIndex: 0, stroke: 'Freestyle', distance: '100m', times: [55.902, 55.205, 54.654, 53.921], targetSeconds: 53.5, targetLabel: 'National Cut', note: 'Tightened flip turn underwaters' },
  { swimmerIndex: 4, stroke: 'Freestyle', distance: '100m', times: [56.806, 56.352, 55.951, 56.408], targetSeconds: 55.5, targetLabel: 'Season Cut', note: 'Went out too fast first 50m' },
  { swimmerIndex: 10, stroke: 'Freestyle', distance: '100m', times: [58.105, 57.602, 57.308, 56.724], targetSeconds: 56.5, targetLabel: 'State Meet', note: 'Consistent 28.3 / 28.4 splits' },
  { swimmerIndex: 11, stroke: 'Freestyle', distance: '100m', times: [59.854, 59.302, 58.951, 58.405], targetSeconds: 58.0, targetLabel: 'Sub-58 Target', note: 'Steady stroke rate' },

  { swimmerIndex: 1, stroke: 'Butterfly', distance: '50m', times: [27.652, 27.304, 27.025, 26.581], targetSeconds: 26.4, targetLabel: 'State Podium', note: 'Sharp underwater dolphin kicks' },
  { swimmerIndex: 9, stroke: 'Butterfly', distance: '50m', times: [28.904, 28.602, 28.356, 28.784], targetSeconds: 28.0, targetLabel: 'Sub-28 Goal', note: 'Timing off on final touch' },
  { swimmerIndex: 17, stroke: 'Butterfly', distance: '50m', times: [29.805, 29.402, 29.104, 28.522], targetSeconds: 28.6, targetLabel: 'Junior Cut', note: 'Strong tempo maintenance' },
  { swimmerIndex: 1, stroke: 'Butterfly', distance: '100m', times: [62.405, 61.752, 61.104, 60.251], targetSeconds: 59.9, targetLabel: 'Sub-1:00 Barrier', note: 'Broke 61s barrier' },
  { swimmerIndex: 24, stroke: 'Butterfly', distance: '100m', times: [64.904, 64.452, 64.106, 63.482], targetSeconds: 63.0, targetLabel: 'Club Record', note: 'Better second 50m rhythm' },

  { swimmerIndex: 2, stroke: 'Backstroke', distance: '50m', times: [28.104, 27.852, 27.541, 27.124], targetSeconds: 27.0, targetLabel: 'State Cut', note: 'High hip position off wall' },
  { swimmerIndex: 7, stroke: 'Backstroke', distance: '50m', times: [29.452, 29.206, 28.954, 29.385], targetSeconds: 28.5, targetLabel: 'Monthly Goal', note: 'Shortened flag-to-wall finish' },
  { swimmerIndex: 14, stroke: 'Backstroke', distance: '50m', times: [30.156, 29.852, 29.604, 29.082], targetSeconds: 29.0, targetLabel: 'Sub-29 Goal', note: 'Explosive start wedge push' },
  { swimmerIndex: 19, stroke: 'Backstroke', distance: '50m', times: [31.204, 30.852, 30.605, 30.181], targetSeconds: 30.0, targetLabel: 'Sub-30 Goal', note: 'Steady improvement' },
  { swimmerIndex: 2, stroke: 'Backstroke', distance: '100m', times: [60.805, 60.152, 59.704, 59.102], targetSeconds: 59.2, targetLabel: 'Sub-59.2 Cut', note: 'Sub-60 target locked' },

  { swimmerIndex: 3, stroke: 'Breaststroke', distance: '50m', times: [32.952, 32.605, 32.284, 31.842], targetSeconds: 31.5, targetLabel: 'State Finals', note: 'Longer glide phase efficiency' },
  { swimmerIndex: 8, stroke: 'Breaststroke', distance: '50m', times: [33.404, 33.152, 32.905, 33.428], targetSeconds: 32.5, targetLabel: 'District Cut', note: 'Rushed pullout sequence' },
  { swimmerIndex: 16, stroke: 'Breaststroke', distance: '50m', times: [34.902, 34.504, 34.156, 33.621], targetSeconds: 33.5, targetLabel: 'Junior Podium', note: 'Stronger whip kick snap' },
  { swimmerIndex: 23, stroke: 'Breaststroke', distance: '50m', times: [33.854, 33.602, 33.306, 32.952], targetSeconds: 33.0, targetLabel: 'Sub-33 Target', note: 'Clean turn execution' },
  { swimmerIndex: 3, stroke: 'Breaststroke', distance: '100m', times: [72.604, 71.952, 71.406, 70.682], targetSeconds: 70.0, targetLabel: 'Sub-1:10 Goal', note: 'Consistent stroke count per lap' },

  { swimmerIndex: 5, stroke: 'Individual Medley', distance: '200m', times: [138.405, 136.902, 135.804, 134.152], targetSeconds: 133.5, targetLabel: 'State Gold', note: 'Faster back-to-breast transition' },
  { swimmerIndex: 13, stroke: 'Individual Medley', distance: '200m', times: [144.204, 143.106, 142.302, 143.554], targetSeconds: 141.0, targetLabel: 'Season Goal', note: 'Breaststroke split faded' },
  { swimmerIndex: 20, stroke: 'Individual Medley', distance: '200m', times: [148.902, 147.604, 146.506, 144.902], targetSeconds: 144.0, targetLabel: 'Junior Finals', note: 'Strong freestyle closing 50m' },

  { swimmerIndex: 11, stroke: 'Freestyle', distance: '400m', times: [272.504, 269.802, 267.405, 264.901], targetSeconds: 264.0, targetLabel: 'Distance Cut', note: 'Negative split on final 100m' },
  { swimmerIndex: 12, stroke: 'Freestyle', distance: '400m', times: [268.902, 267.105, 265.604, 267.852], targetSeconds: 263.0, targetLabel: 'Sub-4:23 Goal', note: 'Mid-race pacing drift' },
  { swimmerIndex: 15, stroke: 'Freestyle', distance: '800m', times: [564.204, 559.402, 555.806, 551.102], targetSeconds: 550.0, targetLabel: 'Endurance Cut', note: 'Locked 1:08.8 per 100m pace' },
  { swimmerIndex: 21, stroke: 'Freestyle', distance: '200m', times: [133.604, 132.402, 131.505, 130.151], targetSeconds: 129.5, targetLabel: 'Sub-2:10 Goal', note: 'Strong aerobic threshold test' },

  { swimmerIndex: 0, stroke: 'Freestyle', distance: '25m', times: [11.682, 11.554, 11.425, 11.241], targetSeconds: 11.1, targetLabel: 'Sprint Explosive', note: 'Dive sprint set' },
  { swimmerIndex: 6, stroke: 'Freestyle', distance: '25m', times: [12.054, 11.952, 11.884, 11.712], targetSeconds: 11.6, targetLabel: 'Start Speed', note: 'Improved reaction time' },
];

export const DEFAULT_SWIMMERS: Swimmer[] = BASE_SWIMMERS.map((base, idx) => {
  const targets: TargetTiming[] = SEED_SPECS.filter(
    (s) => s.swimmerIndex === idx
  ).map((s, tIdx) => ({
    id: `tgt-${base.id}-${tIdx + 1}`,
    stroke: s.stroke,
    distance: s.distance,
    targetSeconds: s.targetSeconds,
    label: s.targetLabel,
  }));

  return {
    ...base,
    accessPin: String(1001 + idx), // #01 -> 1001, #02 -> 1002 ... #25 -> 1025
    targetTimings: targets,
  };
});

export function buildSampleRecords(swimmers: Swimmer[] = DEFAULT_SWIMMERS): SwimRecord[] {
  const records: SwimRecord[] = [];
  const dayOffsets = [48, 34, 10, 1];
  let counter = 1;

  for (const spec of SEED_SPECS) {
    const swimmer = swimmers[spec.swimmerIndex];
    if (!swimmer) continue;

    spec.times.forEach((timeSeconds, idx) => {
      const stagger = spec.swimmerIndex % 3;
      const offset =
        idx === 3 ? 1 : Math.max(2, dayOffsets[idx] - stagger);
      records.push({
        id: `rec-seed-${counter++}`,
        swimmerId: swimmer.id,
        swimmerName: swimmer.name,
        stroke: spec.stroke,
        distance: spec.distance,
        timeSeconds,
        date: daysAgoISO(offset),
        notes:
          idx === 3
            ? 'Yesterday session split'
            : idx === 2
              ? 'Weekly benchmark set'
              : 'Monthly endurance check',
        createdAt: Date.now() - offset * 86400000 - counter * 1000,
      });
    });

    // Add Today's session timing so Daily (Today vs Yesterday) has live millisecond deltas
    const yesterdayTime = spec.times[3];
    const prevWeekTime = spec.times[2];
    const isTrendingUp = yesterdayTime > prevWeekTime;
    const dailyShift = isTrendingUp
      ? 0.085 + (spec.swimmerIndex % 4) * 0.042
      : -(0.072 + (spec.swimmerIndex % 5) * 0.038);
    const todayTime = Math.max(
      5,
      Math.round((yesterdayTime + dailyShift) * 1000) / 1000
    );

    records.push({
      id: `rec-seed-${counter++}`,
      swimmerId: swimmer.id,
      swimmerName: swimmer.name,
      stroke: spec.stroke,
      distance: spec.distance,
      timeSeconds: todayTime,
      date: daysAgoISO(0),
      notes: spec.note,
      createdAt: Date.now() - counter * 1000,
    });
  }

  return records;
}

export function buildSampleFeePayments(swimmers: Swimmer[] = DEFAULT_SWIMMERS): FeePayment[] {
  const now = new Date();
  const currMonthKey = getMonthKey(now);
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 3);
  const prevMonthKey = getMonthKey(prevDate);

  const methods: PaymentMethod[] = ['UPI', 'UPI', 'Cash', 'Bank Transfer', 'UPI'];
  const pendingIndices = new Set([6, 9, 13, 17, 20, 22, 24]);

  const payments: FeePayment[] = [];

  swimmers.forEach((sw, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const payDay = String((idx % 5) + 1).padStart(2, '0');
    const method = methods[idx % methods.length];

    payments.push({
      id: `fee-${prevMonthKey}-${sw.id}`,
      swimmerId: sw.id,
      monthKey: prevMonthKey,
      amount: MONTHLY_COACHING_FEE,
      paidDate: `${prevMonthKey}-${payDay}`,
      method,
      referenceId: method === 'UPI' ? `UPI${prevMonthKey.replace('-', '')}${num}` : undefined,
      receiptNo: `AQP-${prevMonthKey.replace('-', '')}-${num}`,
      notes: 'Paid within 1st–5th window',
    });

    if (!pendingIndices.has(idx)) {
      const clampedDay = Math.min(Number(payDay), now.getDate());
      const dayStr = String(Math.max(1, clampedDay)).padStart(2, '0');
      payments.push({
        id: `fee-${currMonthKey}-${sw.id}`,
        swimmerId: sw.id,
        monthKey: currMonthKey,
        amount: MONTHLY_COACHING_FEE,
        paidDate: `${currMonthKey}-${dayStr}`,
        method,
        referenceId: method === 'UPI' ? `UPI${currMonthKey.replace('-', '')}${num}` : undefined,
        receiptNo: `AQP-${currMonthKey.replace('-', '')}-${num}`,
        notes: Number(dayStr) <= 5 ? 'Paid on time (1st–5th)' : 'Received',
      });
    }
  });

  return payments;
}

export function buildSampleAttendance(swimmers: Swimmer[] = DEFAULT_SWIMMERS): AttendanceStore {
  const store: AttendanceStore = {};

  for (let d = 6; d >= 0; d--) {
    const dateISO = daysAgoISO(d);
    const dayMap: Record<string, 'present' | 'absent' | 'late' | 'excused'> = {};

    swimmers.forEach((sw, idx) => {
      const seed = (idx * 7 + d * 13) % 23;
      if (seed === 0 || seed === 11) {
        dayMap[sw.id] = 'absent';
      } else if (seed === 5) {
        dayMap[sw.id] = 'late';
      } else if (seed === 17) {
        dayMap[sw.id] = 'excused';
      } else {
        dayMap[sw.id] = 'present';
      }
    });

    store[dateISO] = dayMap;
  }

  return store;
}

export function buildSampleMembershipRenewals(
  swimmers: Swimmer[] = DEFAULT_SWIMMERS
): MembershipRenewal[] {
  const methods: PaymentMethod[] = ['UPI', 'Bank Transfer', 'Cash', 'Card', 'UPI'];
  const renewals: MembershipRenewal[] = [];

  swimmers.forEach((sw, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    // Mix of expired (92–102 days ago), due soon (82–89 days ago), and active (15–65 days ago)
    let daysAgoRenewed: number;
    if (idx % 6 === 2) {
      daysAgoRenewed = 94 + (idx % 8); // Expired (past exact 3 months)
    } else if (idx % 6 === 4) {
      daysAgoRenewed = 84 + (idx % 5); // Due within 10 days
    } else {
      daysAgoRenewed = 15 + ((idx * 7) % 52); // Active
    }

    const renewedDate = daysAgoISO(daysAgoRenewed);
    const validUntilDate = addExactMonthsISO(
      renewedDate,
      MEMBERSHIP_CYCLE_MONTHS
    );
    const method = methods[idx % methods.length];

    renewals.push({
      id: `mem-seed-${sw.id}`,
      swimmerId: sw.id,
      renewedDate,
      validUntilDate,
      amount: QUARTERLY_MEMBERSHIP_FEE,
      method,
      referenceId:
        method === 'UPI' ? `MEM${renewedDate.replace(/-/g, '')}${num}` : undefined,
      receiptNo: `AQP-MEM-${renewedDate.replace(/-/g, '').slice(0, 6)}-${num}`,
      notes: 'Quarterly 3-month swimming club membership',
    });
  });

  return renewals;
}
