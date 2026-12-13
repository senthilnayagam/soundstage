// Ready-made sets. A set is plain JSON (same format the editor saves/exports),
// so anything built here can also be built, saved and re-loaded by users.
//
// item:   { type, pos:[x,y,z], rot: degrees about Y  (or [rx,ry,rz]), color?, params?, name? }
// camera: { name, focal, sensor, aspect, duration, ease, shake, keys:[{ t, pos, target, focal? }] }

const I = (type, x, z, rot = 0, o = {}) => {
  const { y = 0, ...rest } = o;
  return { type, pos: [x, y, z], rot, ...rest };
};

// Three-walled room (open 4th wall at +Z, towards camera).
function room({ w, d, h = 3, floor = '#c8b49a', wall = '#e8e0d0', back = {}, left = {}, right = {} }) {
  const mk = (spec, len, x, z, rot) => {
    if (spec === false) return [];
    const type = spec.type || 'wall';
    return [I(type, x, z, rot, { color: spec.color || wall, params: { w: len, h, ...(spec.params || {}) }, name: spec.name })];
  };
  return [
    I('floor', 0, 0, 0, { color: floor, params: { w, d }, name: 'Set floor' }),
    ...mk({ name: 'Back wall', ...back }, w, 0, -d / 2, 0),
    ...mk({ name: 'Left wall', ...left }, d, -w / 2, 0, 90),
    ...mk({ name: 'Right wall', ...right }, d, w / 2, 0, -90),
  ];
}
const cam = (name, focal, keys, o = {}) => ({ name, focal, sensor: 's35', aspect: 2.39, duration: 6, ease: true, shake: 0, keys, ...o });
const K = (t, pos, target, focal) => (focal ? { t, pos, target, focal } : { t, pos, target });
const table4 = (x, z, o = {}) => [
  I('rest_table', x, z, 0, { params: { w: 0.8, d: 0.8, setting: 1 } }),
  I('chair', x, z - 0.6, 0), I('chair', x, z + 0.6, 180), I('chair', x - 0.6, z, 90), I('chair', x + 0.6, z, -90),
  ...(o.lamp ? [I('pendant_lamp', x, z, 0, { y: o.lamp })] : []),
];

export const SETS = [
  // ------------------------------------------------------------------
  {
    id: 'home_living', name: 'Home – Living & Dining', category: 'Interior',
    description: '7×5.5 m apartment living room with dining corner, ceiling fan and pooja shelf.',
    env: 'interior',
    items: [
      ...room({ w: 7, d: 5.5, h: 3, floor: '#cdbba0', wall: '#efe6d2',
        back: { type: 'wall_window', params: { ww: 1.8, wh: 1.3, off: 1.6 } },
        left: { type: 'wall_door', params: { off: -1.6 } } }),
      I('rug', -0.8, -1.1, 0, { params: { w: 2.6, d: 1.8 } }),
      I('sofa', -0.8, -2.2, 0, { params: { w: 2.1 } }),
      I('coffee_table', -0.8, -1.1),
      I('armchair', -2.6, -1.0, 90),
      I('tv_unit', 3.2, -0.9, -90),
      I('tv', 3.2, -0.9, -90, { y: 0.5 }),
      I('bookshelf', -3.0, -2.52, 0),
      I('floor_lamp', -2.3, -2.3),
      I('plant', 3.0, -2.4),
      I('picture_frame', -0.8, -2.68, 0, { y: 1.45, params: { w: 1.2, h: 0.7 } }),
      I('wall_clock', 3.43, 0.9, -90, { y: 2.1 }),
      I('pooja_shelf', 3.28, -2.1, -90, { y: 1.2 }),
      I('ceiling_fan', -0.8, -1.1, 0, { y: 3 }),
      I('dining_table', 1.5, 1.4, 0, { params: { w: 1.4, d: 0.85 } }),
      I('chair', 1.15, 0.8, 0), I('chair', 1.85, 0.8, 0), I('chair', 1.15, 2.0, 180), I('chair', 1.85, 2.0, 180),
      I('shoe_rack', -3.25, 2.4, 90),
      I('actor_seated', -0.4, -2.05, 0, { y: 0.08, name: 'Stand-in: Father' }),
      I('actor', 0.9, -0.3, -40, { color: '#c2477a', name: 'Stand-in: Daughter' }),
    ],
    cameras: [
      cam('A Cam – Wide master', 24, [K(0, [0, 1.6, 6.5], [0, 1.1, -1.5])]),
      cam('B Cam – Push in on sofa', 35, [K(0, [-0.8, 1.3, 3.5], [-0.6, 1.0, -2.0]), K(6, [-0.8, 1.2, 0.8], [-0.5, 1.0, -2.0])]),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'bedroom', name: 'Home – Bedroom', category: 'Interior',
    description: '5×4.5 m bedroom: double bed, wardrobe, curtained window.',
    env: 'interior',
    items: [
      ...room({ w: 5, d: 4.5, h: 3, floor: '#b89878', wall: '#dfe6ee',
        left: { type: 'wall_window', params: { ww: 1.6, wh: 1.2 } },
        right: { type: 'wall_door', params: { off: 1.4 } } }),
      I('bed', 0, -1.08),
      I('nightstand', -1.15, -1.95), I('nightstand', 1.15, -1.95),
      I('table_lamp', -1.15, -1.95, 0, { y: 0.55 }), I('table_lamp', 1.15, -1.95, 0, { y: 0.55 }),
      I('wardrobe', 2.12, -1.0, -90, { params: { w: 1.6, h: 2.1 } }),
      I('rug', 0, 0.55, 0, { color: '#4a5d7a', params: { w: 2, d: 1.3 } }),
      I('curtain', -2.36, 0, 90),
      I('ceiling_fan', 0, -0.5, 0, { y: 3 }),
      I('picture_frame', 0, -2.16, 0, { y: 1.5, params: { w: 1, h: 0.6 } }),
      I('plastic_chair', -1.7, 1.3, 45),
      I('actor', 0.8, 0.6, -160, { name: 'Stand-in: Mother', color: '#9b59b6' }),
    ],
    cameras: [
      cam('A Cam – Wide', 28, [K(0, [0, 1.5, 4.5], [0, 0.9, -1])]),
      cam('B Cam – Slow push', 40, [K(0, [1.8, 1.4, 2.2], [0, 0.7, -1.4]), K(6, [1.0, 1.2, 0.8], [0, 0.7, -1.4])]),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'restaurant', name: 'Restaurant / Mess', category: 'Interior',
    description: '12×9 m restaurant: bar counter, booths, 4-top tables, kitchen pass, cash counter.',
    env: 'interior',
    items: [
      ...room({ w: 12, d: 9, h: 3.5, floor: '#7d6650', wall: '#e9d8b8',
        back: { type: 'wall_door', params: { off: 3.8 } },
        left: { type: 'wall_window', params: { ww: 3, wh: 1.6, sill: 0.8 } },
        right: { type: 'wall_door', params: { off: 3.0, dw: 1.4, dh: 2.3 } } }),
      I('bar_counter', -2.5, -3.3, 0, { params: { w: 4 } }),
      I('bar_stool', -4.0, -2.5), I('bar_stool', -3.0, -2.5), I('bar_stool', -2.0, -2.5), I('bar_stool', -1.0, -2.5),
      I('shelf_bottles', -2.5, -4.35, 0, { y: 1.2, params: { w: 3 } }),
      I('kitchen_pass', 1.6, -4.05, 0, { params: { w: 2 } }),
      I('menu_board', 1.6, -4.42, 0, { y: 1.85 }),
      ...table4(-1.0, 0, { lamp: 3.5 }), ...table4(1.6, 0, { lamp: 3.5 }), ...table4(4.2, -1.6, { lamp: 3.5 }),
      ...table4(-1.0, 2.5, { lamp: 3.5 }), ...table4(1.6, 2.5, { lamp: 3.5 }),
      I('booth', -5.0, -1.75, 0), I('rest_table', -5.0, -1.0, 0, { params: { w: 1.2, d: 0.7, setting: 1 } }), I('booth', -5.0, -0.25, 180),
      I('booth', -5.0, 1.45, 0), I('rest_table', -5.0, 2.2, 0, { params: { w: 1.2, d: 0.7, setting: 1 } }), I('booth', -5.0, 2.95, 180),
      I('cash_counter', 4.6, 1.0, -90),
      I('plant', 5.4, -3.9), I('plant', -5.4, 3.9),
      I('actor', 0.3, 1.25, 90, { name: 'Stand-in: Waiter', color: '#ecf0f1' }),
      I('actor_seated', 1.6, -0.6, 0, { name: 'Stand-in: Diner 1' }),
      I('actor_seated', 1.6, 0.6, 180, { name: 'Stand-in: Diner 2', color: '#c2477a' }),
    ],
    cameras: [
      cam('A Cam – Wide', 24, [K(0, [0, 2.0, 9], [0, 1.0, -2])]),
      cam('B Cam – Tracking past tables', 35, [K(0, [-4, 1.5, 5], [-2, 1, 0]), K(8, [4, 1.5, 5], [2, 1, 0])], { duration: 8 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'courtroom', name: 'Courtroom', category: 'Interior',
    description: '12×14 m courtroom: raised dais, clerk desk, witness box, accused dock, lawyers\' tables, gallery.',
    env: 'interior',
    items: [
      ...room({ w: 12, d: 14, h: 4.5, floor: '#7a5a3c', wall: '#e9dfc9',
        back: { type: 'wall_door', params: { off: -4.5 } },
        left: { type: 'wall_window', params: { ww: 2, wh: 2, sill: 1.2 } },
        right: { type: 'wall_window', params: { ww: 2, wh: 2, sill: 1.2 } } }),
      I('judge_bench', 0, -4.9, 0, { params: { w: 3.6 } }),
      I('high_back_chair', 0, -5.9, 0, { y: 0.45 }),
      I('flag', -2.0, -6.4, 0, { y: 0.45 }),
      I('picture_frame', 0, -6.93, 0, { y: 2.4, color: '#c9a227', params: { w: 1, h: 1 }, name: 'Emblem' }),
      I('clerk_desk', 0, -3.5, 0), I('chair', 0, -4.15, 0),
      I('witness_box', -3.8, -4.0, 30),
      I('dock', 4.0, -2.5, -90),
      I('counsel_table', -2.3, -1.2, 180), I('counsel_table', 2.3, -1.2, 180),
      I('chair', -3.0, -0.4, 180), I('chair', -2.3, -0.4, 180), I('chair', -1.6, -0.4, 180),
      I('chair', 1.6, -0.4, 180), I('chair', 2.3, -0.4, 180), I('chair', 3.0, -0.4, 180),
      I('court_railing', 0, 0.6, 0, { params: { w: 11.8, gate: 1 } }),
      ...[1.8, 3.2, 4.6, 6.0].flatMap((z) => [I('gallery_bench', -3.0, z, 180, { params: { w: 4.2 } }), I('gallery_bench', 3.0, z, 180, { params: { w: 4.2 } })]),
      I('ceiling_fan', -3, -2, 0, { y: 4.5 }), I('ceiling_fan', 3, -2, 0, { y: 4.5 }), I('ceiling_fan', -3, 3, 0, { y: 4.5 }), I('ceiling_fan', 3, 3, 0, { y: 4.5 }),
      I('wall_clock', 5.93, -3, -90, { y: 3 }),
      I('actor_seated', 0, -5.85, 0, { y: 0.5, name: 'Stand-in: Judge', color: '#111111' }),
      I('actor', -3.8, -4.0, 30, { y: 0.3, name: 'Stand-in: Witness', color: '#27ae60' }),
      I('actor', -1.0, -2.3, 180, { name: 'Stand-in: Lawyer', color: '#222222' }),
      I('actor', 4.0, -2.5, -90, { y: 0.2, name: 'Stand-in: Accused', color: '#d35400' }),
    ],
    cameras: [
      cam('A Cam – Gallery master', 24, [K(0, [0, 2.6, 8.5], [0, 1.5, -4.5])]),
      cam('B Cam – Reveal judge (crane up)', 50, [K(0, [0, 0.9, -2.2], [0, 1.6, -5.4]), K(6, [0, 2.6, -0.5], [0, 1.6, -5.4])]),
      cam('C Cam – Witness CU', 85, [K(0, [-1.5, 1.6, -2.3], [-3.8, 1.75, -4.0])], { aspect: 2.39 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'police_station', name: 'Police Station', category: 'Interior',
    description: '12×10 m station: front desk, inspector\'s desk, constable desks, lock-up cell, lockers.',
    env: 'interior',
    items: [
      ...room({ w: 12, d: 10, h: 3.2, floor: '#b8b2a6', wall: '#d4e0cf',
        left: { type: 'wall_window', params: { ww: 1.8, wh: 1.2 } },
        right: { type: 'wall_door', params: { off: 3.0, dw: 1.2 } } }),
      I('sign_board', -2.0, -4.92, 0, { y: 2.45, params: { text: 'POLICE STATION', w: 3, h: 0.5 } }),
      I('front_desk', -1.0, 1.2, 0),
      I('office_chair', -1.0, 0.35, 0),
      I('computer', -1.5, 1.05, 0, { y: 0.76 }),
      I('office_desk', -4.0, -3.0, 180, { params: { w: 1.6 } }),
      I('office_chair', -4.0, -3.7, 0), I('chair', -4.4, -2.2, 180), I('chair', -3.6, -2.2, 180),
      I('flag', -5.3, -4.5),
      I('filing_cabinet', -5.63, -1.3, 90), I('filing_cabinet', -5.63, -0.8, 90), I('filing_cabinet', -5.63, -0.3, 90),
      I('office_desk', -3.8, 0.0, 180), I('office_chair', -3.8, -0.65, 0), I('computer', -3.8, 0.0, 0, { y: 0.76 }),
      I('office_desk', -1.2, -2.2, 180), I('office_chair', -1.2, -2.85, 0), I('computer', -1.2, -2.2, 0, { y: 0.76 }),
      I('cell_bars', 4.25, -2.2, 0, { params: { w: 3.5, h: 3.2 } }),
      I('wall', 2.5, -3.6, 90, { color: '#d4e0cf', params: { w: 2.8, h: 3.2 }, name: 'Cell side wall' }),
      I('bench', 4.25, -4.6, 0, { params: { w: 2 } }),
      I('notice_board', 0.6, -4.92, 0, { y: 1.0 }),
      I('locker', 5.7, -0.6, -90, { params: { n: 3 } }),
      I('bench', 5.6, 1.4, -90),
      I('water_cooler', 1.9, -4.6),
      I('wall_clock', -5.93, -3.0, 90, { y: 2.2 }),
      I('ceiling_fan', -3, -2, 0, { y: 3.2 }), I('ceiling_fan', 0, 1.5, 0, { y: 3.2 }), I('ceiling_fan', -3, 1.5, 0, { y: 3.2 }),
      I('actor_seated', -4.0, -3.7, 0, { y: 0.05, name: 'Stand-in: Inspector', color: '#a0805a' }),
      I('actor', -1.0, 0.45, 0, { name: 'Stand-in: Constable', color: '#a0805a' }),
      I('actor', -1.0, 2.0, 180, { name: 'Stand-in: Complainant', color: '#2980b9' }),
      I('actor', 4.5, -3.5, 0, { name: 'Stand-in: Accused', color: '#7f8c8d' }),
    ],
    cameras: [
      cam('A Cam – Wide', 24, [K(0, [0, 2.0, 8], [0, 1.2, -2])]),
      cam('B Cam – Handheld along cell', 35, [K(0, [1.5, 1.5, -0.5], [4.2, 1.3, -3.2]), K(6, [5.2, 1.5, -0.8], [4.4, 1.3, -3.5])], { shake: 0.35 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'interrogation', name: 'Interrogation Room', category: 'Interior',
    description: '4×4 m dark room, metal table, single hanging bulb.',
    env: 'studio',
    items: [
      ...room({ w: 4, d: 4, h: 2.8, floor: '#4b4b48', wall: '#5c6461', right: { type: 'wall_door', params: { off: 1.0 } } }),
      I('metal_table', 0, -0.6),
      I('chair', 0, -1.25, 0, { color: '#555555' }), I('chair', 0, 0.05, 180, { color: '#555555' }),
      I('practical_bulb', 0, -0.6, 0, { y: 2.8, params: { intensity: 6 } }),
      I('actor_seated', 0, -1.25, 0, { name: 'Stand-in: Suspect', color: '#7f8c8d' }),
      I('actor', 0.9, 0.3, -150, { name: 'Stand-in: Officer', color: '#a0805a' }),
    ],
    cameras: [cam('A Cam – Over shoulder', 40, [K(0, [0.6, 1.5, 1.6], [0, 1.1, -1.3])])],
  },
  // ------------------------------------------------------------------
  {
    id: 'office', name: 'Office', category: 'Interior',
    description: '10×8 m office: 6 work desks, manager cabin desk, whiteboard, cabinets.',
    env: 'interior',
    items: [
      ...room({ w: 10, d: 8, h: 3, floor: '#7c8086', wall: '#eeeeea',
        back: { type: 'wall_window', params: { ww: 3, wh: 1.5 } },
        left: { type: 'wall_door', params: { off: -2.5 } },
        right: { type: 'wall_window', params: { ww: 2, wh: 1.5 } } }),
      ...[-2.6, 0, 2.6].flatMap((x) => [
        I('office_desk', x, -0.9, 180), I('office_chair', x, -1.55, 0), I('computer', x, -0.9, 0, { y: 0.76 }),
        I('office_desk', x, 1.2, 0), I('office_chair', x, 1.85, 180), I('computer', x, 1.2, 180, { y: 0.76 }),
      ]),
      I('office_desk', -3.2, -2.9, 180, { params: { w: 1.8 } }), I('office_chair', -3.2, -3.55, 0),
      I('whiteboard', 2.8, -3.93, 0, { y: 0.9 }),
      I('filing_cabinet', 4.69, -3.3, -90), I('filing_cabinet', 4.69, -2.8, -90),
      I('water_cooler', 4.6, 1.0),
      I('plant', -4.5, -3.5), I('plant', 4.5, 3.3),
      I('actor_seated', 0, -1.55, 0, { name: 'Stand-in: Employee' }),
      I('actor', 1.0, -2.2, -30, { name: 'Stand-in: Boss', color: '#2c3e50' }),
    ],
    cameras: [
      cam('A Cam – Wide', 28, [K(0, [0, 1.8, 7.5], [0, 1, -1])]),
      cam('B Cam – Arc around desk', 35, [
        K(0, [-3.2, 1.5, 1.4], [0, 1.0, -1.2]), K(3, [0, 1.5, 2.4], [0, 1.0, -1.2]), K(6, [3.2, 1.5, 1.4], [0, 1.0, -1.2]),
      ]),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'hospital', name: 'Hospital Ward', category: 'Interior',
    description: '7×6 m ward: two beds, curtain divider, IV stands, monitors.',
    env: 'interior',
    items: [
      ...room({ w: 7, d: 6, h: 3, floor: '#dfe5e8', wall: '#e6f0ec',
        back: { type: 'wall_window', params: { ww: 2, wh: 1.3 } },
        right: { type: 'wall_door', params: { off: 1.8, dw: 1.2 } } }),
      I('hospital_bed', -1.8, -1.6), I('hospital_bed', 1.8, -1.6),
      I('curtain_divider', 0, -1.6, 90),
      I('iv_stand', -2.75, -2.2), I('iv_stand', 2.75, -2.2),
      I('vitals_monitor', -0.8, -2.4), I('vitals_monitor', 0.8, -2.4),
      I('plastic_chair', -0.6, -0.4, -90),
      I('wall_clock', 0, -2.93, 0, { y: 2.3 }),
      I('actor', -1.8, -0.75, [-90, 0, 0], { y: 0.88, name: 'Stand-in: Patient', color: '#9fc7e0' }),
      I('actor', -0.9, 0.2, -150, { name: 'Stand-in: Doctor', color: '#ffffff' }),
    ],
    cameras: [
      cam('A Cam – Wide', 28, [K(0, [0, 1.7, 5.5], [0, 1, -1.5])]),
      cam('B Cam – Push on patient', 50, [K(0, [-0.6, 1.4, 1.4], [-1.8, 0.9, -1.9]), K(6, [-1.2, 1.3, -0.1], [-1.8, 0.9, -1.9])]),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'city_street', name: 'City Street', category: 'Exterior',
    description: '40 m street: shops, footpaths, zebra crossing, signals, tea stall, parked vehicles.',
    env: 'day',
    items: [
      I('road', 0, 0, 0, { params: { l: 40, w: 7 } }),
      I('sidewalk', 0, -5, 0, { params: { l: 40, w: 3 } }), I('sidewalk', 0, 5, 180, { params: { l: 40, w: 3 } }),
      I('crosswalk', 6, 0),
      I('building', -15, -6.5, 0, { color: '#c9b8a0', params: { w: 10, h: 12, floors: 4, sign: 'SRI MURUGAN STORES' } }),
      I('building', -5, -6.5, 0, { color: '#9fb7c9', params: { w: 10, h: 9, floors: 3, sign: 'ANNAPOORNA MESS' } }),
      I('building', 5, -6.5, 0, { color: '#e2c07a', params: { w: 10, h: 15, floors: 5, sign: 'CITY MEDICALS' } }),
      I('building', 15, -6.5, 0, { color: '#d49a8a', params: { w: 10, h: 10.5, floors: 3, sign: 'GANESH TEXTILES' } }),
      I('compound_wall', -12, 6.6, 180, { params: { w: 10, h: 1.8 } }), I('compound_wall', 12, 6.6, 180, { params: { w: 10, h: 1.8 } }),
      ...[-14, -2, 10].map((x) => I('streetlight', x, -3.8, 0)),
      ...[-8, 4, 16].map((x) => I('streetlight', x, 3.8, 180)),
      I('traffic_light', 4.2, -3.9, 0), I('traffic_light', 7.8, 3.9, 180),
      I('tree', -18, -4.2, 0, { params: { h: 6 } }), I('tree', -7.5, -4.3, 0, { params: { h: 5 } }), I('tree', 16.5, -4.2, 0, { params: { h: 5.5 } }),
      I('tea_stall', -10, -5.7, 0),
      I('utility_pole', 1, -3.85),
      I('trash_bin', -3, -4.0), I('trash_bin', 9, 4.0),
      I('car', -12, -2.4, 90, { color: '#b03a2e' }), I('car', -6.2, -2.4, 90, { color: '#d0d3d4' }),
      I('auto_rickshaw', 0, 1.6, -90), I('scooter', -2.5, -2.9, 90),
      I('actor', -9.9, -4.8, 180, { name: 'Stand-in: Customer' }),
      I('actor', 2, -5.0, 90, { name: 'Stand-in: Pedestrian', color: '#16a085' }),
      I('actor', 6, 0.5, 0, { name: 'Stand-in: Crossing', color: '#8e44ad' }),
    ],
    cameras: [
      cam('A Cam – Establishing crane', 24, [K(0, [-6, 1.6, 5.2], [0, 3, -6]), K(7, [-6, 6.5, 5.2], [0, 1.5, -6])], { duration: 7 }),
      cam('B Cam – Tracking along street', 35, [K(0, [-14, 1.2, 1.5], [-10, 1, -4]), K(8, [4, 1.2, 1.5], [8, 1, -4])], { duration: 8 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'bus_stop', name: 'Bus Stop', category: 'Exterior',
    description: 'Roadside bus shelter, sign, waiting commuters, bus pulling in. Golden-hour light.',
    env: 'golden',
    items: [
      I('road', 0, 0, 0, { params: { l: 32, w: 7 } }),
      I('sidewalk', 0, -5, 0, { params: { l: 32, w: 3 } }), I('sidewalk', 0, 5, 180, { params: { l: 32, w: 3 } }),
      I('bus_shelter', 0, -5.4, 0),
      I('signpost', 3, -3.9),
      I('bus', -9, -1.75, 90),
      I('building', -9, -6.5, 0, { color: '#d6b98c', params: { w: 12, h: 9, floors: 3, sign: 'KUMARAN TIFFIN CENTRE' } }),
      I('building', 7, -6.5, 0, { color: '#a7b8a1', params: { w: 14, h: 12, floors: 4, sign: 'LAKSHMI JEWELLERS' } }),
      I('streetlight', -4.5, -3.8, 0), I('streetlight', 6, -3.8, 0),
      I('tree', -14, -4.2, 0, { params: { h: 6 } }), I('tree', 12.5, -4.2, 0, { params: { h: 5 } }),
      I('trash_bin', 2.4, -4.1),
      I('auto_rickshaw', 4.5, -2.6, 90),
      I('actor', -1.0, -4.3, 0, { name: 'Stand-in: Hero' }),
      I('actor', 0.8, -4.3, 20, { name: 'Stand-in: Commuter', color: '#16a085' }),
      I('actor_seated', 0.4, -5.85, 0, { y: 0.05, name: 'Stand-in: Elderly man', color: '#bdc3c7' }),
    ],
    cameras: [
      cam('A Cam – Wide', 28, [K(0, [0, 1.5, 7], [0, 1.2, -5])]),
      cam('B Cam – Pan to the bus', 35, [K(0, [2.2, 1.6, -3.4], [-1, 1.6, -4.3]), K(5, [2.4, 1.6, -3.3], [-8, 1.6, -1.8])], { duration: 5 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'green_screen', name: 'Green Screen Stage', category: 'Stage',
    description: 'Cyclorama with key/fill softboxes and a fresnel rim. For VFX plates.',
    env: 'studio',
    items: [
      I('cyc', 0, -1, 0, { params: { w: 10, h: 5, d: 7, r: 1.5 } }),
      I('softbox', -2.5, 2.5, 135), I('softbox', 2.5, 2.5, -135, { params: { intensity: 25 } }),
      I('fresnel', 3.0, -2.2, -55, { params: { intensity: 120, kelvin: 5600 } }),
      I('actor', 0, 0, 0, { name: 'Stand-in: Talent' }),
      I('mark', 0, 0.35),
      I('apple_box', 1.2, 0.8, 20),
    ],
    cameras: [
      cam('A Cam – Medium', 50, [K(0, [0, 1.5, 4], [0, 1.4, 0])], { aspect: 1.78 }),
      cam('B Cam – Orbit 180°', 35, [
        K(0, [-3.5, 1.5, 0], [0, 1.3, 0]), K(2, [-2.5, 1.5, 2.5], [0, 1.3, 0]), K(4, [0, 1.5, 3.5], [0, 1.3, 0]),
        K(6, [2.5, 1.5, 2.5], [0, 1.3, 0]), K(8, [3.5, 1.5, 0], [0, 1.3, 0]),
      ], { duration: 8, aspect: 1.78 }),
    ],
  },
  // ------------------------------------------------------------------
  {
    id: 'empty', name: 'Empty Stage', category: 'Stage',
    description: 'Bare sound stage floor. Start from scratch.',
    env: 'studio',
    items: [],
    cameras: [cam('A Cam', 35, [K(0, [0, 1.6, 8], [0, 1.2, 0])])],
  },
];
