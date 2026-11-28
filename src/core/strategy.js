// Temel strateji: 4–8 deste, krupiye soft 17'de durur (S17), split sonrası double serbest (DAS), geç teslim.
// Kodlar: H = kart çek, S = dur, D = double (olmazsa çek), Ds = double (olmazsa dur),
//         P = böl, R = teslim ol (olmazsa çek)

export const UPCARDS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];

const row = (s) => s.split(' ');

export const HARD = [
  ['8−', row('H H H H H H H H H H')],
  ['9', row('H D D D D H H H H H')],
  ['10', row('D D D D D D D D H H')],
  ['11', row('D D D D D D D D D H')],
  ['12', row('H H S S S H H H H H')],
  ['13', row('S S S S S H H H H H')],
  ['14', row('S S S S S H H H H H')],
  ['15', row('S S S S S H H H R H')],
  ['16', row('S S S S S H H R R R')],
  ['17+', row('S S S S S S S S S S')],
];

export const SOFT = [
  ['A,2', row('H H H D D H H H H H')],
  ['A,3', row('H H H D D H H H H H')],
  ['A,4', row('H H D D D H H H H H')],
  ['A,5', row('H H D D D H H H H H')],
  ['A,6', row('H D D D D H H H H H')],
  ['A,7', row('S Ds Ds Ds Ds S S H H H')],
  ['A,8', row('S S S S S S S S S S')],
  ['A,9', row('S S S S S S S S S S')],
];

export const PAIRS = [
  ['2,2', row('P P P P P P H H H H')],
  ['3,3', row('P P P P P P H H H H')],
  ['4,4', row('H H H P P H H H H H')],
  ['5,5', row('D D D D D D D D H H')],
  ['6,6', row('P P P P P H H H H H')],
  ['7,7', row('P P P P P P H H H H')],
  ['8,8', row('P P P P P P P P P P')],
  ['9,9', row('P P P P P S P P S S')],
  ['10,10', row('S S S S S S S S S S')],
  ['A,A', row('P P P P P P P P P P')],
];

export const ACTIONS = {
  H: { short: 'H', label: 'Kart çek' },
  S: { short: 'S', label: 'Dur' },
  D: { short: 'D', label: 'Double, olmazsa çek' },
  Ds: { short: 'Ds', label: 'Double, olmazsa dur' },
  P: { short: 'P', label: 'Böl' },
  R: { short: 'R', label: 'Teslim ol, olmazsa çek' },
};

// En değerli Hi-Lo sapmaları (çok desteli, S17). index = bu gerçek sayımda ve üstünde yap.
export const DEVIATIONS = [
  { hand: 'Sigorta', up: 'A', index: 3, play: 'Sigorta al', base: 'Sigorta alma' },
  { hand: '16', up: '10', index: 0, play: 'Dur', base: 'Çek (ya da teslim ol)' },
  { hand: '15', up: '10', index: 4, play: 'Dur', base: 'Çek (ya da teslim ol)' },
  { hand: '10,10', up: '5', index: 5, play: 'Böl', base: 'Dur' },
  { hand: '10,10', up: '6', index: 4, play: 'Böl', base: 'Dur' },
  { hand: '10', up: '10', index: 4, play: 'Double', base: 'Çek' },
  { hand: '12', up: '3', index: 2, play: 'Dur', base: 'Çek' },
  { hand: '12', up: '2', index: 3, play: 'Dur', base: 'Çek' },
  { hand: '11', up: 'A', index: 1, play: 'Double', base: 'Çek' },
  { hand: '9', up: '2', index: 1, play: 'Double', base: 'Çek' },
  { hand: '10', up: 'A', index: 4, play: 'Double', base: 'Çek' },
  { hand: '9', up: '7', index: 3, play: 'Double', base: 'Çek' },
  { hand: '16', up: '9', index: 5, play: 'Dur', base: 'Çek (ya da teslim ol)' },
  { hand: '13', up: '2', index: -1, play: 'Dur', base: 'Çek' },
  { hand: '12', up: '4', index: 0, play: 'Dur', base: 'Çek' },
  { hand: '12', up: '5', index: -2, play: 'Dur', base: 'Çek' },
  { hand: '12', up: '6', index: -1, play: 'Dur', base: 'Çek' },
  { hand: '13', up: '3', index: -2, play: 'Dur', base: 'Çek' },
];

export const BET_RAMP = [
  { tc: '+1 ve altı', units: 1 },
  { tc: '+2', units: 2 },
  { tc: '+3', units: 4 },
  { tc: '+4', units: 6 },
  { tc: '+5 ve üstü', units: 8 },
];
