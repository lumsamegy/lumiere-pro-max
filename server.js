const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");

const app = express();
const PORT = 3000;

const DATA_DIR = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const CAMPAIGNS_FILE = path.join(DATA_DIR, "campaigns.json");

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: "lumiere-pro-max-final-v7",
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 10 }
}));
app.use(express.static(path.join(__dirname, "public")));

function ensureFile(file, fallback) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(fallback, null, 2), "utf8");
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}


function normalizeDateInput(value) {
  if (!value) return "";
  const s = String(value).trim();

  // Accept dd/mm/yyyy, e.g. 22/06/2026
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const day = String(m[1]).padStart(2, "0");
    const month = String(m[2]).padStart(2, "0");
    const year = m[3];
    return `${year}-${month}-${day}`;
  }

  // Accept dd-mm-yyyy
  const d = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (d) {
    const day = String(d[1]).padStart(2, "0");
    const month = String(d[2]).padStart(2, "0");
    const year = d[3];
    return `${year}-${month}-${day}`;
  }

  // Already yyyy-mm-dd
  return s;
}

function nextId(items) {
  return items.length ? Math.max(...items.map(x => Number(x.id || 0))) + 1 : 1;
}

function fullPermissions() {
  return {
    dashboard_view: true,
    leads_view: true,
    finance_view: true,
    addlead_view: true,
    reports_view: true,
    users_view: true,
    lead_add: true,
    lead_edit: true,
    lead_delete: true,
    finance_save: true,
    user_create: true
  };
}

function defaultSalesPermissions() {
  return {
    dashboard_view: true,
    leads_view: true,
    finance_view: false,
    addlead_view: true,
    reports_view: false,
    users_view: false,
    lead_add: true,
    lead_edit: false,
    lead_delete: false,
    finance_save: false,
    user_create: false
  };
}

function hasPermission(req, permissionName) {
  if (!req.session.user) return false;
  if (req.session.user.role === "Admin") return true;
  return !!(req.session.user.permissions && req.session.user.permissions[permissionName]);
}

function requirePermission(permissionName) {
  return function(req, res, next) {
    if (!req.session.user) return res.status(401).json({ error: "Not logged in" });
    if (!hasPermission(req, permissionName)) return res.status(403).json({ error: "Permission denied" });
    next();
  };
}


ensureFile(USERS_FILE, []);
ensureFile(LEADS_FILE, []);
ensureFile(CAMPAIGNS_FILE, []);

let users = readJson(USERS_FILE);
if (users.length === 0) {
  users.push({
    id: 1,
    username: "admin",
    password_hash: bcrypt.hashSync("1234", 10),
    full_name: "System Admin",
    role: "Admin",
    permissions: fullPermissions(),
    active: true
  });
  writeJson(USERS_FILE, users);
}

function ensureDefaultAdminUsers() {
  const users = readJson(USERS_FILE);
  let changed = false;

  if (!users.some(u => u.username === "ahmed ayad")) {
    users.push({
      id: nextId(users),
      username: "ahmed ayad",
      password_hash: bcrypt.hashSync("1234", 10),
      full_name: "Ahmed Ayad",
      role: "Admin",
      permissions: fullPermissions(),
      active: true
    });
    changed = true;
  }

  // Make sure the original admin always has full permissions
  const adminUser = users.find(u => u.username === "admin");
  if (adminUser) {
    adminUser.role = "Admin";
    adminUser.permissions = fullPermissions();
    adminUser.active = true;
    changed = true;
  }

  if (changed) writeJson(USERS_FILE, users);
}
ensureDefaultAdminUsers();

function ensureAhmedAyadSystemAdmin() {
  const users = readJson(USERS_FILE);
  let changed = false;

  const username = "ahmed ayad";
  let user = users.find(u => u.username === username);

  if (!user) {
    users.push({
      id: nextId(users),
      username: username,
      password_hash: bcrypt.hashSync("080623", 10),
      full_name: "Ahmed Ayad",
      role: "Admin",
      permissions: fullPermissions(),
      active: true
    });
    changed = true;
  } else {
    user.full_name = "Ahmed Ayad";
    user.role = "Admin";
    user.permissions = fullPermissions();
    user.password_hash = bcrypt.hashSync("080623", 10);
    user.active = true;
    changed = true;
  }

  if (changed) writeJson(USERS_FILE, users);
}
ensureAhmedAyadSystemAdmin();



function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Not logged in" });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "Admin") return res.status(403).json({ error: "Admin only" });
  next();
}

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const users = readJson(USERS_FILE);
  const user = users.find(u => u.username === username && u.active !== false);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  req.session.user = {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    role: user.role,
    permissions: user.permissions || (user.role === "Admin" ? fullPermissions() : defaultSalesPermissions())
  };

  res.json({ ok: true, user: req.session.user });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get("/api/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

app.get("/api/leads", requirePermission("leads_view"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  res.json(leads.sort((a, b) => Number(b.id) - Number(a.id)));
});

app.post("/api/leads", requirePermission("lead_add"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  const now = new Date().toISOString();

  const lead = {
    id: nextId(leads),
    date: normalizeDateInput(req.body.date) || now.slice(0, 10),
    mobile_number: req.body.mobile_number || "",
    patient_name: req.body.patient_name || "",
    patient_file_mobile: req.body.patient_file_mobile || "",
    booking_method: req.body.booking_method || "",
    sales_agent: req.body.sales_agent || "",
    doctor_code: req.body.doctor_code || "",
    branch: req.body.branch || "",
    payment_method: req.body.payment_method || "",
    campaign_id: req.body.campaign_id || "",
    campaign_name: req.body.campaign_name || "",
    campaign_code: req.body.campaign_code || "",
    paid_amount: Number(req.body.paid_amount || 0),
    attended_status: req.body.attended_status || "Pending",
    finance_notes: req.body.finance_notes || "",
    notes: req.body.notes || "",
    created_by: req.session.user.username,
    created_at: now,
    updated_at: now
  };

  leads.push(lead);
  writeJson(LEADS_FILE, leads);
  res.json({ ok: true, lead });
});

app.put("/api/leads/:id", requirePermission("lead_edit"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  const id = Number(req.params.id);
  const idx = leads.findIndex(x => Number(x.id) === id);

  if (idx === -1) return res.status(404).json({ error: "Lead not found" });

  leads[idx] = {
    ...leads[idx],
    date: normalizeDateInput(req.body.date) || leads[idx].date,
    mobile_number: req.body.mobile_number || "",
    patient_name: req.body.patient_name || "",
    patient_file_mobile: req.body.patient_file_mobile || "",
    booking_method: req.body.booking_method || "",
    sales_agent: req.body.sales_agent || "",
    doctor_code: req.body.doctor_code || "",
    branch: req.body.branch || "",
    payment_method: req.body.payment_method || "",
    campaign_id: req.body.campaign_id || "",
    campaign_name: req.body.campaign_name || "",
    campaign_code: req.body.campaign_code || "",
    paid_amount: Number(req.body.paid_amount || 0),
    notes: req.body.notes || "",
    updated_at: new Date().toISOString()
  };

  writeJson(LEADS_FILE, leads);
  res.json({ ok: true, lead: leads[idx] });
});

app.patch("/api/leads/:id/finance", requirePermission("finance_save"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  const id = Number(req.params.id);
  const idx = leads.findIndex(x => Number(x.id) === id);

  if (idx === -1) return res.status(404).json({ error: "Lead not found" });

  leads[idx].attended_status = req.body.attended_status || "Pending";
  leads[idx].paid_amount = Number(req.body.paid_amount || 0);
  leads[idx].finance_notes = req.body.finance_notes || "";
  leads[idx].updated_at = new Date().toISOString();

  writeJson(LEADS_FILE, leads);
  res.json({ ok: true, lead: leads[idx] });
});

app.delete("/api/leads/:id", requirePermission("lead_delete"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  writeJson(LEADS_FILE, leads.filter(x => Number(x.id) !== Number(req.params.id)));
  res.json({ ok: true });
});

app.get("/api/users", requireAdmin, (req, res) => {
  const users = readJson(USERS_FILE).map(({ password_hash, ...u }) => u);
  res.json(users);
});

app.post("/api/users", requireAdmin, (req, res) => {
  const users = readJson(USERS_FILE);

  if (users.some(u => u.username === req.body.username)) {
    return res.status(400).json({ error: "Username already exists" });
  }

  const role = req.body.role || "Sales";
  const permissions = role === "Admin" ? fullPermissions() : {
    ...defaultSalesPermissions(),
    ...(req.body.permissions || {})
  };

  const user = {
    id: nextId(users),
    username: req.body.username,
    password_hash: bcrypt.hashSync(req.body.password || "1234", 10),
    full_name: req.body.full_name || req.body.username,
    role,
    permissions,
    active: true
  };

  users.push(user);
  writeJson(USERS_FILE, users);

  const { password_hash, ...safe } = user;
  res.json({ ok: true, user: safe });
});


app.put("/api/users/:id/permissions", requireAdmin, (req, res) => {
  const users = readJson(USERS_FILE);
  const id = Number(req.params.id);
  const idx = users.findIndex(u => Number(u.id) === id);

  if (idx === -1) return res.status(404).json({ error: "User not found" });
  if (users[idx].role === "Admin") return res.status(400).json({ error: "Admin permissions cannot be edited" });

  users[idx].permissions = {
    ...defaultSalesPermissions(),
    ...(req.body.permissions || {})
  };
  users[idx].active = req.body.active !== false;

  writeJson(USERS_FILE, users);
  const { password_hash, ...safe } = users[idx];
  res.json({ ok: true, user: safe });
});


app.put("/api/users/:id", requireAdmin, (req, res) => {
  const users = readJson(USERS_FILE);
  const id = Number(req.params.id);
  const idx = users.findIndex(u => Number(u.id) === id);

  if (idx === -1) return res.status(404).json({ error: "User not found" });

  const target = users[idx];
  const role = req.body.role || target.role || "Sales";

  target.full_name = req.body.full_name || target.full_name;
  target.username = req.body.username || target.username;
  target.role = role;
  target.active = req.body.active !== false;

  if (req.body.password && String(req.body.password).trim()) {
    target.password_hash = bcrypt.hashSync(String(req.body.password).trim(), 10);
  }

  if (role === "Admin") {
    target.permissions = fullPermissions();
  } else {
    target.permissions = {
      ...defaultSalesPermissions(),
      ...(req.body.permissions || {})
    };
  }

  writeJson(USERS_FILE, users);

  const { password_hash, ...safe } = target;
  res.json({ ok: true, user: safe });
});


app.delete("/api/users/:id", requireAdmin, (req, res) => {
  const users = readJson(USERS_FILE);
  const id = Number(req.params.id);

  const target = users.find(u => Number(u.id) === id);
  if (!target) return res.status(404).json({ error: "User not found" });

  if (req.session.user && Number(req.session.user.id) === id) {
    return res.status(400).json({ error: "You cannot delete your own user while logged in" });
  }

  const filtered = users.filter(u => Number(u.id) !== id);
  writeJson(USERS_FILE, filtered);
  res.json({ ok: true });
});



app.get("/api/template/leads-xlsx", requirePermission("lead_add"), (req, res) => {
  const headers = [
    "Date",
    "Mobile Number",
    "Patient Name",
    "Patient File Mobile",
    "Booking Method",
    "Doctor Code",
    "Branch",
    "Way of Payment",
    "Campaign Code",
    "Paid Amount",
    "Notes"
  ];

  const rows = [
    headers,
    ["2026-06-23", "0597970252", "Sample Patient", "0597970252", "WhatsApp", "DR001", "Naseem", "Tabby", 500, "Sample note"]
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = headers.map(h => ({ wch: Math.max(18, h.length + 3) }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads Template");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=leads_import_template.xlsx");
  res.send(buffer);
});

app.post("/api/import/leads-xlsx", requirePermission("lead_add"), (req, res) => {
  const base64 = req.body.base64;
  if (!base64) return res.status(400).json({ error: "No file uploaded" });

  let workbook;
  try {
    const buffer = Buffer.from(base64, "base64");
    workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  } catch (e) {
    return res.status(400).json({ error: "Invalid Excel file" });
  }

  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const imported = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  const leads = readJson(LEADS_FILE);
  const now = new Date().toISOString();

  let inserted = 0;
  let errors = [];

  imported.forEach((x, index) => {
    const rowNumber = index + 2;

    const dateRaw = x["Date"];
    let date = normalizeDateInput(String(dateRaw || "").trim());
    if (typeof dateRaw === "number") {
      const parsed = XLSX.SSF.parse_date_code(dateRaw);
      if (parsed) date = `${parsed.y}-${String(parsed.m).padStart(2,"0")}-${String(parsed.d).padStart(2,"0")}`;
    }

    const mobile_number = String(x["Mobile Number"] || "").trim();
    const patient_name = String(x["Patient Name"] || "").trim();
    const patient_file_mobile = String(x["Patient File Mobile"] || "").trim();
    const booking_method = String(x["Booking Method"] || "").trim();
    const doctor_code = String(x["Doctor Code"] || "").trim();
    const branch = String(x["Branch"] || "").trim();
    const payment_method = String(x["Way of Payment"] || "").trim();
    const campaign_code = String(x["Campaign Code"] || x["Campaign"] || "").trim();
    const campaigns = readJson(CAMPAIGNS_FILE);
    const campaign = campaigns.find(c => String(c.code || "").trim() === campaign_code || String(c.name || "").trim() === campaign_code);
    const paid_amount = Number(x["Paid Amount"] || 0);
    const notes = String(x["Notes"] || "").trim();

    if (mobile_number && !/^\\d{9,10}$/.test(mobile_number)) {
      errors.push(`Row ${rowNumber}: Mobile Number must be 9 or 10 digits if provided`);
      return;
    }

    if (patient_file_mobile && !/^\\d{9,10}$/.test(patient_file_mobile)) {
      errors.push(`Row ${rowNumber}: Patient File Mobile must be 9 or 10 digits if provided`);
      return;
    }

    leads.push({
      id: nextId(leads),
      date,
      mobile_number,
      patient_name,
      patient_file_mobile,
      booking_method,
      sales_agent: req.session.user.full_name || req.session.user.username,
      doctor_code,
      branch,
      payment_method,
      campaign_id: campaign ? campaign.id : "",
      campaign_name: campaign ? campaign.name : campaign_code,
      campaign_code: campaign ? campaign.code : campaign_code,
      paid_amount,
      attended_status: "Pending",
      finance_notes: "",
      notes,
      created_by: req.session.user.username,
      created_at: now,
      updated_at: now
    });

    inserted++;
  });

  writeJson(LEADS_FILE, leads);
  res.json({ ok: true, inserted, errors });
});


app.get("/api/template/leads", requirePermission("lead_add"), (req, res) => {
  const headers = [
    "Date",
    "Mobile Number",
    "Patient Name",
    "Patient File Mobile",
    "Booking Method",
    "Doctor Code",
    "Branch",
    "Way of Payment",
    "Campaign Code",
    "Paid Amount",
    "Notes"
  ];
  const sample = [
    "2026-06-23",
    "0597970252",
    "Sample Patient",
    "0597970252",
    "WhatsApp",
    "DR001",
    "Naseem",
    "Tabby",
    "500",
    "Sample note"
  ];
  const csv = [headers, sample].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=leads_import_template.csv");
  res.send("\\ufeff" + csv);
});

app.post("/api/import/leads", requirePermission("lead_add"), (req, res) => {
  const imported = Array.isArray(req.body.leads) ? req.body.leads : [];
  const leads = readJson(LEADS_FILE);
  const now = new Date().toISOString();

  let inserted = 0;
  let errors = [];

  imported.forEach((x, index) => {
    const rowNumber = index + 2;

    const date = normalizeDateInput(x.date || x["Date"] || "");
    const mobile_number = String(x.mobile_number || x["Mobile Number"] || "").trim();
    const patient_name = String(x.patient_name || x["Patient Name"] || "").trim();
    const patient_file_mobile = String(x.patient_file_mobile || x["Patient File Mobile"] || "").trim();
    const booking_method = String(x.booking_method || x["Booking Method"] || "").trim();
    const doctor_code = String(x.doctor_code || x["Doctor Code"] || "").trim();
    const branch = String(x.branch || x["Branch"] || "").trim();
    const payment_method = String(x.payment_method || x["Way of Payment"] || "").trim();
    const campaign_code = String(x.campaign_code || x["Campaign Code"] || x["Campaign"] || "").trim();
    const campaigns = readJson(CAMPAIGNS_FILE);
    const campaign = campaigns.find(c => String(c.code || "").trim() === campaign_code || String(c.name || "").trim() === campaign_code);
    const paid_amount = Number(x.paid_amount || x["Paid Amount"] || 0);
    const notes = String(x.notes || x["Notes"] || "").trim();

    if (mobile_number && !/^\\d{9,10}$/.test(mobile_number)) {
      errors.push(`Row ${rowNumber}: Mobile Number must be 9 or 10 digits if provided`);
      return;
    }

    if (patient_file_mobile && !/^\\d{9,10}$/.test(patient_file_mobile)) {
      errors.push(`Row ${rowNumber}: Patient File Mobile must be 9 or 10 digits if provided`);
      return;
    }

    leads.push({
      id: nextId(leads),
      date,
      mobile_number,
      patient_name,
      patient_file_mobile,
      booking_method,
      sales_agent: req.session.user.full_name || req.session.user.username,
      doctor_code,
      branch,
      payment_method,
      campaign_id: campaign ? campaign.id : "",
      campaign_name: campaign ? campaign.name : campaign_code,
      campaign_code: campaign ? campaign.code : campaign_code,
      paid_amount,
      attended_status: "Pending",
      finance_notes: "",
      notes,
      created_by: req.session.user.username,
      created_at: now,
      updated_at: now
    });
    inserted++;
  });

  writeJson(LEADS_FILE, leads);
  res.json({ ok: true, inserted, errors });
});



function dateToComparable(value) {
  const n = normalizeDateInput(value || "");
  if (!n) return "";
  return n.slice(0, 10);
}

function inDateRange(row, from, to) {
  const d = dateToComparable(row.date);
  const f = dateToComparable(from);
  const t = dateToComparable(to);
  if (f && d < f) return false;
  if (t && d > t) return false;
  return true;
}

function makeWorkbookDownload(res, filename, sheetName, headers, rows) {
  const data = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = headers.map(h => ({ wch: Math.max(16, String(h).length + 3) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
  res.send(buffer);
}

function summarizeRows(leads, key) {
  const out = {};
  leads.forEach(x => {
    const name = x[key] || "Not Set";
    if (!out[name]) out[name] = { name, leads: 0, attended: 0, not_attended: 0, amount: 0 };
    out[name].leads++;
    if ((x.attended_status || "Pending") === "Attended") out[name].attended++;
    if ((x.attended_status || "Pending") === "Not Attended") out[name].not_attended++;
    out[name].amount += Number(x.paid_amount || 0);
  });
  return Object.values(out).sort((a,b)=>b.amount-a.amount || b.leads-a.leads);
}


app.get("/api/export/leads", requirePermission("leads_view"), (req, res) => {
  const leads = readJson(LEADS_FILE);
  const headers = [
    "ID", "Date", "Mobile Number", "Patient Name", "Patient File Mobile",
    "Booking Method", "Sales Agent", "Doctor Code", "Branch", "Way of Payment", "Campaign", "Campaign Code", "Paid Amount",
    "Attended", "Finance Notes", "Notes", "Created By"
  ];

  const rows = leads.map(x => [
    x.id, x.date, x.mobile_number, x.patient_name, x.patient_file_mobile,
    x.booking_method, x.sales_agent, x.doctor_code, x.branch, x.payment_method || "", x.campaign_name || "", x.campaign_code || "", x.paid_amount,
    x.attended_status || "Pending", x.finance_notes || "", x.notes || "", x.created_by || ""
  ]);

  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=lumiere_pro_max_leads.csv");
  res.send("\ufeff" + csv);
});


app.get("/api/campaigns", requireLogin, (req, res) => {
  const campaigns = readJson(CAMPAIGNS_FILE);
  const onlyOpen = req.query.status === "open";
  res.json(onlyOpen ? campaigns.filter(c => c.status !== "Closed") : campaigns);
});

app.post("/api/campaigns", requireAdmin, (req, res) => {
  const campaigns = readJson(CAMPAIGNS_FILE);
  const now = new Date().toISOString();
  const item = {
    id: nextId(campaigns),
    name: req.body.name || "",
    code: req.body.code || "",
    cost: Number(req.body.cost || 0),
    status: "Open",
    created_at: now,
    updated_at: now
  };
  campaigns.push(item);
  writeJson(CAMPAIGNS_FILE, campaigns);
  res.json({ ok: true, campaign: item });
});

app.put("/api/campaigns/:id", requireAdmin, (req, res) => {
  const campaigns = readJson(CAMPAIGNS_FILE);
  const id = Number(req.params.id);
  const idx = campaigns.findIndex(c => Number(c.id) === id);
  if (idx === -1) return res.status(404).json({ error: "Campaign not found" });
  campaigns[idx] = {
    ...campaigns[idx],
    name: req.body.name || campaigns[idx].name,
    code: req.body.code || campaigns[idx].code,
    cost: Number(req.body.cost || 0),
    status: req.body.status || campaigns[idx].status || "Open",
    updated_at: new Date().toISOString()
  };
  writeJson(CAMPAIGNS_FILE, campaigns);
  res.json({ ok: true, campaign: campaigns[idx] });
});

app.patch("/api/campaigns/:id/close", requireAdmin, (req, res) => {
  const campaigns = readJson(CAMPAIGNS_FILE);
  const id = Number(req.params.id);
  const idx = campaigns.findIndex(c => Number(c.id) === id);
  if (idx === -1) return res.status(404).json({ error: "Campaign not found" });
  campaigns[idx].status = "Closed";
  campaigns[idx].updated_at = new Date().toISOString();
  writeJson(CAMPAIGNS_FILE, campaigns);
  res.json({ ok: true, campaign: campaigns[idx] });
});

app.get("/api/export/no-show", requirePermission("finance_view"), (req, res) => {
  const leads = readJson(LEADS_FILE).filter(x => (x.attended_status || "Pending") === "Not Attended" && inDateRange(x, req.query.from, req.query.to));
  const headers = ["ID","Date","Mobile Number","Patient Name","Patient File Mobile","Booking Method","Sales Agent","Doctor Code","Branch","Way of Payment","Campaign","Paid Amount","Finance Notes","Notes"];
  const rows = leads.map(x => [x.id,x.date,x.mobile_number,x.patient_name,x.patient_file_mobile,x.booking_method,x.sales_agent,x.doctor_code,x.branch,x.payment_method || "",x.campaign_name || "",x.paid_amount,x.finance_notes || "",x.notes || ""]);
  makeWorkbookDownload(res, "no_show_leads.xlsx", "No Show", headers, rows);
});

app.get("/api/export/report/:type", requirePermission("reports_view"), (req, res) => {
  const type = req.params.type;
  const leads = readJson(LEADS_FILE).filter(x => inDateRange(x, req.query.from, req.query.to));
  const map = {
    agents: "sales_agent",
    branches: "branch",
    doctors: "doctor_code",
    booking: "booking_method",
    payment: "payment_method",
    campaigns: "campaign_name"
  };
  const key = map[type];
  if (!key) return res.status(400).json({ error: "Invalid report type" });

  const headers = ["Name","Total Leads","Attended","Not Attended","Attended %","Not Attended %","Paid Amount"];
  const rows = summarizeRows(leads, key).map(x => [
    x.name, x.leads, x.attended, x.not_attended,
    x.leads ? Math.round(x.attended / x.leads * 100) + "%" : "0%",
    x.leads ? Math.round(x.not_attended / x.leads * 100) + "%" : "0%",
    x.amount
  ]);
  makeWorkbookDownload(res, `report_${type}.xlsx`, `Report ${type}`, headers, rows);
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("========================================");
  console.log("LUMIERE PRO MAX - Finance Team is running");
  console.log(`Local:   http://localhost:${PORT}`);
  console.log(`Network: http://YOUR-PC-IP:${PORT}`);
  console.log("Keep this window open.");
  console.log("========================================");
});
