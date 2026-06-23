LUMIERE PRO MAX - Finance Team Final v7

تشغيل:
1) فك الضغط
2) افتح CMD داخل الفولدر
3) npm install
4) npm start
أو:
node server.js

الدخول:
admin
1234

مهم:
- لو ظهر EADDRINUSE port 3000، اقفل أي CMD قديم شغال عليه node server.js.
- صفحة Finance تحفظ Attended / Paid Amount / Finance Notes وتحدث Dashboard فورًا.
- Dashboard يعمل Auto Refresh كل 8 ثواني.

الداتا محفوظة هنا:
data/leads.json
data/users.json


Final v8:
- Missing required fields highlighted in red.
- Mobile Number and Patient File Mobile must be exactly 10 digits.
- Added Way of Payment: Tabby, Tamara, Transfer, App, Branch.
- Way of Payment appears in Dashboard summary.


Final v9:
- Dashboard redesigned with professional Option 1 style.
- KPI cards include mini charts.
- Booking and Payment summaries use donut charts and legends.
- Best month sections include mini bar charts.


Final v10:
- Added user permissions.
- Users screen is controlled by Admin permission.
- Admin can create users and define screen/action permissions.
- Permissions include: view dashboard/leads/finance/add lead/reports/users, add/edit/delete leads, finance save, create users.


Final v11:
- Added default Admin user: username `ahmed ayad`, password `1234`.
- Sales Agent in Add Lead is filled automatically from the logged-in user full name.


Final v12:
- Admin can edit any user's permissions from Users screen.
- Admin can change any user's password using the Password / New Password field.
- Users list has Edit button to load selected user into the permissions form.


Final v13:
- Booking Method updated: WhatsApp, Tiktok, Instagram, Snapshat, Old Lead, New Lead, Outbound, Inbound.
- Admin can edit and delete users from Users screen.


Final v14:
- System Admin user added/updated automatically:
  Username: ahmed ayad
  Password: 080623
  Role: Admin
  Permissions: Full Access


Final v15:
- Added Download Template button in Leads page.
- Added Import Template button for CSV uploads.
- Imported leads go directly to Leads.
- Sales Agent is saved automatically from the logged-in user.
- Template columns: Date, Mobile Number, Patient Name, Patient File Mobile, Booking Method, Doctor Code, Branch, Way of Payment, Paid Amount, Notes.


Final v16:
- Download Excel Template and Import Excel Template moved to Add Lead page.
- Template is .xlsx.
- Uploaded Excel imports leads directly into Leads, Finance, and Dashboard.
- Sales Agent is saved automatically from the logged-in user.
- Run npm install again because package now includes xlsx dependency.


Final v17:
- Fixed Excel import issue caused by dashboard charts when canvas is hidden or too small.
- Import now saves leads first, then refreshes Leads, Finance, Reports and Dashboard safely.


Final v18:
- Manual Add Lead and Excel Import now accept empty fields.
- Mobile Number and Patient File Mobile are optional.
- If entered, mobile fields accept 9 or 10 digits.


Final v19:
- Mobile Number accepts 9 or 10 digits.
- Patient File Mobile accepts 9 or 10 digits.
- Both fields are optional in manual entry and Excel import.
- Empty fields are accepted in Excel import.


Final v20:
- Date field accepts dd/mm/yyyy, e.g. 22/06/2026.
- Excel import also accepts dd/mm/yyyy and dd-mm-yyyy.
- Dates are normalized internally for dashboard monthly filters.


Final v22 REAL CFO Dashboard:
- Removed old visual dashboard.
- Added practical date range dashboard with From / To filter.
- Added Total Leads, Attended, Not Attended, Attendance %, Not Attendance %, Total Paid Amount.
- Added Branch Performance Summary table.
- Added Booking Method Summary.
- Added Way of Payment Summary.
- Added Best Branch, Best Booking Method, Best Payment Method.
- Kept previous features: users, permissions, finance sync, import, dd/mm/yyyy dates, 9/10 digit mobile support.


Final v23:
- Added No Show screen for Finance = Not Attended with Export Excel.
- No Show updates automatically when Finance changes status to Attended.
- Reports now use From/To Date Pickers and have Excel export per report.
- Dashboard date filters use Date Pickers.
- Dashboard includes Best Seller (user who entered most leads / revenue).
- Added Campaigns screen with Name, Code, Cost, Edit Cost, Close Campaign.
- Open campaigns only appear in Add Lead dropdown.
- Campaign is saved with each Lead.
- Campaigns screen includes Leads, Revenue and ROI.
