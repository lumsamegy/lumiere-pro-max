let allLeads = [];
let currentUser = null;
let allCampaigns = [];


function getCurrentAgentName(){
  if(!currentUser) return "";
  return currentUser.full_name || currentUser.username || "";
}

function setLoggedInAgent(){
  const el = document.getElementById("salesAgent");
  if(!el) return;
  el.value = getCurrentAgentName();
}

function userPermissions(){
  return currentUser?.permissions || {};
}

function can(permissionName){
  if(!currentUser) return false;
  if(currentUser.role === "Admin") return true;
  return !!userPermissions()[permissionName];
}

function applyPermissions(){
  document.querySelectorAll("[data-permission]").forEach(el => {
    const permission = el.getAttribute("data-permission");
    if(!can(permission)) el.style.display = "none";
    else el.style.display = "";
  });
}

function enforcePageAccess(page){
  const pagePerms = {
    dashboard: "dashboard_view",
    leads: "leads_view",
    finance: "finance_view",
    addLead: "addlead_view",
    reports: "reports_view",
    users: "users_view",
    noShow: "finance_view",
    campaigns: "users_view"
  };
  return can(pagePerms[page]);
}

function collectNewUserPermissions(){
  const keys = [
    "dashboard_view","leads_view","finance_view","addlead_view","reports_view","users_view",
    "lead_add","lead_edit","lead_delete","finance_save","user_create"
  ];
  const out = {};
  keys.forEach(k => {
    const el = document.getElementById("perm_" + k);
    out[k] = !!(el && el.checked);
  });
  return out;
}

function setPermissionCheckboxes(permissions = {}){
  const keys = [
    "dashboard_view","leads_view","finance_view","addlead_view","reports_view","users_view",
    "lead_add","lead_edit","lead_delete","finance_save","user_create"
  ];
  keys.forEach(k => {
    const el = document.getElementById("perm_" + k);
    if(el) el.checked = !!permissions[k];
  });
}

function clearUserForm(){
  setv("editUserId", "");
  setv("newFullName", "");
  setv("newUsername", "");
  setv("newPassword", "");
  setv("newRole", "Sales");
  setPermissionCheckboxes({
    dashboard_view:true,
    leads_view:true,
    finance_view:false,
    addlead_view:true,
    reports_view:false,
    users_view:false,
    lead_add:true,
    lead_edit:false,
    lead_delete:false,
    finance_save:false,
    user_create:false
  });
  if(document.getElementById("userFormTitle")) userFormTitle.innerText = "Create User & Permissions";
  if(document.getElementById("userSaveButton")) userSaveButton.innerText = "Create User";
  togglePermissionPanel();
}

function editUser(id){
  const user = window.__usersCache?.find(u => Number(u.id) === Number(id));
  if(!user) return;

  setv("editUserId", user.id);
  setv("newFullName", user.full_name);
  setv("newUsername", user.username);
  setv("newPassword", "");
  setv("newRole", user.role || "Sales");

  const permissions = user.role === "Admin" ? {
    dashboard_view:true, leads_view:true, finance_view:true, addlead_view:true,
    reports_view:true, users_view:true, lead_add:true, lead_edit:true,
    lead_delete:true, finance_save:true, user_create:true
  } : (user.permissions || {});

  setPermissionCheckboxes(permissions);

  if(document.getElementById("userFormTitle")) userFormTitle.innerText = "Edit User #" + user.id + " Permissions";
  if(document.getElementById("userSaveButton")) userSaveButton.innerText = "Update User";
  togglePermissionPanel();
  window.scrollTo({top:0, behavior:"smooth"});
}

function togglePermissionPanel(){
  if(!document.getElementById("permissionPanel")) return;
  permissionPanel.style.display = newRole.value === "Admin" ? "none" : "block";
}


async function api(url, options = {}) {
  const r = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });

  if (!r.ok) {
    let e = {};
    try { e = await r.json(); } catch {}
    throw new Error(e.error || "Request failed");
  }

  return r.json();
}


function normalizeDateInputClient(value){
  if(!value) return "";
  const s = String(value).trim();

  const slash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(slash){
    const day = String(slash[1]).padStart(2,"0");
    const month = String(slash[2]).padStart(2,"0");
    const year = slash[3];
    return `${year}-${month}-${day}`;
  }

  const dash = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if(dash){
    const day = String(dash[1]).padStart(2,"0");
    const month = String(dash[2]).padStart(2,"0");
    const year = dash[3];
    return `${year}-${month}-${day}`;
  }

  return s;
}

function todayDDMMYYYY(){
  const d = new Date();
  return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
}

async function checkLogin() {
  const d = await api("/api/me");
  if (d.user) {
    currentUser = d.user;
    loginPage.classList.add("hidden");
    app.classList.remove("hidden");
    welcomeText.innerText = `Welcome, ${currentUser.full_name} | ${currentUser.role}`;
    applyPermissions();
    await refreshAll();
  }
}
checkLogin();

function togglePasswordVisibility(){
  const input = document.getElementById("loginPassword");
  if(!input) return;
  input.type = input.type === "password" ? "text" : "password";
}

async function login() {
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        username: loginUsername.value.trim(),
        password: loginPassword.value.trim()
      })
    });
    location.reload();
  } catch (e) {
    alert(e.message);
  }
}

async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  location.reload();
}

function getActivePage() {
  return [...document.querySelectorAll(".page")].find(p => !p.classList.contains("hidden"))?.id || "dashboard";
}

function showPage(p) {
  if(!enforcePageAccess(p)){
    alert("You do not have permission to access this page.");
    return;
  }
  document.querySelectorAll(".page").forEach(x => x.classList.add("hidden"));
  document.getElementById(p).classList.remove("hidden");

  pageTitle.innerText = {
    dashboard: "Dashboard",
    leads: "Leads",
    finance: "Finance",
    addLead: "Add Lead",
    reports: "Reports",
    users: "Users",
    noShow: "No Show",
    campaigns: "Campaigns"
  }[p];

  if (p === "users") loadUsers();
  if (p === "campaigns") renderCampaigns();
  if (p === "addLead" && !leadId.value) {
    leadDate.value = todayDDMMYYYY();
    setLoggedInAgent();
  }
  if (p === "dashboard") renderDashboard();
  if (p === "leads") renderLeads();
  if (p === "finance") renderFinance();
  if (p === "noShow") renderNoShow();
  if (p === "reports") renderReports();
}

async function refreshAll() {
  allLeads = await api("/api/leads");
  try { allCampaigns = await api("/api/campaigns"); } catch(e) { allCampaigns = []; }
  fillMonthFilters();
  fillCampaignDropdown();
  renderDashboard();
  renderLeads();
  renderFinance();
  renderReports();
}

function monthKey(dateStr) {
  if (!dateStr) return "";
  const normalized = normalizeDateInputClient(dateStr);
  return normalized.slice(0, 7);
}

function monthLabel(key) {
  if (!key) return "All Months / Total";
  const [y, m] = key.split("-");
  return `${m}-${y}`;
}

function fillMonthFilters() {
  const months = [...new Set(allLeads.map(x => monthKey(x.date)).filter(Boolean))].sort().reverse();
  const html = `<option value="">All Months / Total</option>` + months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join("");

  [monthFilterLeads, financeMonthFilter, monthFilterReports].filter(Boolean).forEach(f => {
    const selected = f.value || "";
    f.innerHTML = html;
    f.value = selected;
  });
}

function filteredByMonth(month) {
  if (!month) return allLeads;
  return allLeads.filter(x => monthKey(x.date) === month);
}


function parseDateForDashboard(value){
  if(!value) return null;
  const normalized = normalizeDateInputClient(value);
  const parts = normalized.split("-");
  if(parts.length !== 3) return null;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return isNaN(d.getTime()) ? null : d;
}

function getDashboardFilteredLeads(){
  const from = parseDateForDashboard(document.getElementById("dashboardFromDate")?.value || "");
  const to = parseDateForDashboard(document.getElementById("dashboardToDate")?.value || "");
  return allLeads.filter(x => {
    const d = parseDateForDashboard(x.date);
    if(!d) return !from && !to;
    if(from && d < from) return false;
    if(to && d > to) return false;
    return true;
  });
}

function clearDashboardDateFilter(){
  const f = document.getElementById("dashboardFromDate");
  const t = document.getElementById("dashboardToDate");
  if(f) f.value = "";
  if(t) t.value = "";
  renderDashboard();
}

function pct(part,total){
  return total ? Math.round((part / total) * 100) : 0;
}

function money(value){
  return Number(value || 0).toLocaleString();
}

function statusIsAttended(x){
  return (x.attended_status || "Pending") === "Attended";
}

function statusIsNotAttended(x){
  return (x.attended_status || "Pending") === "Not Attended";
}

function groupDashboard(leads, key){
  const out = {};
  leads.forEach(x => {
    const name = x[key] || "Not Set";
    if(!out[name]) out[name] = { name, leads:0, attended:0, notAttended:0, pending:0, amount:0 };
    out[name].leads++;
    if(statusIsAttended(x)) out[name].attended++;
    else if(statusIsNotAttended(x)) out[name].notAttended++;
    else out[name].pending++;
    out[name].amount += Number(x.paid_amount || 0);
  });
  return Object.values(out).sort((a,b)=>b.amount-a.amount || b.leads-a.leads);
}

function dashboardMonthName(key){
  if(!key) return "-";
  const [y,m] = key.split("-");
  const d = new Date(Number(y), Number(m)-1, 1);
  return d.toLocaleString("en-US", {month:"short", year:"numeric"});
}

function bestMonthBy(leads, metric){
  const out = {};
  leads.forEach(x => {
    const k = monthKey(x.date);
    if(!k) return;
    if(!out[k]) out[k] = {name:dashboardMonthName(k), leads:0, amount:0};
    out[k].leads++;
    out[k].amount += Number(x.paid_amount || 0);
  });
  return Object.values(out).sort((a,b)=> metric === "amount" ? (b.amount-a.amount || b.leads-a.leads) : (b.leads-a.leads || b.amount-a.amount))[0] || {name:"-",leads:0,amount:0};
}

function methodIcon(name){
  const icons = {
    "WhatsApp":"🟢", "Tiktok":"🎵", "Instagram":"📸", "Snapshat":"👻", "Snapchat":"👻",
    "Old Lead":"👤", "New Lead":"NEW", "Outbound":"📞", "Inbound":"🎧",
    "Tabby":"💳", "Tamara":"💳", "Transfer":"🏦", "App":"📱", "Branch":"🏬"
  };
  return icons[name] || "•";
}

function renderSummaryRows(containerId, rows, options={}){
  const el = document.getElementById(containerId);
  if(!el) return;
  const totalLeads = options.totalLeads ?? rows.reduce((s,x)=>s+x.leads,0);
  const totalAmount = rows.reduce((s,x)=>s+Number(x.amount||0),0);
  if(!rows.length){
    el.innerHTML = `<div class="empty-state">No data in selected period</div>`;
    return;
  }
  const header = `
    <div class="summary-header">
      <span>${options.payment ? "Payment Method" : "Booking Method"}</span>
      <span>Leads from Total Leads</span>
      <span>% of Total Leads</span>
      <span>Revenue</span>
      <span></span>
    </div>`;
  const body = rows.map(x => {
    const percent = pct(x.leads,totalLeads);
    return `
      <div class="summary-row">
        <div class="summary-name" data-icon="${methodIcon(x.name)}">${x.name}</div>
        <div class="summary-value">${x.leads} / ${totalLeads} Leads</div>
        <div class="summary-percent"><strong>${percent}%</strong></div>
        <div class="summary-amount">${money(x.amount)} <small>SAR</small></div>
        <div class="summary-arrow">↗</div>
        <div class="summary-bar-wrap"><div class="summary-bar" style="width:${percent}%"></div></div>
        <div class="summary-bar-wrap percent-bar"><div class="summary-bar" style="width:${percent}%"></div></div>
      </div>`;
  }).join("");
  const total = `
    <div class="summary-total-row">
      <div class="total-icon">▮▮▮</div>
      <div>${totalLeads} / ${totalLeads} Leads</div>
      <div><strong>100%</strong></div>
      <div class="summary-amount">${money(totalAmount)} <small>SAR</small></div>
      <div class="summary-arrow">↗</div>
    </div>`;
  el.innerHTML = header + body + total;
}


function bestSalesMonth(leads) {
  const out = {};
  leads.forEach(x => {
    const k = monthKey(x.date);
    if (!k) return;
    if (!out[k]) out[k] = 0;
    out[k] += Number(x.paid_amount || 0);
  });

  const items = Object.entries(out).sort((a, b) => b[1] - a[1]);
  return items.length ? { month: monthLabel(items[0][0]), amount: items[0][1] } : { month: "-", amount: 0 };
}


function getCssVarColor(name, fallback){ return fallback; }

function getMonthlySeries(leads, fieldFilter=null){
  const months = [...new Set(allLeads.map(x => monthKey(x.date)).filter(Boolean))].sort();
  if(months.length === 0) return [0,0,0,0,0,0];
  return months.map(m => {
    const rows = allLeads.filter(x => monthKey(x.date) === m);
    if(!fieldFilter) return rows.length;
    if(fieldFilter.type === "attended") return rows.filter(x => (x.attended_status || "Pending") === "Attended").length;
    if(fieldFilter.type === "amount") return rows.reduce((s,x)=>s+Number(x.paid_amount||0),0);
    if(fieldFilter.type === "source") return rows.filter(x => x.booking_method === fieldFilter.value).length;
    return rows.length;
  });
}

function drawSparkline(canvasId, values, color="#2563eb", fill=false){
  try{
    const canvas = document.getElementById(canvasId);
    if(!canvas) return;
    const cssW = canvas.offsetWidth || 120;
    const cssH = canvas.offsetHeight || 50;
    if(cssW < 5 || cssH < 5) return;

    const ctx = canvas.getContext("2d");
    const w = canvas.width = cssW * 2;
    const h = canvas.height = cssH * 2;
    ctx.clearRect(0,0,w,h);

    if(!values || values.length === 0) values = [0];
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const range = max - min || 1;
    const pad = 10;

    const pts = values.map((v,i)=>({
      x: pad + (i*(w-pad*2))/(Math.max(values.length-1,1)),
      y: h - pad - ((v-min)/range)*(h-pad*2)
    }));

    if(fill){
      ctx.beginPath();
      ctx.moveTo(pts[0].x, h-pad);
      pts.forEach(p=>ctx.lineTo(p.x,p.y));
      ctx.lineTo(pts[pts.length-1].x, h-pad);
      ctx.closePath();
      ctx.globalAlpha=.18;
      ctx.fillStyle=color;
      ctx.fill();
      ctx.globalAlpha=1;
    }

    ctx.beginPath();
    pts.forEach((p,i)=> i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    ctx.lineWidth=4;
    ctx.strokeStyle=color;
    ctx.lineCap="round";
    ctx.lineJoin="round";
    ctx.stroke();
  }catch(e){
    console.warn("Sparkline skipped:", canvasId, e.message);
  }
}

function drawMiniBars(canvasId, values, color="#2563eb"){
  try{
    const canvas = document.getElementById(canvasId);
    if(!canvas) return;
    const cssW = canvas.offsetWidth || 160;
    const cssH = canvas.offsetHeight || 60;
    if(cssW < 5 || cssH < 5) return;

    const ctx = canvas.getContext("2d");
    const w = canvas.width = cssW * 2;
    const h = canvas.height = cssH * 2;
    ctx.clearRect(0,0,w,h);

    if(!values || values.length === 0) values = [0];
    const max = Math.max(...values, 1);
    const gap = 6;
    const barW = Math.max(4, (w - gap*(values.length-1)) / Math.max(values.length,1));

    values.forEach((v,i)=>{
      const bh = Math.max(1, (v/max)*(h-10));
      const x = i*(barW+gap);
      const y = h-bh;
      ctx.fillStyle=color;
      ctx.fillRect(x,y,barW,bh);
    });
  }catch(e){
    console.warn("Mini bars skipped:", canvasId, e.message);
  }
}

function drawDonut(canvasId, data, colors){
  try{
    const canvas = document.getElementById(canvasId);
    if(!canvas) return;

    const cssW = canvas.offsetWidth || 190;
    const cssH = canvas.offsetHeight || 190;
    if(cssW < 30 || cssH < 30) return;

    const ctx = canvas.getContext("2d");
    const w = canvas.width = cssW * 2;
    const h = canvas.height = cssH * 2;
    ctx.clearRect(0,0,w,h);

    const total = data.reduce((s,x)=>s+Number(x.value||0),0);
    const cx=w/2, cy=h/2;
    const r=Math.max(10, Math.min(w,h)/2-12);

    if(!total){
      ctx.beginPath();
      ctx.arc(cx,cy,r,0,Math.PI*2);
      ctx.fillStyle="#e5e7eb";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx,cy,Math.max(4,r*.58),0,Math.PI*2);
      ctx.fillStyle="#fff";
      ctx.fill();
      return;
    }

    let start=-Math.PI/2;
    data.forEach((d,i)=>{
      const angle = (Number(d.value||0)/total)*Math.PI*2;
      if(angle <= 0) return;
      ctx.beginPath();
      ctx.moveTo(cx,cy);
      ctx.arc(cx,cy,r,start,start+angle);
      ctx.closePath();
      ctx.fillStyle=colors[i%colors.length];
      ctx.fill();
      start += angle;
    });

    ctx.beginPath();
    ctx.arc(cx,cy,Math.max(4,r*.58),0,Math.PI*2);
    ctx.fillStyle="#fff";
    ctx.fill();
  }catch(e){
    console.warn("Donut skipped:", canvasId, e.message);
  }
}

function renderLegend(containerId, data, colors, showAmount=false){
  const total = data.reduce((s,x)=>s+x.value,0) || 1;
  const el = document.getElementById(containerId);
  if(!el) return;
  el.innerHTML = data.map((d,i)=>{
    const pct = Math.round((d.value/total)*100);
    const text = showAmount ? `${d.value} Leads | ${Number(d.amount||0).toLocaleString()} Amount` : `${d.value} (${pct}%)`;
    return `
      <div class="legend-row">
        <span class="legend-dot" style="background:${colors[i%colors.length]}"></span>
        <span class="legend-name">${d.name}</span>
        <span class="legend-value">${text}</span>
        <div class="legend-bar-wrap"><div class="legend-bar" style="width:${pct}%;background:${colors[i%colors.length]}"></div></div>
      </div>`;
  }).join("");
}

function renderDashboard() {
  const leads = getDashboardFilteredLeads();

  const total = leads.length;
  const attended = leads.filter(statusIsAttended).length;
  const notAttended = leads.filter(statusIsNotAttended).length;
  const attendedPercent = pct(attended,total);
  const notAttendedPercent = pct(notAttended,total);
  const totalPaid = leads.reduce((s,x)=>s+Number(x.paid_amount || 0),0);

  const totalEl = document.getElementById("totalLeads");
  const attendedEl = document.getElementById("attendedLeads");
  const notAttendedEl = document.getElementById("notAttendedLeads");
  const attendanceEl = document.getElementById("attendanceRate");
  const notAttendanceEl = document.getElementById("notAttendanceRate");
  const paidEl = document.getElementById("dashboardPaidAmount");

  if(totalEl) totalEl.innerText = total;
  if(attendedEl) attendedEl.innerText = attended;
  if(notAttendedEl) notAttendedEl.innerText = notAttended;
  if(attendanceEl) attendanceEl.innerText = attendedPercent + "% Attended";
  if(notAttendanceEl) notAttendanceEl.innerText = notAttendedPercent + "% Not Attended";
  if(paidEl) paidEl.innerText = money(totalPaid);

  const branchRows = groupDashboard(leads, "branch");
  const methodRows = groupDashboard(leads, "booking_method");
  const paymentRows = groupDashboard(leads, "payment_method");

  const bestBranch = branchRows[0] || {name:"-",leads:0,amount:0};
  const bestMethod = methodRows[0] || {name:"-",leads:0,amount:0};
  const bestPayment = paymentRows[0] || {name:"-",leads:0,amount:0};

  if(document.getElementById("bestBranchName")) bestBranchName.innerText = bestBranch.name;
  if(document.getElementById("bestBranchMeta")) bestBranchMeta.innerText = `${bestBranch.leads} Leads | ${money(bestBranch.amount)} Amount`;

  if(document.getElementById("bestBookingMethodName")) bestBookingMethodName.innerText = bestMethod.name;
  if(document.getElementById("bestBookingMethodMeta")) bestBookingMethodMeta.innerText = `${bestMethod.leads} Leads`;

  if(document.getElementById("bestPaymentMethodName")) bestPaymentMethodName.innerText = bestPayment.name;
  if(document.getElementById("bestPaymentMethodMeta")) bestPaymentMethodMeta.innerText = `${bestPayment.leads} Leads | ${money(bestPayment.amount)} Amount`;

  const branchTable = document.getElementById("branchSummaryTable");
  if(branchTable){
    if(!branchRows.length){
      branchTable.innerHTML = `<tr><td colspan="7" class="empty-state">No data in selected period</td></tr>`;
    }else{
      branchTable.innerHTML = branchRows.map(x => `
        <tr>
          <td><strong>${x.name}</strong></td>
          <td>${x.leads}</td>
          <td>${x.attended}</td>
          <td>${x.notAttended}</td>
          <td>${pct(x.attended,x.leads)}%</td>
          <td>${pct(x.notAttended,x.leads)}%</td>
          <td><strong>${money(x.amount)}</strong></td>
        </tr>
      `).join("");
    }
  }

  const bookingOrder = ["WhatsApp","Tiktok","Instagram","Snapshat","Old Lead","New Lead","Outbound","Inbound"];
  const bookingRows = bookingOrder.map(name => methodRows.find(x=>x.name===name) || {name,leads:0,amount:0,attended:0,notAttended:0});
  renderSummaryRows("bookingMethodSummary", bookingRows, {showAmount:false});

  const paymentOrder = ["Tabby","Tamara","Transfer","App","Branch"];
  const payRows = paymentOrder.map(name => paymentRows.find(x=>x.name===name) || {name,leads:0,amount:0,attended:0,notAttended:0});
  renderSummaryRows("paymentMethodSummary", payRows, {showAmount:true, payment:true});
}

function renderLeads() {
  const q = (searchInput?.value || "").toLowerCase();
  const month = monthFilterLeads?.value || "";
  const rows = filteredByMonth(month).filter(x =>
    [
      x.mobile_number, x.patient_name, x.patient_file_mobile, x.booking_method,
      x.sales_agent, x.doctor_code, x.branch, x.payment_method, x.notes, x.attended_status
    ].join(" ").toLowerCase().includes(q)
  );

  leadsTable.innerHTML = rows.map(x => `
    <tr>
      <td>${x.id}</td>
      <td>${x.date || ""}</td>
      <td>${x.mobile_number || ""}</td>
      <td>${x.patient_name || ""}</td>
      <td>${x.patient_file_mobile || ""}</td>
      <td>${x.booking_method || ""}</td>
      <td>${x.sales_agent || ""}</td>
      <td>${x.doctor_code || ""}</td>
      <td>${x.branch || ""}</td>
      <td>${x.payment_method || ""}</td>
      <td>${Number(x.paid_amount || 0).toLocaleString()}</td>
      <td>${x.attended_status || "Pending"}</td>
      <td>${x.notes || ""}</td>
      <td>
        ${can("lead_edit") ? `<button class="edit" onclick="editLead(${x.id})">Edit</button>` : ""}
        ${can("lead_delete") ? `<button class="del" onclick="deleteLead(${x.id})">Delete</button>` : ""}
      </td>
    </tr>
  `).join("");
}

function renderFinance() {
  const q = (financeSearchInput?.value || "").toLowerCase();
  const month = financeMonthFilter?.value || "";
  const rows = filteredByMonth(month).filter(x =>
    [
      x.mobile_number, x.patient_name, x.patient_file_mobile, x.booking_method,
      x.sales_agent, x.doctor_code, x.branch, x.payment_method, x.notes, x.finance_notes
    ].join(" ").toLowerCase().includes(q)
  );

  financeTable.innerHTML = rows.map(x => `
    <tr>
      <td>${x.id}</td>
      <td>${x.date || ""}</td>
      <td>${x.mobile_number || ""}</td>
      <td>${x.patient_name || ""}</td>
      <td>${x.patient_file_mobile || ""}</td>
      <td>${x.booking_method || ""}</td>
      <td>${x.sales_agent || ""}</td>
      <td>${x.doctor_code || ""}</td>
      <td>${x.branch || ""}</td>
      <td>${x.payment_method || ""}</td>
      <td>
        <select id="attended_${x.id}">
          <option value="Pending" ${(x.attended_status || "Pending") === "Pending" ? "selected" : ""}>Pending</option>
          <option value="Attended" ${(x.attended_status || "") === "Attended" ? "selected" : ""}>Attended</option>
          <option value="Not Attended" ${(x.attended_status || "") === "Not Attended" ? "selected" : ""}>Not Attended</option>
        </select>
      </td>
      <td><input id="paid_${x.id}" type="number" value="${Number(x.paid_amount || 0)}"></td>
      <td><input id="finance_notes_${x.id}" value="${x.finance_notes || ""}" placeholder="Finance Notes"></td>
      <td>${can("finance_save") ? `<button id="finance_save_${x.id}" onclick="saveFinance(${x.id})">Save</button>` : `<span class="disabled-action">No Save Permission</span>`}</td>
    </tr>
  `).join("");
}

async function saveFinance(id) {
  if(!can("finance_save")){
    alert("You do not have permission to save finance updates.");
    return;
  }

  try {
    const attended_status = document.getElementById(`attended_${id}`).value;
    const paid_amount = document.getElementById(`paid_${id}`).value;
    const finance_notes = document.getElementById(`finance_notes_${id}`).value;

    const btn = document.getElementById(`finance_save_${id}`);
    if (btn) {
      btn.innerText = "Saving...";
      btn.disabled = true;
    }

    await api("/api/leads/" + id + "/finance", {
      method: "PATCH",
      body: JSON.stringify({ attended_status, paid_amount, finance_notes })
    });

    // IMPORTANT: reload from server, then update Dashboard immediately
    allLeads = await api("/api/leads");
    fillMonthFilters();
    renderDashboard();
    renderFinance();
    renderLeads();
    renderReports();

    if (btn) {
      btn.innerText = "Saved";
      btn.classList.add("finance-save-ok");
      setTimeout(() => {
        btn.innerText = "Save";
        btn.classList.remove("finance-save-ok");
        btn.disabled = false;
      }, 1200);
    }

    alert("Saved and Dashboard updated");
  } catch (e) {
    alert("Finance save failed: " + e.message);
  }
}

function val(id) {
  return document.getElementById(id).value.trim();
}

function setv(id, v) {
  document.getElementById(id).value = v || "";
}

function clearValidationErrors(){
  document.querySelectorAll(".required-missing").forEach(el => el.classList.remove("required-missing"));
}

async function saveLead() {
  if(leadId.value && !can("lead_edit")){
    alert("You do not have permission to edit leads.");
    return;
  }
  if(!leadId.value && !can("lead_add")){
    alert("You do not have permission to add leads.");
    return;
  }

  const x = {
    date: normalizeDateInputClient(val("leadDate")),
    mobile_number: val("mobileNumber"),
    patient_name: val("patientName"),
    patient_file_mobile: val("patientFileMobile"),
    booking_method: val("bookingMethod"),
    sales_agent: getCurrentAgentName(),
    doctor_code: val("doctorCode"),
    branch: val("branch"),
    payment_method: val("paymentMethod"),
    paid_amount: val("paidAmount"),
    notes: val("notes")
  };

  clearValidationErrors();

  if(x.mobile_number && !/^\d{9,10}$/.test(x.mobile_number)){
    document.getElementById("mobileNumber").classList.add("required-missing");
    alert("Mobile Number must be 9 or 10 digits if entered.");
    return;
  }

  if(x.patient_file_mobile && !/^\d{9,10}$/.test(x.patient_file_mobile)){
    document.getElementById("patientFileMobile").classList.add("required-missing");
    alert("Patient File Mobile Number must be 9 or 10 digits if entered.");
    return;
  }

  if (leadId.value) {
    await api("/api/leads/" + leadId.value, { method: "PUT", body: JSON.stringify(x) });
  } else {
    await api("/api/leads", { method: "POST", body: JSON.stringify(x) });
  }

  clearForm();
  await refreshAll();
  showPage("leads");
}

function editLead(id) {
  const x = allLeads.find(a => Number(a.id) === Number(id));
  if (!x) return;

  showPage("addLead");
  formTitle.innerText = "Edit Lead #" + id;

  setv("leadId", x.id);
  setv("leadDate", x.date);
  setv("mobileNumber", x.mobile_number);
  setv("patientName", x.patient_name);
  setv("patientFileMobile", x.patient_file_mobile);
  setv("bookingMethod", x.booking_method);
  setv("salesAgent", x.sales_agent);
  setv("doctorCode", x.doctor_code);
  setv("branch", x.branch);
  setv("paymentMethod", x.payment_method);
  setv("paidAmount", x.paid_amount);
  setv("notes", x.notes);
}

async function deleteLead(id) {
  if(!can("lead_delete")){
    alert("You do not have permission to delete leads.");
    return;
  }

  if (confirm("Delete this lead?")) {
    await api("/api/leads/" + id, { method: "DELETE" });
    await refreshAll();
  }
}

function clearForm() {
  [
    "leadId", "mobileNumber", "patientName", "patientFileMobile", "bookingMethod",
    "salesAgent", "doctorCode", "branch", "paymentMethod", "paidAmount", "notes"
  ].forEach(i => setv(i, ""));
  setv("leadDate", todayDDMMYYYY());
  formTitle.innerText = "Add New Lead";
  setLoggedInAgent();
}

function groupReport(leads, key) {
  const out = {};
  leads.forEach(x => {
    const k = x[key] || "Not Set";
    if (!out[k]) out[k] = { leads: 0, amount: 0 };
    out[k].leads++;
    out[k].amount += Number(x.paid_amount || 0);
  });
  return out;
}

function renderSimpleReport(containerId, data) {
  const rows = Object.keys(data).map(k => `
    <tr><td>${k}</td><td>${data[k].leads}</td><td>${data[k].amount.toLocaleString()}</td></tr>
  `).join("");

  document.getElementById(containerId).innerHTML = `
    <table class="report-table">
      <thead><tr><th>Name</th><th>Leads Count</th><th>Paid Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderDoctorBranchReport(leads) {
  const out = {};
  leads.forEach(x => {
    const branch = x.branch || "Not Set";
    const doctor = x.doctor_code || "Not Set";
    const key = `${branch}|||${doctor}`;

    if (!out[key]) out[key] = { branch, doctor, leads: 0, amount: 0 };
    out[key].leads++;
    out[key].amount += Number(x.paid_amount || 0);
  });

  const rows = Object.values(out).map(x => `
    <tr><td>${x.branch}</td><td>${x.doctor}</td><td>${x.leads}</td><td>${x.amount.toLocaleString()}</td></tr>
  `).join("");

  doctorBranchReport.innerHTML = `
    <table class="report-table">
      <thead><tr><th>Branch</th><th>Doctor Code</th><th>Leads Count</th><th>Paid Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderReports() {
  const month = monthFilterReports?.value || "";
  const leads = filteredByMonth(month);

  renderSimpleReport("salesReport", groupReport(leads, "sales_agent"));
  renderSimpleReport("branchReport", groupReport(leads, "branch"));
  renderDoctorBranchReport(leads);
}


async function deleteUser(id){
  if(!can("user_create")){
    alert("You do not have permission to delete users.");
    return;
  }

  if(!confirm("Are you sure you want to delete this user?")){
    return;
  }

  try{
    await api("/api/users/" + id, { method: "DELETE" });
    alert("User deleted");
    clearUserForm();
    loadUsers();
  }catch(e){
    alert(e.message);
  }
}


async function loadUsers() {
  if(!can("users_view")){
    usersList.innerHTML = `<div class="permission-denied">You do not have permission to view users.</div>`;
    return;
  }

  const u = await api("/api/users");
  window.__usersCache = u;

  usersList.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th><th>Name</th><th>Username</th><th>Role</th><th>Dashboard</th>
          <th>Leads</th><th>Finance</th><th>Add</th><th>Edit</th><th>Reports</th><th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${u.map(x => {
          const p = x.permissions || {};
          return `<tr>
            <td>${x.id}</td>
            <td>${x.full_name}</td>
            <td>${x.username}</td>
            <td>${x.role}</td>
            <td>${x.role==="Admin" || p.dashboard_view ? "✅" : "❌"}</td>
            <td>${x.role==="Admin" || p.leads_view ? "✅" : "❌"}</td>
            <td>${x.role==="Admin" || p.finance_view ? "✅" : "❌"} / ${x.role==="Admin" || p.finance_save ? "Save ✅" : "Save ❌"}</td>
            <td>${x.role==="Admin" || p.lead_add ? "✅" : "❌"}</td>
            <td>${x.role==="Admin" || p.lead_edit ? "✅" : "❌"}</td>
            <td>${x.role==="Admin" || p.reports_view ? "✅" : "❌"}</td>
            <td><button class="edit" onclick="editUser(${x.id})">Edit</button> <button class="del" onclick="deleteUser(${x.id})">Delete</button></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>`;
}

async function saveUser() {
  try {
    if(!can("user_create")){
      alert("You do not have permission to create or edit users.");
      return;
    }

    const editId = val("editUserId");
    const payload = {
      full_name: val("newFullName"),
      username: val("newUsername"),
      password: val("newPassword"),
      role: val("newRole"),
      permissions: collectNewUserPermissions()
    };

    if(!payload.full_name || !payload.username){
      alert("Full Name and Username are required.");
      return;
    }

    if(!editId && !payload.password){
      alert("Password is required for new users.");
      return;
    }

    if(editId){
      await api("/api/users/" + editId, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      alert("User updated");
    }else{
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      alert("User created");
    }

    clearUserForm();
    loadUsers();
  } catch (e) {
    alert(e.message);
  }
}

// Auto refresh every 8 seconds to reflect updates from other devices
setInterval(async () => {
  try {
    if (!currentUser) return;

    allLeads = await api("/api/leads");
    fillMonthFilters();

    const active = getActivePage();
    if (active === "dashboard") renderDashboard();
    if (active === "finance") renderFinance();
    if (active === "leads") renderLeads();
    if (active === "reports") renderReports();
    if (active === "noShow") renderNoShow();
    if (active === "campaigns") renderCampaigns();
  } catch (e) {
    // silent
  }
}, 8000);

document.addEventListener("input", (e) => {
  if(e.target.classList && e.target.classList.contains("required-missing") && e.target.value.trim()){
    e.target.classList.remove("required-missing");
  }
});

document.addEventListener("change", (e) => {
  if(e.target.classList && e.target.classList.contains("required-missing") && e.target.value.trim()){
    e.target.classList.remove("required-missing");
  }
});


function parseCSV(text){
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for(let i = 0; i < text.length; i++){
    const char = text[i];
    const next = text[i + 1];

    if(char === '"' && inQuotes && next === '"'){
      cell += '"';
      i++;
    }else if(char === '"'){
      inQuotes = !inQuotes;
    }else if(char === ',' && !inQuotes){
      row.push(cell.trim());
      cell = "";
    }else if((char === '\n' || char === '\r') && !inQuotes){
      if(char === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if(row.some(v => v !== "")) rows.push(row);
      row = [];
      cell = "";
    }else{
      cell += char;
    }
  }

  if(cell || row.length){
    row.push(cell.trim());
    if(row.some(v => v !== "")) rows.push(row);
  }

  return rows;
}

function csvRowsToObjects(rows){
  if(rows.length < 2) return [];
  const headers = rows[0].map(h => h.replace(/^\uFEFF/, "").trim());
  return rows.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i] || "");
    return obj;
  });
}

async function importLeadsTemplate(event){
  const file = event.target.files[0];
  if(!file) return;

  if(!can("lead_add")){
    alert("You do not have permission to import leads.");
    event.target.value = "";
    return;
  }

  const text = await file.text();
  const rows = parseCSV(text);
  const leads = csvRowsToObjects(rows);

  if(!leads.length){
    alert("Template is empty or invalid.");
    event.target.value = "";
    return;
  }

  try{
    const result = await api("/api/import/leads", {
      method: "POST",
      body: JSON.stringify({ leads })
    });

    await refreshAll();
    showPage("leads");

    if(result.errors && result.errors.length){
      alert(`Imported ${result.inserted} leads. Some rows failed:\n` + result.errors.slice(0, 10).join("\n"));
    }else{
      alert(`Imported ${result.inserted} leads successfully.`);
    }
  }catch(e){
    alert("Import failed: " + e.message);
  }

  event.target.value = "";
}



function arrayBufferToBase64(buffer){
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for(let i = 0; i < bytes.length; i += chunkSize){
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

async function importLeadsExcelTemplate(event){
  const file = event.target.files[0];
  if(!file) return;

  if(!can("lead_add")){
    alert("You do not have permission to import leads.");
    event.target.value = "";
    return;
  }

  let result;
  try{
    const buffer = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);

    result = await api("/api/import/leads-xlsx", {
      method: "POST",
      body: JSON.stringify({ base64 })
    });
  }catch(e){
    alert("Import failed: " + e.message);
    event.target.value = "";
    return;
  }

  try{
    allLeads = await api("/api/leads");
    fillMonthFilters();
    showPage("leads");
    renderLeads();
    renderFinance();
    renderReports();
    renderDashboard();
  }catch(e){
    console.warn("Imported but UI refresh had an issue:", e.message);
  }

  if(result.errors && result.errors.length){
    alert(`Imported ${result.inserted} leads. Some rows failed:\n` + result.errors.slice(0, 15).join("\n"));
  }else{
    alert(`Imported ${result.inserted} leads successfully. Leads, Finance and Dashboard updated.`);
  }

  event.target.value = "";
}




/* ===== v23 No Show / Reports / Campaigns Overrides ===== */

function formatQueryDates(fromId, toId){
  const from = document.getElementById(fromId)?.value || "";
  const to = document.getElementById(toId)?.value || "";
  return `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
}

function getRangeFilteredLeads(fromId, toId){
  const from = parseDateForDashboard(document.getElementById(fromId)?.value || "");
  const to = parseDateForDashboard(document.getElementById(toId)?.value || "");
  return allLeads.filter(x => {
    const d = parseDateForDashboard(x.date);
    if(!d) return !from && !to;
    if(from && d < from) return false;
    if(to && d > to) return false;
    return true;
  });
}

function fillCampaignDropdown(){
  const select = document.getElementById("campaignSelect");
  if(!select) return;
  const selected = select.value || "";
  const openCampaigns = (allCampaigns || []).filter(c => (c.status || "Open") !== "Closed");
  select.innerHTML = `<option value="">Campaign</option>` + openCampaigns.map(c => 
    `<option value="${c.id}" data-name="${String(c.name||"").replace(/"/g,"&quot;")}" data-code="${String(c.code||"").replace(/"/g,"&quot;")}">${c.name} (${c.code})</option>`
  ).join("");
  select.value = selected;
}

function getSelectedCampaign(){
  const select = document.getElementById("campaignSelect");
  if(!select || !select.value) return { id:"", name:"", code:"" };
  const opt = select.options[select.selectedIndex];
  return {
    id: select.value,
    name: opt?.dataset?.name || "",
    code: opt?.dataset?.code || ""
  };
}

function statusIsAttended(x){
  return (x.attended_status || "Pending") === "Attended";
}
function statusIsNotAttended(x){
  return (x.attended_status || "Pending") === "Not Attended";
}

function renderDashboard() {
  const leads = getDashboardFilteredLeads();

  const total = leads.length;
  const attended = leads.filter(statusIsAttended).length;
  const notAttended = leads.filter(statusIsNotAttended).length;
  const pending = Math.max(total - attended - notAttended, 0);
  const attendedPercent = pct(attended,total);
  const notAttendedPercent = pct(notAttended,total);
  const pendingPercent = pct(pending,total);
  const totalPaid = leads.reduce((s,x)=>s+Number(x.paid_amount || 0),0);

  if(document.getElementById("totalLeads")) totalLeads.innerText = total;
  if(document.getElementById("attendedLeads")) attendedLeads.innerText = attended;
  if(document.getElementById("notAttendedLeads")) notAttendedLeads.innerText = notAttended;
  if(document.getElementById("pendingLeads")) pendingLeads.innerText = pending;
  if(document.getElementById("attendanceRate")) attendanceRate.innerText = attendedPercent + "% Attended";
  if(document.getElementById("notAttendanceRate")) notAttendanceRate.innerText = notAttendedPercent + "% Not Attended";
  if(document.getElementById("pendingRate")) pendingRate.innerText = pendingPercent + "% Pending";
  if(document.getElementById("dashboardPaidAmount")) dashboardPaidAmount.innerText = money(totalPaid);

  const setBar = (id, val) => { const el = document.getElementById(id); if(el) el.style.width = val + "%"; };
  setBar("totalLeadsBar", total ? 45 : 0);
  setBar("attendedBar", attendedPercent);
  setBar("notAttendedBar", notAttendedPercent);
  setBar("pendingBar", pendingPercent);
  setBar("paidBar", totalPaid ? 45 : 0);

  const sellerRows = groupDashboard(leads, "created_by");
  const branchRows = groupDashboard(leads, "branch");
  const methodRows = groupDashboard(leads, "booking_method");
  const paymentRows = groupDashboard(leads, "payment_method");

  const bestSeller = sellerRows[0] || {name:"-",leads:0,amount:0};
  const bestBranch = branchRows[0] || {name:"-",leads:0,amount:0};
  const bestMethod = methodRows[0] || {name:"-",leads:0,amount:0};
  const bestPayment = paymentRows[0] || {name:"-",leads:0,amount:0};
  const bestIncomeMonth = bestMonthBy(leads, "amount");
  const bestLeadsMonth = bestMonthBy(leads, "leads");

  if(document.getElementById("bestMonthIncomeName")) bestMonthIncomeName.innerText = bestIncomeMonth.name;
  if(document.getElementById("bestMonthIncomeMeta")) bestMonthIncomeMeta.innerText = `${money(bestIncomeMonth.amount)} SAR`;
  if(document.getElementById("bestMonthLeadsName")) bestMonthLeadsName.innerText = bestLeadsMonth.name;
  if(document.getElementById("bestMonthLeadsMeta")) bestMonthLeadsMeta.innerText = `${bestLeadsMonth.leads} Leads`;
  if(document.getElementById("bestSellerName")) bestSellerName.innerText = bestSeller.name;
  if(document.getElementById("bestSellerMeta")) bestSellerMeta.innerText = `${money(bestSeller.amount)} SAR`;
  if(document.getElementById("bestBranchName")) bestBranchName.innerText = bestBranch.name;
  if(document.getElementById("bestBranchMeta")) bestBranchMeta.innerText = `${bestBranch.leads} Leads`;
  if(document.getElementById("bestBookingMethodName")) bestBookingMethodName.innerText = bestMethod.name;
  if(document.getElementById("bestBookingMethodMeta")) bestBookingMethodMeta.innerText = `${bestMethod.leads} Leads (${pct(bestMethod.leads,total)}%)`;
  if(document.getElementById("bestPaymentMethodName")) bestPaymentMethodName.innerText = bestPayment.name;
  if(document.getElementById("bestPaymentMethodMeta")) bestPaymentMethodMeta.innerText = `${money(bestPayment.amount)} SAR (${pct(bestPayment.leads,total)}%)`;

  const branchTable = document.getElementById("branchSummaryTable");
  if(branchTable){
    branchTable.innerHTML = branchRows.length ? branchRows.map(x => `
      <tr>
        <td><strong>${x.name}</strong></td>
        <td>${x.leads}</td>
        <td>${x.attended}</td>
        <td>${x.notAttended}</td>
        <td>${x.pending}</td>
        <td>${pct(x.attended,x.leads)}%</td>
        <td>${pct(x.notAttended,x.leads)}%</td>
        <td>${pct(x.pending,x.leads)}%</td>
        <td><strong>${money(x.amount)} SAR</strong></td>
      </tr>`).join("") : `<tr><td colspan="9" class="empty-state">No data in selected period</td></tr>`;
  }

  const bookingOrder = ["WhatsApp","Tiktok","Instagram","Snapshat","Old Lead","New Lead","Outbound","Inbound"];
  const bookingRows = bookingOrder.map(name => methodRows.find(x=>x.name===name) || {name,leads:0,amount:0,attended:0,notAttended:0,pending:0});
  renderSummaryRows("bookingMethodSummary", bookingRows, {totalLeads: total});

  const paymentOrder = ["Tabby","Tamara","Transfer","App","Branch"];
  const payRows = paymentOrder
    .map(name => paymentRows.find(x=>x.name===name) || {name,leads:0,amount:0,attended:0,notAttended:0,pending:0})
    .sort((a,b)=> Number(b.amount||0) - Number(a.amount||0) || paymentOrder.indexOf(a.name) - paymentOrder.indexOf(b.name));
  renderSummaryRows("paymentMethodSummary", payRows, {payment:true, totalLeads: total});

  const userTable = document.getElementById("userPerformanceTable");
  if(userTable){
    const userRows = groupDashboard(leads, "created_by");
    const body = userRows.map(x => `
      <tr>
        <td><strong>${x.name}</strong></td>
        <td>${x.leads}</td>
        <td>${x.attended}</td>
        <td>${x.notAttended}</td>
        <td>${x.pending}</td>
        <td>${pct(x.attended,x.leads)}%</td>
        <td><strong>${money(x.amount)} SAR</strong></td>
      </tr>`).join("");
    const totalRow = `
      <tr class="total-row">
        <td><strong>Total</strong></td>
        <td><strong>${total}</strong></td>
        <td><strong>${attended}</strong></td>
        <td><strong>${notAttended}</strong></td>
        <td><strong>${pending}</strong></td>
        <td><strong>${attendedPercent}%</strong></td>
        <td><strong>${money(totalPaid)} SAR</strong></td>
      </tr>`;
    userTable.innerHTML = userRows.length ? body + totalRow : `<tr><td colspan="7" class="empty-state">No data in selected period</td></tr>`;
  }
}


async function saveLead() {
  if(leadId.value && !can("lead_edit")){
    alert("You do not have permission to edit leads.");
    return;
  }
  if(!leadId.value && !can("lead_add")){
    alert("You do not have permission to add leads.");
    return;
  }

  clearValidationErrors();
  const campaign = getSelectedCampaign();

  const x = {
    date: normalizeDateInputClient(val("leadDate")),
    mobile_number: val("mobileNumber"),
    patient_name: val("patientName"),
    patient_file_mobile: val("patientFileMobile"),
    booking_method: val("bookingMethod"),
    sales_agent: getCurrentAgentName(),
    doctor_code: val("doctorCode"),
    branch: val("branch"),
    payment_method: val("paymentMethod"),
    campaign_id: campaign.id,
    campaign_name: campaign.name,
    campaign_code: campaign.code,
    paid_amount: val("paidAmount"),
    notes: val("notes")
  };

  if(x.mobile_number && !/^\d{9,10}$/.test(x.mobile_number)){
    document.getElementById("mobileNumber").classList.add("required-missing");
    alert("Mobile Number must be 9 or 10 digits if entered.");
    return;
  }

  if(x.patient_file_mobile && !/^\d{9,10}$/.test(x.patient_file_mobile)){
    document.getElementById("patientFileMobile").classList.add("required-missing");
    alert("Patient File Mobile Number must be 9 or 10 digits if entered.");
    return;
  }

  if(leadId.value){
    await api("/api/leads/" + leadId.value, { method:"PUT", body: JSON.stringify(x) });
  }else{
    await api("/api/leads", { method:"POST", body: JSON.stringify(x) });
  }

  clearForm();
  await refreshAll();
  showPage("leads");
}

function editLead(id) {
  const x = allLeads.find(a => Number(a.id) === Number(id));
  if (!x) return;

  showPage("addLead");
  formTitle.innerText = "Edit Lead #" + id;

  setv("leadId", x.id);
  setv("leadDate", x.date);
  setv("mobileNumber", x.mobile_number);
  setv("patientName", x.patient_name);
  setv("patientFileMobile", x.patient_file_mobile);
  setv("bookingMethod", x.booking_method);
  setv("salesAgent", x.sales_agent);
  setv("doctorCode", x.doctor_code);
  setv("branch", x.branch);
  setv("paymentMethod", x.payment_method);
  fillCampaignDropdown();
  setv("campaignSelect", x.campaign_id);
  setv("paidAmount", x.paid_amount);
  setv("notes", x.notes);
}

function renderLeads() {
  const q = (searchInput?.value || "").toLowerCase();
  const month = monthFilterLeads?.value || "";
  const rows = filteredByMonth(month).filter(x =>
    [x.mobile_number,x.patient_name,x.patient_file_mobile,x.booking_method,x.sales_agent,x.doctor_code,x.branch,x.payment_method,x.campaign_name,x.notes,x.attended_status]
    .join(" ").toLowerCase().includes(q)
  );

  leadsTable.innerHTML = rows.map(x => `
    <tr>
      <td>${x.id}</td>
      <td>${x.date || ""}</td>
      <td>${x.mobile_number || ""}</td>
      <td>${x.patient_name || ""}</td>
      <td>${x.patient_file_mobile || ""}</td>
      <td>${x.booking_method || ""}</td>
      <td>${x.sales_agent || ""}</td>
      <td>${x.doctor_code || ""}</td>
      <td>${x.branch || ""}</td>
      <td>${x.payment_method || ""}</td>
      <td>${x.campaign_name || ""}</td>
      <td>${Number(x.paid_amount || 0).toLocaleString()}</td>
      <td>${x.attended_status || "Pending"}</td>
      <td>${x.notes || ""}</td>
      <td>
        ${can("lead_edit") ? `<button class="edit" onclick="editLead(${x.id})">Edit</button>` : ""}
        ${can("lead_delete") ? `<button class="del" onclick="deleteLead(${x.id})">Delete</button>` : ""}
      </td>
    </tr>
  `).join("");
}

function renderFinance() {
  const q = (financeSearchInput?.value || "").toLowerCase();
  const month = financeMonthFilter?.value || "";
  const rows = filteredByMonth(month).filter(x =>
    [x.mobile_number,x.patient_name,x.patient_file_mobile,x.booking_method,x.sales_agent,x.doctor_code,x.branch,x.payment_method,x.campaign_name,x.notes,x.finance_notes]
    .join(" ").toLowerCase().includes(q)
  );

  financeTable.innerHTML = rows.map(x => `
    <tr>
      <td>${x.id}</td>
      <td>${x.date || ""}</td>
      <td>${x.mobile_number || ""}</td>
      <td>${x.patient_name || ""}</td>
      <td>${x.patient_file_mobile || ""}</td>
      <td>${x.booking_method || ""}</td>
      <td>${x.sales_agent || ""}</td>
      <td>${x.doctor_code || ""}</td>
      <td>${x.branch || ""}</td>
      <td>${x.payment_method || ""}</td>
      <td>${x.campaign_name || ""}</td>
      <td>
        <select id="attended_${x.id}">
          <option value="Pending" ${(x.attended_status || "Pending") === "Pending" ? "selected" : ""}>Pending</option>
          <option value="Attended" ${(x.attended_status || "") === "Attended" ? "selected" : ""}>Attended</option>
          <option value="Not Attended" ${(x.attended_status || "") === "Not Attended" ? "selected" : ""}>Not Attended</option>
        </select>
      </td>
      <td><input id="paid_${x.id}" type="number" value="${Number(x.paid_amount || 0)}"></td>
      <td><input id="finance_notes_${x.id}" value="${x.finance_notes || ""}" placeholder="Finance Notes"></td>
      <td>${can("finance_save") ? `<button id="finance_save_${x.id}" onclick="saveFinance(${x.id})">Save</button>` : `<span class="disabled-action">No Save Permission</span>`}</td>
    </tr>
  `).join("");
}

function renderNoShow(){
  const q = (noShowSearchInput?.value || "").toLowerCase();
  const rows = getRangeFilteredLeads("noShowFromDate","noShowToDate")
    .filter(x => statusIsNotAttended(x))
    .filter(x => [x.mobile_number,x.patient_name,x.booking_method,x.sales_agent,x.doctor_code,x.branch,x.campaign_name,x.finance_notes,x.notes].join(" ").toLowerCase().includes(q));

  noShowTable.innerHTML = rows.map(x => `
    <tr>
      <td>${x.id}</td><td>${x.date || ""}</td><td>${x.mobile_number || ""}</td><td>${x.patient_name || ""}</td>
      <td>${x.booking_method || ""}</td><td>${x.sales_agent || ""}</td><td>${x.doctor_code || ""}</td>
      <td>${x.branch || ""}</td><td>${x.campaign_name || ""}</td><td>${Number(x.paid_amount || 0).toLocaleString()}</td><td>${x.finance_notes || ""}</td>
    </tr>`).join("");
}

function exportNoShow(){
  location.href = "/api/export/no-show?" + formatQueryDates("noShowFromDate","noShowToDate");
}

function reportFilteredLeads(){
  return getRangeFilteredLeads("reportFromDate","reportToDate");
}

function renderReportTable(containerId, rows){
  const el = document.getElementById(containerId);
  if(!el) return;
  if(!rows.length){
    el.innerHTML = `<div class="empty-state">No data in selected period</div>`;
    return;
  }
  el.innerHTML = `
    <table class="report-table">
      <thead><tr><th>Name</th><th>Total Leads</th><th>Attended</th><th>Not Attended</th><th>Attended %</th><th>Paid Amount</th></tr></thead>
      <tbody>${rows.map(x => `
        <tr><td>${x.name}</td><td>${x.leads}</td><td>${x.attended}</td><td>${x.notAttended}</td><td>${pct(x.attended,x.leads)}%</td><td>${money(x.amount)}</td></tr>
      `).join("")}</tbody>
    </table>`;
}

function renderReports(){
  const leads = reportFilteredLeads();
  renderReportTable("salesReport", groupDashboard(leads, "sales_agent"));
  renderReportTable("branchReport", groupDashboard(leads, "branch"));
  renderReportTable("doctorBranchReport", groupDashboard(leads, "doctor_code"));
  renderReportTable("bookingReport", groupDashboard(leads, "booking_method"));
  renderReportTable("paymentReport", groupDashboard(leads, "payment_method"));
  renderReportTable("campaignReport", groupDashboard(leads, "campaign_name"));
}

function exportReport(type){
  location.href = "/api/export/report/" + type + "?" + formatQueryDates("reportFromDate","reportToDate");
}

async function renderCampaigns(){
  try{
    allCampaigns = await api("/api/campaigns");
  }catch(e){
    campaignsList.innerHTML = `<div class="permission-denied">${e.message}</div>`;
    return;
  }
  if(!allCampaigns.length){
    campaignsList.innerHTML = `<div class="empty-state">No campaigns created yet</div>`;
    return;
  }
  campaignsList.innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Code</th><th>Cost</th><th>Status</th><th>Leads</th><th>Revenue</th><th>ROI</th><th>Action</th></tr></thead>
      <tbody>${allCampaigns.map(c => {
        const rows = allLeads.filter(l => String(l.campaign_id||"") === String(c.id) || l.campaign_code === c.code || l.campaign_name === c.name);
        const revenue = rows.reduce((s,x)=>s+Number(x.paid_amount||0),0);
        const roi = Number(c.cost||0) ? (revenue / Number(c.cost||0)).toFixed(2) + "X" : "-";
        return `<tr>
          <td>${c.id}</td><td>${c.name}</td><td>${c.code}</td><td>${money(c.cost)}</td>
          <td><span class="${c.status === "Closed" ? "status-closed" : "status-open"}">${c.status || "Open"}</span></td>
          <td>${rows.length}</td><td>${money(revenue)}</td><td>${roi}</td>
          <td>
            <button class="edit" onclick="editCampaign(${c.id})">Edit</button>
            ${c.status !== "Closed" ? `<button class="del" onclick="closeCampaign(${c.id})">Close</button>` : ""}
          </td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
}

function clearCampaignForm(){
  setv("campaignId","");
  setv("campaignName","");
  setv("campaignCode","");
  setv("campaignCost","");
  if(document.getElementById("campaignFormTitle")) campaignFormTitle.innerText = "Create Campaign";
}

function editCampaign(id){
  const c = allCampaigns.find(x => Number(x.id) === Number(id));
  if(!c) return;
  setv("campaignId", c.id);
  setv("campaignName", c.name);
  setv("campaignCode", c.code);
  setv("campaignCost", c.cost);
  campaignFormTitle.innerText = "Edit Campaign #" + id;
}

async function saveCampaign(){
  const payload = { name: val("campaignName"), code: val("campaignCode"), cost: val("campaignCost") };
  if(!payload.name || !payload.code){
    alert("Campaign Name and Code are required.");
    return;
  }
  if(val("campaignId")){
    await api("/api/campaigns/" + val("campaignId"), { method:"PUT", body: JSON.stringify(payload) });
    alert("Campaign updated");
  }else{
    await api("/api/campaigns", { method:"POST", body: JSON.stringify(payload) });
    alert("Campaign created");
  }
  clearCampaignForm();
  await refreshAll();
  showPage("campaigns");
}

async function closeCampaign(id){
  if(!confirm("Close this campaign? It will disappear from Add Lead dropdown.")) return;
  await api("/api/campaigns/" + id + "/close", { method:"PATCH", body:"{}" });
  await refreshAll();
  showPage("campaigns");
}

const __oldRefreshAllV23 = refreshAll;
refreshAll = async function(){
  allLeads = await api("/api/leads");
  try { allCampaigns = await api("/api/campaigns"); } catch(e) { allCampaigns = []; }
  fillMonthFilters();
  fillCampaignDropdown();
  renderDashboard();
  renderLeads();
  renderFinance();
  renderNoShow();
  renderReports();
};

const __oldClearFormV23 = clearForm;
clearForm = function(){
  __oldClearFormV23();
  fillCampaignDropdown();
};

