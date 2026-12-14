export const BRAND = "SwiftMove";
export const PHONE = "+91 95863 21047";
export const DEMO_OTP = "123456";

export const ADMIN_ACCOUNT = {
  id: "ADMIN-1",
  name: "Admin",
  phone: "9999900000",
  email: "admin@swiftmove.in",
  role: "admin",
};

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Kochi",
  "Jaipur",
];

export const CITY_COORDS = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Chennai: [13.0827, 80.2707],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Kolkata: [22.5726, 88.3639],
  Ahmedabad: [23.0225, 72.5714],
  Kochi: [9.9312, 76.2673],
  Jaipur: [26.9124, 75.7873],
};

export const HOUSE_RATES = {
  "1 BHK": 8000,
  "2 BHK": 12000,
  "3 BHK": 18000,
  "4 BHK": 25000,
  Villa: 35000,
};

export const APPLIANCES = [
  "Refrigerator",
  "Washing machine",
  "Air conditioner",
  "Dishwasher",
  "Microwave",
  "Water purifier",
];

export const INVENTORY_CATEGORIES = {
  "Living room": ["Sofa", "Television", "TV unit", "Centre table", "Chairs"],
  Bedroom: ["Cot", "Mattress", "Wardrobe", "Dressing table", "Side tables"],
  Kitchen: ["Refrigerator", "Microwave", "Dining table", "Kitchen appliances"],
  Appliances: [
    "Washing machine",
    "Air conditioner",
    "Dishwasher",
    "Water purifier",
  ],
  Other: ["Cartons", "Books", "Personal belongings", "Other items"],
};

export const STEP_NAMES = [
  "Your details",
  "Moving details",
  "Inventory",
  "Packing and access",
  "Photos and review",
];

export const SHIPMENT_STAGES = [
  "Booking Confirmed",
  "Packing Completed",
  "Goods Picked Up",
  "In Transit",
  "Reached Destination City",
  "Out for Delivery",
  "Delivered",
];

export const SERVICES = {
  household: {
    slug: "household",
    icon: "house",
    title: "Household Shifting",
    audience: "For homes and families",
    description:
      "Careful packing, loading, transport and unloading for homes of every size.",
    features: [
      "Wardrobe and furniture wrapping",
      "Fragile item crates for glass and TVs",
      "Appliance dismantling and fitting",
      "Optional unpacking and arrangement",
    ],
  },
  office: {
    slug: "office",
    icon: "building",
    title: "Office Relocation",
    audience: "For offices and teams",
    description:
      "Planned moves with minimal downtime for small offices and growing teams.",
    features: [
      "Desk, chair and cabinet moves",
      "IT equipment packing with labels",
      "Weekend and after-hours scheduling",
      "Floor-by-floor move plan",
    ],
  },
  vehicle: {
    slug: "vehicle",
    icon: "car",
    title: "Vehicle Transportation",
    audience: "For cars and bikes",
    description:
      "Cars and bikes moved on covered carriers with a condition check at pickup and delivery.",
    features: [
      "Covered car carriers",
      "Bike crating",
      "Pickup and delivery photos",
      "Transit insurance option",
    ],
  },
  fullTruckLoad: {
    slug: "full-truck-load",
    icon: "truck",
    title: "Full Truck Load",
    audience: "For larger consignments",
    description:
      "A dedicated truck for larger moves, with pickup and delivery planned for your route.",
    features: [
      "Dedicated vehicle for your consignment",
      "Pickup and delivery scheduling",
      "Inventory and load planning",
      "Pricing confirmed after reviewing your route and load requirements",
    ],
  },
  packingMoving: {
    slug: "packing-moving",
    icon: "package",
    title: "Packing & Moving",
    audience: "For careful handling",
    description:
      "Packing materials and careful handling help keep your belongings organized throughout the move.",
    features: [
      "Packing plans for household items",
      "Protective materials for fragile goods",
      "Labeled cartons for easier unpacking",
      "Loading and unloading coordination",
    ],
  },
  storage: {
    slug: "storage",
    icon: "inbox",
    title: "Warehousing & Storage",
    audience: "For flexible timelines",
    description:
      "Short-term storage options for belongings between pickup and delivery.",
    features: [
      "Storage duration planned around your move",
      "Itemized inventory for stored goods",
      "Pickup and redelivery coordination",
      "Storage conditions confirmed with provider",
    ],
  },
  internationalRelocation: {
    slug: "international-relocation",
    icon: "mapPin",
    title: "International Relocation",
    audience: "For overseas moves",
    description:
      "Planning and packing support for moves across borders, with requirements based on your destination.",
    features: [
      "Move planning for international routes",
      "Export packing coordination",
      "Destination-specific document checklist",
      "Customs and transport requirements vary",
    ],
  },
  corporateShifting: {
    slug: "corporate-shifting",
    icon: "building",
    title: "Corporate Shifting",
    audience: "For business relocations",
    description:
      "Coordinated relocations for business equipment, workstations, and office teams.",
    features: [
      "Move planning for business premises",
      "Workstation and equipment inventory",
      "Scheduling around business needs",
      "Department and floor-by-floor coordination",
    ],
  },
  transitInsurance: {
    slug: "transit-insurance",
    icon: "shield",
    title: "Transit Insurance",
    audience: "Optional move protection",
    description:
      "Optional transit cover may be available; coverage and terms depend on the provider and policy.",
    features: [
      "Optional cover shown in the quote flow",
      "Coverage depends on the selected policy",
      "Review exclusions and claim requirements",
      "Confirm terms with your provider",
    ],
  },
};

export const SAMPLE_CUSTOMERS = [
  {
    id: "C1",
    name: "Rohan Mehta",
    phone: "9800011111",
    email: "rohan@example.com",
  },
  {
    id: "C2",
    name: "Sneha Iyer",
    phone: "9800022222",
    email: "sneha@example.com",
  },
  {
    id: "C3",
    name: "Arjun Nair",
    phone: "9800033333",
    email: "arjun@example.com",
  },
  {
    id: "C4",
    name: "Meera Shah",
    phone: "9800044444",
    email: "meera@example.com",
  },
];

export const SAMPLE_ENQUIRIES = [
  {
    id: "ENQ-2101",
    cid: "C1",
    name: "Rohan Mehta",
    phone: "98000 11111",
    email: "rohan@example.com",
    from: "Bengaluru",
    fpin: "",
    to: "Pune",
    tpin: "",
    route: "Bengaluru → Pune",
    type: "3 BHK",
    date: "2026-12-18",
    pack: "Full packing",
    floor: "2",
    lift: "Yes",
    ex: {},
    notes: "",
    files: [],
    status: "New",
    inv: {
      Sofa: 1,
      Television: 2,
      Wardrobe: 3,
      Refrigerator: 1,
      "Washing machine": 1,
      Cartons: 25,
    },
    lines: [
      { d: "Transport (Bengaluru → Pune)", a: 12600 },
      { d: "Packing material and labour", a: 4500 },
      { d: "Loading and unloading", a: 2500 },
      { d: "Transit insurance", a: 1500 },
    ],
  },
  {
    id: "ENQ-2102",
    cid: "C2",
    name: "Sneha Iyer",
    phone: "98000 22222",
    email: "sneha@example.com",
    from: "Chennai",
    fpin: "",
    to: "Bengaluru",
    tpin: "",
    route: "Chennai → Bengaluru",
    type: "2 BHK",
    date: "2026-12-22",
    pack: "Full packing",
    floor: "2",
    lift: "Yes",
    ex: {},
    notes: "",
    files: [],
    status: "Quoted",
    inv: {
      Cot: 2,
      Mattress: 2,
      "Air conditioner": 2,
      Cartons: 18,
    },
    quote: {
      id: "Q-3102",
      lines: [
        { d: "Transport (Chennai → Bengaluru)", a: 8400 },
        { d: "Packing material and labour", a: 4500 },
        { d: "Loading and unloading", a: 2500 },
        { d: "Transit insurance", a: 1500 },
      ],
      total: 16900,
      saved: "2026-11-30 11:20",
      approved: false,
    },
    lines: [
      { d: "Transport (Chennai → Bengaluru)", a: 8400 },
      { d: "Packing material and labour", a: 4500 },
      { d: "Loading and unloading", a: 2500 },
      { d: "Transit insurance", a: 1500 },
    ],
  },
  {
    id: "ENQ-2103",
    cid: "C3",
    name: "Arjun Nair",
    phone: "98000 33333",
    email: "arjun@example.com",
    from: "Mysuru",
    fpin: "",
    to: "Hyderabad",
    tpin: "",
    route: "Mysuru → Hyderabad",
    type: "4 BHK",
    date: "2027-01-05",
    pack: "Full packing",
    floor: "2",
    lift: "Yes",
    ex: {},
    notes: "",
    files: [],
    status: "New",
    inv: {
      Sofa: 2,
      "Dining table": 1,
      Wardrobe: 4,
      Dishwasher: 1,
      Books: 6,
    },
    lines: [
      { d: "Transport (Mysuru → Hyderabad)", a: 17500 },
      { d: "Packing material and labour", a: 4500 },
      { d: "Loading and unloading", a: 2500 },
      { d: "Transit insurance", a: 1500 },
    ],
  },
  {
    id: "ENQ-2104",
    cid: "C4",
    name: "Meera Shah",
    phone: "98000 44444",
    email: "meera@example.com",
    from: "Bengaluru",
    fpin: "",
    to: "Bengaluru",
    tpin: "",
    route: "Bengaluru → Bengaluru",
    type: "1 BHK",
    date: "2026-12-10",
    pack: "Full packing",
    floor: "2",
    lift: "Yes",
    ex: {},
    notes: "",
    files: [],
    status: "Booked",
    bookingId: "BK-5001",
    inv: {
      Cot: 1,
      Television: 1,
      Cartons: 10,
    },
    quote: {
      id: "Q-3101",
      lines: [
        { d: "Transport (Bengaluru → Bengaluru)", a: 5600 },
        { d: "Packing material and labour", a: 4500 },
        { d: "Loading and unloading", a: 2500 },
        { d: "Transit insurance", a: 1500 },
      ],
      total: 14100,
      saved: "2026-12-07 15:10",
      approved: true,
    },
    lines: [
      { d: "Transport (Bengaluru → Bengaluru)", a: 5600 },
      { d: "Packing material and labour", a: 4500 },
      { d: "Loading and unloading", a: 2500 },
      { d: "Transit insurance", a: 1500 },
    ],
  },
];

export const SAMPLE_BOOKINGS = [
  {
    id: "BK-5001",
    enq: "ENQ-2104",
    cid: "C4",
    cust: "Meera Shah",
    route: "Bengaluru → Bengaluru",
    date: "2026-12-10",
    tid: "SM-DEMO-1001",
    qid: "Q-3101",
    amt: 14100,
  },
];

export const SAMPLE_SHIPMENTS = {
  "SM-DEMO-1001": {
    cust: "Meera Shah (sample)",
    route: "Bengaluru → Bengaluru",
    st: 3,
    loc: "Whitefield Hub, Bengaluru",
    eta: "2026-12-11",
    rem: "Vehicle is on schedule. (demo data)",
    h: [
      [0, "Bengaluru", "2026-12-08 10:00", "Booking confirmed"],
      [1, "Bengaluru", "2026-12-09 16:30", "All items packed and labelled"],
      [2, "Koramangala, Bengaluru", "2026-12-10 09:15", "Goods loaded"],
      [3, "Whitefield Hub, Bengaluru", "2026-12-10 14:40", "Left the hub"],
    ],
  },
};

export const ADMIN_TABS = [
  { path: "/admin", label: "Dashboard", icon: "dashboard", end: true },
  { path: "/admin/enquiries", label: "Enquiries", icon: "inbox" },
  { path: "/admin/customers", label: "Customers", icon: "users" },
  { path: "/admin/inventory", label: "Inventory", icon: "checklist" },
  { path: "/admin/quotations", label: "Quotations", icon: "file" },
  { path: "/admin/bookings", label: "Bookings", icon: "package" },
  { path: "/admin/shipments", label: "Shipment tracking", icon: "truck" },
  { path: "/admin/invoices", label: "Invoices", icon: "receipt" },
  { path: "/admin/config", label: "Settings", icon: "settings" },
];

export function formatINR(amount) {
  return "₹" + Math.round(amount).toLocaleString("en-IN");
}

export function normalizePhone10(value) {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(-10);
}

export function formatNow() {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(
    d.getHours()
  )}:${p2(d.getMinutes())}`;
}

export function todayISO() {
  return formatNow().slice(0, 10);
}

function findCityKey(name) {
  const normalized = String(name || "").trim().toLowerCase();
  if (!normalized) return "";
  return (
    Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === normalized) || ""
  );
}

export function getDistanceKm(fromCity, toCity) {
  const from = findCityKey(fromCity);
  const to = findCityKey(toCity);
  if (!from || !to) return null;
  if (from === to) return 0;

  const [lat1, lon1] = CITY_COORDS[from];
  const [lat2, lon2] = CITY_COORDS[to];
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(6371 * c);
}

export function calculateEstimate({
  houseType = "2 BHK",
  fromCity = "",
  toCity = "",
  packing = "Full packing",
  inv = {},
  ex = {},
  lift = "Yes",
  floor = "",
  rates = HOUSE_RATES,
} = {}) {
  const baseRate = Number(rates[houseType]) || 12000;
  const f = String(fromCity || "").trim().toLowerCase();
  const t = String(toCity || "").trim().toLowerCase();
  const distanceKm = getDistanceKm(fromCity, toCity);

  let multiplier = 1;
  let routeLabel = "Base estimate";

  if (f && t) {
    if (f === t) {
      multiplier = 0.5;
      routeLabel = "Local move (same city)";
    } else if (distanceKm !== null) {
      multiplier = 1.1 + Math.min(distanceKm, 2500) / 1800;
      routeLabel = `Intercity (~${distanceKm.toLocaleString("en-IN")} km)`;
    } else {
      multiplier = 1.6;
      routeLabel = "Intercity move";
    }
  }

  let invCount = 0;
  let invCost = 0;
  for (const key of Object.keys(inv || {})) {
    const qty = Number(inv[key]) || 0;
    if (qty > 0) {
      invCount += qty;
      invCost += qty * (APPLIANCES.includes(key) ? 400 : 150);
    }
  }

  const packingRate =
    { "Full packing": 0.25, "Basic packing": 0.1, "No packing": 0 }[
      packing
    ] ?? 0.25;

  const distanceBase = baseRate * multiplier;
  const packingCost = (distanceBase + invCost) * packingRate;
  const addonsCost = (ex?.ins ? 1500 : 0) + (ex?.unp ? 2000 : 0);
  const stairsCost = lift === "No" ? (Number(floor) || 0) * 300 : 0;
  const totalMid =
    distanceBase + invCost + packingCost + addonsCost + stairsCost;

  const round100 = (v) => Math.round(v / 100) * 100;

  const rows = [
    [`House size (${houseType})`, round100(baseRate)],
    [
      `Distance adjustment (${routeLabel})`,
      round100(distanceBase - baseRate),
    ],
    [`Inventory (${invCount} items)`, round100(invCost)],
    [`Packing (${packing.toLowerCase()})`, round100(packingCost)],
    ["Add-on services", round100(addonsCost)],
    ["Stairs, no lift", round100(stairsCost)],
  ].filter((row, idx) => idx === 0 || row[1] !== 0);

  return {
    rows,
    invCount,
    mid: round100(totalMid),
    lo: round100(totalMid * 0.9),
    hi: round100(totalMid * 1.15),
    distanceKm,
    routeLabel,
  };
}

export function validateQuoteStep(q, stepNum) {
  const errors = {};

  if (stepNum === 1) {
    const cleanPhone = q.phone
      .replace(/[\s\-()]/g, "")
      .replace(/^(\+91|91|0)(?=\d{10}$)/, "");
    if (!/^[\p{L}][\p{L} .'’-]{1,59}$/u.test(q.name.trim())) {
      errors.name =
        "Enter your full name (letters only, at least 2 characters).";
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      errors.phone =
        "Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.";
    }
    if (
      q.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q.email.trim())
    ) {
      errors.email =
        "Enter a valid email like name@example.com, or leave it blank.";
    }
  }

  if (stepNum === 2) {
    if (!/^[\p{L}][\p{L} .'-]{1,39}$/u.test(q.from.trim())) {
      errors.from = "Enter the pickup city (letters only).";
    }
    if (!/^[\p{L}][\p{L} .'-]{1,39}$/u.test(q.to.trim())) {
      errors.to = "Enter the destination city (letters only).";
    }
    if (!/^[1-9]\d{5}$/.test(q.fpin)) {
      errors.fpin = "Pickup PIN code must be 6 digits and cannot start with 0.";
    }
    if (!/^[1-9]\d{5}$/.test(q.tpin)) {
      errors.tpin =
        "Destination PIN code must be 6 digits and cannot start with 0.";
    }
    if (!q.date) {
      errors.date = "Choose your moving date.";
    } else if (q.date < todayISO()) {
      errors.date = "Moving date cannot be in the past.";
    }
  }

  if (stepNum === 3) {
    const count = Object.values(q.inv || {}).reduce((a, b) => a + b, 0);
    if (count < 1) {
      errors.inv =
        "Add at least one item in the inventory (use Other items if needed).";
    }
  }

  if (stepNum === 4) {
    if (q.floor === "") {
      errors.floor = "Enter the floor number (0 for ground floor).";
    } else if (!/^\d{1,2}$/.test(String(q.floor))) {
      errors.floor = "Floor must be a whole number from 0 to 99.";
    }
  }

  return errors;
}

export function isQuoteSavedMatch(enquiry) {
  if (!enquiry?.quote) return false;
  const currentLines = (enquiry.lines || []).map((l) => ({
    d: String(l.d).trim(),
    a: Number(l.a),
  }));
  return JSON.stringify(enquiry.quote.lines) === JSON.stringify(currentLines);
}
