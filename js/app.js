/* NidusLab Finance — app (Supabase-backed). Accounting engine unchanged from v2; storage moved to Postgres. */
const DATA_START = '2026-10-01';            // all records before this date are purged
const END = '9999-12-31';
const DEFAULT_EMPLOYEES = ['Prima Islam', 'Rahim Uddin', 'Karim Ahmed'];
const EXPENSE_CATEGORIES = ['Accommodation','Advertising','Bank / bKash Charge','Banner / Festoon','Billboard / Outdoor Ad','Booth / Stall Rent','Brochure','Campus Drive','Campus Visit','Client Meeting','Commission / Referral','Content Creation','Courier & Delivery','Data Pack','Decoration','Domain & Hosting','Drinking Water','Email Marketing','Entertainment','Event','Event Staff / Volunteer','Facebook / Meta Ads','Food & Refreshment','Fuel','Gift & Giveaway','Google Ads','Graphic Design','Influencer Marketing','Internet & Communication','Internet / WiFi Bill','Job Fair','Lead Generation / Data','Leaflet / Flyer','LinkedIn Ads','Lunch / Dinner','Market Research / Survey','Marketing','Miscellaneous','Mobile Recharge','Newspaper / Media Ad','Office Supplies','Parking & Toll','Photocopy','Photography & Videography','Post Boosting / Promotion','Poster / Standee','Printing','Rickshaw / CNG / Ride','Seminar','SEO','SMS Marketing','Software & Subscription','Sound & Light','Sponsorship','Stationery','Sticker / PVC','T-shirt / Merchandise','Tea & Snacks','Training & Development','Transport','Travel','Venue Rent','Video Editing','Visiting Card','Website','YouTube / TikTok Ads'];
const CATEGORY_ACCOUNT = {
  'T-shirt / Merchandise':'5050','Printing':'5040','Food & Refreshment':'5030','Transport':'5020','Event':'5110',
  'Marketing':'5000','Advertising':'5010','Office Supplies':'5060','Stationery':'5060','Courier & Delivery':'5120',
  'Software & Subscription':'5070','Internet & Communication':'5080','Travel':'5090','Accommodation':'5100',
  'Client Meeting':'5130','Campus Visit':'5090','Seminar':'5110','Training & Development':'5140','Miscellaneous':'5150',
  'Mobile Recharge':'5080','Data Pack':'5080','Internet / WiFi Bill':'5080','SMS Marketing':'5080','Facebook / Meta Ads':'5010','Google Ads':'5010','LinkedIn Ads':'5010','YouTube / TikTok Ads':'5010','Post Boosting / Promotion':'5010','Newspaper / Media Ad':'5010','Billboard / Outdoor Ad':'5010','Influencer Marketing':'5000','Content Creation':'5000','Photography & Videography':'5000','Graphic Design':'5000','Video Editing':'5000','Sponsorship':'5000','SEO':'5000','Lead Generation / Data':'5000','Market Research / Survey':'5000','Commission / Referral':'5000','Banner / Festoon':'5040','Leaflet / Flyer':'5040','Brochure':'5040','Visiting Card':'5040','Poster / Standee':'5040','Sticker / PVC':'5040','Photocopy':'5040','Gift & Giveaway':'5050','Booth / Stall Rent':'5110','Venue Rent':'5110','Decoration':'5110','Sound & Light':'5110','Event Staff / Volunteer':'5110','Job Fair':'5110','Campus Drive':'5090','Rickshaw / CNG / Ride':'5020','Fuel':'5020','Parking & Toll':'5020','Tea & Snacks':'5030','Lunch / Dinner':'5030','Drinking Water':'5030','Email Marketing':'5070','Domain & Hosting':'5070','Website':'5070','Entertainment':'5130','Bank / bKash Charge':'5150',
};
const METHODS = { CASH:'Cash', BANK_TRANSFER:'Bank Transfer', BKASH:'bKash', NAGAD:'Nagad', CARD:'Card', OTHER:'Other' };
const PAID_BY_LABEL = { COMPANY:'Company Fund', EMPLOYEE:'Employee' };
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* ---------------------------------------------------------
   Chart of accounts
   --------------------------------------------------------- */
const CHART_OF_ACCOUNTS = [
  {code:'1000',name:'Cash in Hand',type:'ASSET'},
  {code:'1010',name:'Bank Account',type:'ASSET'},
  {code:'1020',name:'bKash / Mobile Wallet',type:'ASSET'},
  {code:'1030',name:'Accounts Receivable',type:'ASSET'},
  {code:'1050',name:'Employee Advance',type:'ASSET'},
  {code:'2010',name:'Employee Reimbursement Payable',type:'LIABILITY'},
  {code:'2020',name:'Loan Payable',type:'LIABILITY'},
  {code:'2030',name:'Tax / VAT Payable',type:'LIABILITY'},
  {code:'3000',name:"Owner's Capital / Company Fund",type:'EQUITY'},
  {code:'3010',name:'Retained Earnings',type:'EQUITY'},
  {code:'3020',name:"Owner's Drawings / Fund Returned",type:'EQUITY'},
  {code:'5000',name:'Marketing Expense',type:'EXPENSE'},
  {code:'5010',name:'Advertising Expense',type:'EXPENSE'},
  {code:'5020',name:'Transport Expense',type:'EXPENSE'},
  {code:'5030',name:'Food & Refreshment',type:'EXPENSE'},
  {code:'5040',name:'Printing Expense',type:'EXPENSE'},
  {code:'5050',name:'T-shirt / Merchandise',type:'EXPENSE'},
  {code:'5060',name:'Office Supplies',type:'EXPENSE'},
  {code:'5070',name:'Software & Subscription',type:'EXPENSE'},
  {code:'5080',name:'Internet & Communication',type:'EXPENSE'},
  {code:'5090',name:'Travel Expense',type:'EXPENSE'},
  {code:'5100',name:'Accommodation',type:'EXPENSE'},
  {code:'5110',name:'Event Expense',type:'EXPENSE'},
  {code:'5120',name:'Courier & Delivery',type:'EXPENSE'},
  {code:'5130',name:'Client Meeting',type:'EXPENSE'},
  {code:'5140',name:'Training & Development',type:'EXPENSE'},
  {code:'5150',name:'Miscellaneous Expense',type:'EXPENSE'},
];
function accountByCode(code){ return CHART_OF_ACCOUNTS.find(a => a.code === code) || {code, name:'Account '+code}; }
function cashAccountForMethod(method){
  switch(method){
    case 'BANK_TRANSFER': case 'CARD': return '1010';
    case 'BKASH': case 'NAGAD': return '1020';
    default: return '1000';
  }
}

/* ---------------------------------------------------------
   Small helpers
   --------------------------------------------------------- */
const pad = n => String(n).padStart(2,'0');
function ymd(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function todayStr(){ return ymd(new Date()); }               // LOCAL date (old version used UTC — wrong before 6am in Dhaka)
function addDays(s, n){ const [y,m,d] = s.split('-').map(Number); return ymd(new Date(y, m-1, d+n)); }
function formatDate(s){ if (!s) return '—'; const [y,m,d] = String(s).slice(0,10).split('-'); return `${d}-${MON[Number(m)-1]}-${y}`; }
function monthLabel(ym){ const [y,m] = ym.split('-').map(Number); return `${MONTH_NAMES[m-1]} ${y}`; }
function num(v){ const n = Number(v); return Number.isFinite(n) ? n : 0; }
function round2(n){ return Math.round(n*100)/100; }
function sumBy(list, fn){ return round2(list.reduce((s,x)=>s+num(fn(x)),0)); }
function formatBDT(n){
  n = round2(num(n));
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString('en-US', {maximumFractionDigits: abs % 1 === 0 ? 0 : 2, minimumFractionDigits: abs % 1 === 0 ? 0 : 2});
  return (n < 0 ? '-' : '') + '৳' + formatted;
}
function esc(v){ return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function jsArg(v){ return esc(JSON.stringify(String(v ?? ''))); } // safe string argument inside onclick="..."
function uid(){ return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random()*16|0; return (c==='x'?r:(r&3|8)).toString(16); }); }
function byDateAsc(a,b){ return a.date.localeCompare(b.date) || (a.createdAt||0)-(b.createdAt||0); }
function byDateDesc(a,b){ return -byDateAsc(a,b); }

/* ---------------------------------------------------------
   Accounting engine (all derived)
   --------------------------------------------------------- */
function expCompany(e){ return e.paidBy === 'COMPANY' ? num(e.amount) : 0; }
function expEmployee(e){ return e.paidBy === 'EMPLOYEE' ? num(e.amount) : 0; }
function paidSum(e, asOf = END){ return sumBy((e.payments||[]).filter(p => p.date <= asOf), p => p.amount); }
/** Amount still owed to the employee for an expense as of a date. */
function dueOf(e, asOf = END){
  if (e.paidBy !== 'EMPLOYEE' || e.date > asOf) return 0;
  return round2(Math.max(num(e.amount) - paidSum(e, asOf), 0));
}
function employeeDue(e, asOf){ return e.paidBy === 'EMPLOYEE' ? dueOf(e, asOf) : 0; }
function employeeName(e){ return (e.employee || '').trim() || 'Unknown employee'; }

function expStatus(e){
  if (e.paidBy === 'COMPANY') return { key:'PAID', label:'Paid', cls:'badge-paid' };
  const due = dueOf(e), paid = paidSum(e);
  if (due <= 0) return { key:'SETTLED', label:'Reimbursed', cls:'badge-reimbursed' };
  if (paid > 0) return { key:'PARTIAL', label:'Partial', cls:'badge-partial' };
  return { key:'DUE', label:'Reimb. Due', cls:'badge-pending' };
}

/** Cash book: every movement of company cash (fund in/out, company-paid expense, reimbursement). */
function cashLedger(){
  const L = [];
  data.funds.forEach(f => L.push({
    id:'f_'+f.id, ref:f.id, kind:'FUND', date:f.date, createdAt:f.createdAt || 0, method:f.method,
    desc: f.type === 'IN' ? `Fund received${f.description ? ' — ' + f.description : ''}` : `Fund returned / withdrawn${f.description ? ' — ' + f.description : ''}`,
    inAmt: f.type === 'IN' ? num(f.amount) : 0, outAmt: f.type === 'OUT' ? num(f.amount) : 0,
  }));
  data.expenses.forEach(e => {
    if (e.paidBy === 'COMPANY') L.push({
      id:'e_'+e.id, ref:e.id, kind:'EXPENSE', date:e.date, createdAt:e.createdAt || 0, method:e.paymentMethod,
      desc:`Expense — ${e.category}${e.description ? ': ' + e.description : ''}`, inAmt:0, outAmt:num(e.amount),
    });
    (e.payments || []).forEach(p => L.push({
      id:'p_'+p.id, ref:e.id, kind:p.kind, date:p.date, createdAt:p.createdAt || 0, method:p.method,
      desc: `Reimbursed to ${employeeName(e)} — ${e.description || e.category}`,
      inAmt:0, outAmt:num(p.amount),
    }));
  });
  return L.sort(byDateAsc);
}
function cashBalance(asOf = END){ return sumBy(cashLedger().filter(t => t.date <= asOf), t => t.inAmt - t.outAmt); }

/** Every number for a period [from, to] (inclusive, YYYY-MM-DD). */
function computePeriod(from, to, label){
  const inR = d => d >= from && d <= to;
  const prev = addDays(from, -1);
  const expenses = data.expenses.filter(e => inR(e.date)).sort(byDateAsc);
  const fundsInList = data.funds.filter(f => f.type === 'IN' && inR(f.date)).sort(byDateAsc);
  const fundsOutList = data.funds.filter(f => f.type === 'OUT' && inR(f.date)).sort(byDateAsc);
  const pays = [];
  data.expenses.forEach(e => (e.payments || []).forEach(p => { if (inR(p.date)) pays.push({ ...p, expense:e }); }));
  pays.sort(byDateAsc);
  const reimbList = pays.filter(p => p.kind === 'REIMBURSE');

  const r = {
    from, to, label, expenses, fundsInList, fundsOutList, reimbList,
    openingCash: cashBalance(prev), closingCash: cashBalance(to),
    fundsIn: sumBy(fundsInList, f => f.amount), fundsOut: sumBy(fundsOutList, f => f.amount),
    totalExpenses: sumBy(expenses, e => e.amount),
    companyPaid: sumBy(expenses, expCompany), employeePaid: sumBy(expenses, expEmployee),
    reimbursed: sumBy(reimbList, p => p.amount),
    employeeOutstanding: sumBy(data.expenses, e => employeeDue(e, to)),
    openingEmployeeDue: sumBy(data.expenses, e => employeeDue(e, prev)),
  };
  r.cashOut = round2(r.companyPaid + r.reimbursed + r.fundsOut);

  // Cash book rows for the period, with running balance
  let bal = r.openingCash;
  r.cashRows = cashLedger().filter(t => inR(t.date)).map(t => { bal = round2(bal + t.inAmt - t.outAmt); return { ...t, balance: bal }; });

  // By category
  const cat = {};
  expenses.forEach(e => {
    const c = cat[e.category] || (cat[e.category] = { name:e.category, count:0, total:0, company:0, employee:0, items:[] });
    c.count++; c.total += num(e.amount); c.company += expCompany(e); c.employee += expEmployee(e); c.items.push(e);
  });
  r.byCategory = Object.values(cat).sort((a,b) => b.total - a.total);

  // By employee
  const empAll = data.expenses.filter(e => e.paidBy === 'EMPLOYEE');
  const empNames = [...new Set(empAll.map(employeeName))].sort();
  r.byEmployee = empNames.map(n => {
    const es = empAll.filter(e => employeeName(e) === n);
    return {
      name:n,
      opening: sumBy(es, e => employeeDue(e, prev)),
      paid: sumBy(es.filter(e => inR(e.date)), e => e.amount),
      reimbursed: sumBy(reimbList.filter(p => employeeName(p.expense) === n), p => p.amount),
      closing: sumBy(es, e => employeeDue(e, to)),
    };
  }).filter(x => x.opening || x.paid || x.reimbursed || x.closing);

  return r;
}

/** Double-entry journal for one expense, derived from its current state. */
function journalFor(e){
  const exp = e.accountCode || '5150';
  const entries = [];
  const credit = e.paidBy === 'COMPANY' ? cashAccountForMethod(e.paymentMethod) : '2010';
  entries.push({ date:e.date, memo:'Expense recorded', lines:[ { acc:exp, dr:num(e.amount), cr:0 }, { acc:credit, dr:0, cr:num(e.amount) } ] });
  (e.payments || []).forEach(p => entries.push({
    date:p.date, memo: 'Reimbursement paid to employee',
    lines:[ { acc:'2010', dr:num(p.amount), cr:0 }, { acc: cashAccountForMethod(p.method), dr:0, cr:num(p.amount) } ],
  }));
  return entries;
}
function accountLabelFor(e, code){
  if (code === e.accountCode && e.accountLabel) return e.accountLabel + ' (Others)';
  return accountByCode(code).name;
}

/* ---------------------------------------------------------
   Period (month) selection — shared by Dashboard, Expenses,
   Reimbursements and Company Funds.
   --------------------------------------------------------- */
let period = { ym: (todayStr() < DATA_START ? DATA_START : todayStr()).slice(0,7) }; // 'YYYY-MM' or 'ALL'
function periodRange(p = period){
  if (p.ym === 'ALL') return { from:DATA_START, to:END, label:'All Months', all:true };
  const [y,m] = p.ym.split('-').map(Number);
  return { from:`${p.ym}-01`, to: ymd(new Date(y, m, 0)), label: monthLabel(p.ym), all:false };
}
function availableMonths(){
  const start = DATA_START.slice(0,7);
  let last = todayStr().slice(0,7);
  const dates = [...data.expenses.map(e=>e.date), ...data.funds.map(f=>f.date)];
  data.expenses.forEach(e => (e.payments||[]).forEach(p => dates.push(p.date)));
  dates.forEach(d => { if (d && d.slice(0,7) > last) last = d.slice(0,7); });
  if (last < start) last = start;
  const out = [];
  let [y,m] = start.split('-').map(Number);
  while (`${y}-${pad(m)}` <= last){ out.push(`${y}-${pad(m)}`); m++; if (m > 12){ m = 1; y++; } }
  return out.reverse();
}
function setPeriod(v){ period.ym = v; animNext = true; render(); }
function shiftPeriod(delta){
  const months = availableMonths().slice().reverse(); // oldest → newest
  if (period.ym === 'ALL') return;
  const i = months.indexOf(period.ym);
  const j = Math.min(Math.max(i + delta, 0), months.length - 1);
  period.ym = months[j]; animNext = true; render();
}
function periodPicker(){
  const months = availableMonths();
  const isAll = period.ym === 'ALL';
  const atNewest = !isAll && months[0] === period.ym;
  const atOldest = !isAll && months[months.length-1] === period.ym;
  return `<div class="period-bar">
    <button class="btn sm outline" onclick="shiftPeriod(-1)" title="Previous month" ${isAll||atOldest?'disabled':''}>&lsaquo;</button>
    <select class="inp" id="period_select" onchange="setPeriod(this.value)">
      ${months.map(m => `<option value="${m}" ${m===period.ym?'selected':''}>${monthLabel(m)}</option>`).join('')}
      <option value="ALL" ${isAll?'selected':''}>All Months</option>
    </select>
    <button class="btn sm outline" onclick="shiftPeriod(1)" title="Next month" ${isAll||atNewest?'disabled':''}>&rsaquo;</button>
  </div>`;
}

let REPORT_CSS = '';
let REPORT_LOGO = 'assets/logo-navy-sm.png';

/* ---------------------------------------------------------
   Navigation
   --------------------------------------------------------- */
const ICONS = {
  dashboard: '<svg viewBox="0 0 20 20" fill="none"><rect x="2" y="2" width="7" height="7" rx="1.6" stroke="currentColor" stroke-width="1.6"/><rect x="11" y="2" width="7" height="7" rx="1.6" stroke="currentColor" stroke-width="1.6"/><rect x="2" y="11" width="7" height="7" rx="1.6" stroke="currentColor" stroke-width="1.6"/><rect x="11" y="11" width="7" height="7" rx="1.6" stroke="currentColor" stroke-width="1.6"/></svg>',
  expenses: '<svg viewBox="0 0 20 20" fill="none"><path d="M5 2.2h10v14.6l-2-1.2-1.5 1.2-1.5-1.2-1.5 1.2-1.5-1.2-2 1.2V2.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.3 6.8h5.4M7.3 9.6h5.4M7.3 12.4h3.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  reimbursements: '<svg viewBox="0 0 20 20" fill="none"><circle cx="7" cy="7.5" r="4.2" stroke="currentColor" stroke-width="1.6"/><circle cx="13" cy="12.5" r="4.2" stroke="currentColor" stroke-width="1.6"/></svg>',
  summary: '<svg viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="14" height="14" rx="2.2" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 7.6h7M6.5 10.4h7M6.5 13.2h4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  accounts: '<svg viewBox="0 0 20 20" fill="none"><path d="M4.2 3.8c0-.9.7-1.6 1.6-1.6H16v13.6H5.8c-.9 0-1.6.7-1.6 1.6V3.8z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M4.2 15.8c0-.9.7-1.6 1.6-1.6H16" stroke="currentColor" stroke-width="1.5"/></svg>',
  users: '<svg viewBox="0 0 20 20" fill="none"><circle cx="7.5" cy="7" r="2.8" stroke="currentColor" stroke-width="1.6"/><path d="M2.5 16c.6-2.7 2.6-4 5-4s4.4 1.3 5 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="14" cy="8" r="2.2" stroke="currentColor" stroke-width="1.6"/><path d="M13.5 12.2c2.3-.2 4 .9 4.5 3.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  funds: '<svg viewBox="0 0 20 20" fill="none"><rect x="2.5" y="4" width="15" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 8h15M6 12h2M13 12h1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
};
const NAV = [
  {id:'dashboard', label:'Dashboard', icon:ICONS.dashboard},
  {id:'expenses', label:'Expenses', icon:ICONS.expenses},
  {id:'companyFunds', label:'Company Funds', icon:ICONS.funds},
  {id:'reimbursements', label:'Reimbursements', icon:ICONS.reimbursements},
  {id:'summary', label:'Summary', icon:ICONS.summary},
  {id:'requests', label:'Requests', icon:ICONS.reimbursements, writer:true},
  {id:'users', label:'Users & Access', icon:ICONS.users, admin:true},
  {id:'mine', label:'Dashboard', icon:ICONS.dashboard, emp:true},
  {id:'wallet', label:'Advance Wallet', icon:ICONS.funds, any:true},
  {id:'settings', label:'Settings', icon:ICONS.accounts, any:true},
];
let state = { currentTab: 'dashboard' };

function render(){
  if (!navVisible(NAV.find(n => n.id === state.currentTab))) state.currentTab = canWrite() ? 'dashboard' : 'mine';
  renderNav();
  document.getElementById('topDate').textContent = new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'});
  const c = document.getElementById('content');
  const t = state.currentTab;
  if (t === 'dashboard') c.innerHTML = renderDashboard();
  else if (t === 'expenses') c.innerHTML = renderExpenses();
  else if (t === 'reimbursements') c.innerHTML = renderReimbursements();
  else if (t === 'summary') c.innerHTML = renderSummary();
  else if (t === 'companyFunds') c.innerHTML = renderCompanyFunds();
  else if (t === 'accounts') c.innerHTML = renderAccounts();
  else if (t === 'users' && isAdmin()){ c.innerHTML = renderUsersShell(); loadUsersTab(); }
  else if (t === 'requests') c.innerHTML = renderRequests();
  else if (t === 'mine') c.innerHTML = renderMine();
  else if (t === 'wallet') c.innerHTML = renderWallet();
  else if (t === 'settings'){ c.innerHTML = renderSettings(); applyAvatar(); }
  postRender();
}
function renderNav(){
  document.getElementById('navList').innerHTML = NAV.filter(navVisible).map((n, i) => `
    <div class="nav-item ${state.currentTab===n.id?'active':''}" style="--i:${i}" onclick="switchTab('${n.id}')">
      <span class="nav-icon">${n.icon}</span><span class="nav-label">${n.label}</span>${badgeFor(n)}
    </div>`).join('');
}
function switchTab(id){ state.currentTab = id; animNext = true; closeSidebar(); render(); window.scrollTo(0,0); }
function openSidebar(){ document.getElementById('sidebar').classList.add('open'); document.getElementById('overlayDim').classList.add('open'); }
function closeSidebar(){ document.getElementById('sidebar').classList.remove('open'); document.getElementById('overlayDim').classList.remove('open'); }

function asOfText(pr){ return pr.all ? 'as of today' : 'as of ' + formatDate(pr.to); }

/* ---------------------------------------------------------
   Dashboard (month-wise)
   --------------------------------------------------------- */
function renderDashboard(){
  const pr = periodRange();
  const r = computePeriod(pr.from, pr.to, pr.label);
  const cashNow = cashBalance();
  const maxVal = Math.max(1, ...r.byCategory.slice(0,6).map(c => c.total));
  const empPeriod = r.expenses.filter(e => e.paidBy === 'EMPLOYEE');
  const empTotal = sumBy(empPeriod, e => e.amount), empDue = sumBy(empPeriod, e => dueOf(e, pr.to));
  const settleRate = empTotal > 0 ? Math.round(((empTotal - empDue) / empTotal) * 100) : 100;

  const activity = [
    ...r.expenses.map(e => ({ date:e.date, createdAt:e.createdAt, tag:'Expense', label:`${esc(e.category)} — ${esc(e.description||'')}`, amount:-num(e.amount), cash: e.paidBy==='COMPANY', note: PAID_BY_LABEL[e.paidBy] + (e.paidBy==='EMPLOYEE'?' · '+esc(employeeName(e)):''), click:`showExpenseDetail('${e.id}')` })),
    ...r.fundsInList.map(f => ({ date:f.date, createdAt:f.createdAt, tag:'Fund In', cash:true, label:esc(f.description||'Fund received'), amount:num(f.amount), note:'Cash in', click:`switchTab('companyFunds')` })),
    ...r.fundsOutList.map(f => ({ date:f.date, createdAt:f.createdAt, tag:'Fund Out', cash:true, label:esc(f.description||'Fund returned'), amount:-num(f.amount), note:'Cash out', click:`switchTab('companyFunds')` })),
    ...r.reimbList.map(p => ({ date:p.date, createdAt:p.createdAt, tag:'Reimbursed', cash:true, label:`${esc(employeeName(p.expense))} — ${esc(p.expense.description||p.expense.category)}`, amount:-num(p.amount), note:'Cash out', click:`showExpenseDetail('${p.expense.id}')` })),
  ].sort(byDateDesc).slice(0,10);

  return `
    <div class="page-head">
      <div>
        <h1>NidusLab Financial Dashboard</h1>
        <p class="subtitle" style="margin-bottom:0;">Showing: <b>${pr.label}</b> · Books start from ${formatDate(DATA_START)}</p>
      </div>
      ${periodPicker()}
    </div>

    <div class="row" style="margin:16px 0 4px;">
      ${canWrite()?'<button class="btn" onclick="openExpenseModal()">+ Add Expense</button>':''}
      ${canWrite()?'<button class="btn success" onclick="openFundModal()">+ Add Money</button>':''}
    </div>

    <div class="kpi-grid">
      ${kpiCard({ label:'Cash in Hand (All Time)', value:cashNow, cls: cashNow<0?'negative':'positive', sub:'Company fund balance after all expenses &amp; payments', onclick:`switchTab('companyFunds')` })}
      ${kpiCard({ label:'Funds Received', value:r.fundsIn, cls:'info', sub:`Money received from company · ${pr.label}`, onclick:`showKpiHistory('fundsIn')` })}
      ${kpiCard({ label:'Total Expenses', value:r.totalExpenses, cls:'negative', sub:`Company ${formatBDT(r.companyPaid)} · Employee ${formatBDT(r.employeePaid)}`, onclick:`showKpiHistory('totalExpenses')` })}
      ${kpiCard({ label:'Company Paid', value:r.companyPaid, sub:'Expenses paid from company fund', onclick:`showKpiHistory('companyPaid')` })}
      ${kpiCard({ label:'Employee Paid', value:r.employeePaid, sub:'Paid by employees from own pocket', onclick:`showKpiHistory('employeePaid')` })}
      ${kpiCard({ label:'Total Reimbursed', value:r.reimbursed, cls:'positive', sub:'Paid back to employees', onclick:`showKpiHistory('reimbursed')` })}
      ${kpiCard({ label:'Employee Payable', value:r.employeeOutstanding, cls:'warning', sub:`Employee Outstanding · still owed to employees (${asOfText(pr)})`, onclick:`showKpiHistory('employeeDue')` })}
      ${ringCard({ label:'Settlement Rate', pct:settleRate, sub:'Employee-paid expenses already reimbursed' })}
    </div>
    <p class="subtitle" style="margin-top:-12px;">💡 Click any card to see how the number was calculated.</p>

    <div class="grid-2">
      <div class="card">
        <h3>Cash Flow — ${pr.label}</h3>
        ${cashFlowHtml(r)}
      </div>
      <div class="card">
        <h3>Expense by Category</h3>
        ${r.byCategory.length ? `<div class="bar-chart">
          ${r.byCategory.slice(0,6).map(c => `
            <div class="bar-col">
              <div class="bar-value">${formatBDT(c.total)}</div>
              <div class="bar" style="height:${Math.max(4,(c.total/maxVal)*100)}px;"></div>
              <div class="bar-label">${esc(c.name)}</div>
            </div>`).join('')}
        </div>` : '<div class="empty">No expenses in this period.</div>'}
      </div>
    </div>

    <div class="card">
      <h3>Recent Activity — ${pr.label}</h3>
      ${activity.length ? activity.map(a => `
        <div class="act-row" onclick="${a.click}">
          <div><span class="tag">${a.tag}</span> ${a.label} <span class="muted" style="font-size:11.5px;">· ${formatDate(a.date)} · ${a.note}</span></div>
          <div class="${!a.cash?'':a.amount>=0?'green':'red'}" style="white-space:nowrap;font-weight:600;">${a.cash?(a.amount>=0?'+':'−'):''}${formatBDT(Math.abs(a.amount))}</div>
        </div>`).join('') : '<div class="empty">No activity in this period yet.</div>'}
    </div>
  `;
}

function cashFlowHtml(r){
  const line = (l, v, sign, cls='') => `<div>${l}</div><div class="num ${cls}">${sign}${formatBDT(v)}</div>`;
  return `<div class="flow">
    ${line('Opening Cash Balance', r.openingCash, '')}
    ${line('Add: Funds Received', r.fundsIn, '+ ', 'green')}
    ${line('Less: Company-paid Expenses', r.companyPaid, '− ', 'red')}
    ${line('Less: Reimbursements to Employees', r.reimbursed, '− ', 'red')}
    ${r.fundsOut ? line('Less: Funds Returned / Withdrawn', r.fundsOut, '− ', 'red') : ''}
    <div class="tot">Closing Cash Balance</div><div class="tot num ${r.closingCash<0?'red':''}">${formatBDT(r.closingCash)}</div>
  </div>
  ${r.employeePaid ? `<p class="hint muted" style="font-size:11.5px;margin:12px 0 0;">Employee-paid expenses (${formatBDT(r.employeePaid)}) do not reduce cash until they are reimbursed.</p>` : ''}`;
}

/* ---------------------------------------------------------
   KPI history — what makes up each number
   --------------------------------------------------------- */
function buildKpiHistory(key){
  const pr = periodRange();
  const r = computePeriod(pr.from, pr.to, pr.label);
  const exRow = (e, amt, extra='') => ({ date:e.date, label:`${esc(e.category)} — ${esc(e.description||'')}${extra}`, amount:amt, click:`closeModal('historyModal');showExpenseDetail('${e.id}')` });
  const T = {
    fundsIn: { title:'Funds Received', note:`Money received from company in ${pr.label}.`, running:true,
      rows: r.fundsInList.map(f => ({ date:f.date, label:esc(f.description||'Fund received') + ` <span class="muted">(${METHODS[f.method]||f.method})</span>`, amount:num(f.amount) })) },
    totalExpenses: { title:'Total Expenses', note:`All expenses dated in ${pr.label} (paid by company or by employees).`, running:true,
      rows: r.expenses.map(e => exRow(e, num(e.amount), ` <span class="muted">· ${esc(paidByName(e))}${e.paidBy==='COMPANY'?' (company account)':''}</span>`)) },
    companyPaid: { title:'Company Paid', note:'Expenses paid directly from the company fund — each one reduced Cash in Hand.', running:true,
      rows: r.expenses.filter(e => e.paidBy==='COMPANY').map(e => exRow(e, num(e.amount))) },
    employeePaid: { title:'Employee Paid', note:'Expenses employees paid from their own pocket — these become Employee Payable until reimbursed.', running:true,
      rows: r.expenses.filter(e => e.paidBy==='EMPLOYEE').map(e => exRow(e, num(e.amount), ` <span class="muted">· ${esc(employeeName(e))}</span>`)) },
    reimbursed: { title:'Total Reimbursed', note:`Reimbursement payments made to employees in ${pr.label} (paid from Cash in Hand).`, running:true,
      rows: r.reimbList.map(p => ({ date:p.date, label:`${esc(employeeName(p.expense))} — ${esc(p.expense.description||p.expense.category)} <span class="muted">(${METHODS[p.method]||p.method})</span>`, amount:num(p.amount), click:`closeModal('historyModal');showExpenseDetail('${p.expense.id}')` })) },
    employeeDue: { title:'Employee Payable (Outstanding)', note:`Still owed to employees ${asOfText(pr)}. Includes unpaid amounts carried forward from earlier months.`, running:true,
      rows: data.expenses.filter(e => employeeDue(e, pr.to) > 0).sort(byDateAsc).map(e => exRow(e, employeeDue(e, pr.to), ` <span class="muted">· owed to ${esc(employeeName(e))}</span>`)) },
  };
  return T[key];
}
function showKpiHistory(key){
  const h = buildKpiHistory(key);
  if (!h) return;
  let running = 0;
  const rowsHtml = h.rows.map(r => {
    running = round2(running + r.amount);
    return `<tr ${r.click?`style="cursor:pointer;" onclick="${r.click}"`:''}>
      <td style="white-space:nowrap;">${formatDate(r.date)}</td><td>${r.label}</td>
      <td class="num"><b>${formatBDT(r.amount)}</b></td><td class="num muted">${formatBDT(running)}</td></tr>`;
  }).join('');
  document.getElementById('historyContent').innerHTML = `
    <h2 style="margin-bottom:2px;">${h.title}</h2>
    <p class="subtitle">${h.note} Showing: <b>${periodRange().label}</b>.</p>
    <div style="overflow-x:auto;"><table>
      <thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th><th class="num">Running Total</th></tr></thead>
      <tbody>${rowsHtml || `<tr><td colspan="4" class="empty">No records.</td></tr>`}
      ${h.rows.length ? `<tr class="total-row"><td colspan="2">Total</td><td class="num">${formatBDT(running)}</td><td></td></tr>` : ''}</tbody>
    </table></div>`;
  openModal('historyModal');
}

/* ---------------------------------------------------------
   Expenses (month-wise, grouped by month in "All Months")
   --------------------------------------------------------- */
function expenseRowHtml(e){
  const st = expStatus(e);
  const due = dueOf(e);
  const who = e.paidBy === 'EMPLOYEE' ? esc(employeeName(e)) : `${esc(paidByName(e))}<div class="muted" style="font-size:11px;">Company account</div>`;
  const click = `onclick="showExpenseDetail('${e.id}')"`;
  return `<tr>
    <td class="click" ${click} style="white-space:nowrap;">${formatDate(e.date)}</td>
    <td class="click" ${click}>${esc(e.category)}</td>
    <td class="click" ${click} style="max-width:220px;overflow:hidden;text-overflow:ellipsis;">${e.costFund?`<span class="tag">${esc(e.costFund)}</span> `:''}${esc(e.description||'—')}${allFilesOf(e).length?' 📎'+(allFilesOf(e).length>1?allFilesOf(e).length:''):''}</td>
    <td class="click" ${click}>${who}</td>
    <td class="click num" ${click}><b>${formatBDT(e.amount)}</b></td>
    <td class="click" ${click}><span class="badge-status ${st.cls}">${st.label}</span>${due>0?`<div class="amber" style="font-size:11.5px;margin-top:3px;">Due ${formatBDT(due)}</div>`:''}</td>
    <td><div class="row" style="gap:6px;flex-wrap:nowrap;">
      ${due>0 && canWrite() ? `<button class="btn sm" onclick="openPaymentModal('EXPENSE', '${e.id}')">Reimburse</button>` : ''}
      ${canWrite()?`<button class="btn sm outline" onclick="openEditExpense('${e.id}')">Edit</button>`:''}
      ${canWrite()?`<button class="btn sm danger" onclick="deleteExpense('${e.id}')">Delete</button>`:''}
    </div></td>
  </tr>`;
}
/* ---------------------------------------------------------
   Reimbursements (Employee Payable)
   --------------------------------------------------------- */
function renderReimbursements(){
  const pr = periodRange();
  const r = computePeriod(pr.from, pr.to, pr.label);
  const prev = addDays(pr.from, -1);
  const rows = data.expenses.filter(e => e.paidBy === 'EMPLOYEE')
    .map(e => ({ e, carried: e.date < pr.from && employeeDue(e, prev) > 0, inPeriod: e.date >= pr.from && e.date <= pr.to }))
    .filter(x => x.inPeriod || x.carried)
    .sort((a,b) => byDateDesc(a.e,b.e)); // latest first

  return `
    <div class="page-head">
      <div><h1>Reimbursements</h1><p class="subtitle" style="margin-bottom:0;">Employee Payable — money employees spent from their own pocket. Showing: <b>${pr.label}</b>.</p></div>
      <div class="actions">${periodPicker()}</div>
    </div>
    <div class="kpi-grid">
      ${!pr.all ? kpiCard({ label:'Opening Payable', value:r.openingEmployeeDue, cls:'warning', sub:'Carried from earlier months' }) : ''}
      ${kpiCard({ label:'Employee Paid', value:r.employeePaid, sub:`Submitted in ${pr.label}` })}
      ${kpiCard({ label:'Total Reimbursed', value:r.reimbursed, cls:'positive', sub:`Paid back in ${pr.label}` })}
      ${kpiCard({ label:'Employee Payable', value:r.employeeOutstanding, cls:'warning', sub:`Still owed, ${asOfText(pr)}` })}
    </div>

    <div class="card" style="padding:0;overflow-x:auto;">
      <div style="padding:16px 20px 4px;"><h3 style="margin:0;">By Employee</h3></div>
      <table>
        <thead><tr><th>Employee</th>${!pr.all?'<th class="num">Opening Due</th>':''}<th class="num">Paid (own pocket)</th><th class="num">Reimbursed</th><th class="num">Closing Due</th><th></th></tr></thead>
        <tbody>${r.byEmployee.length ? r.byEmployee.map(x => {
          const dueNow = sumBy(data.expenses.filter(e => e.paidBy==='EMPLOYEE' && employeeName(e)===x.name), e => employeeDue(e));
          return `<tr><td><b>${esc(x.name)}</b></td>${!pr.all?`<td class="num">${formatBDT(x.opening)}</td>`:''}<td class="num">${formatBDT(x.paid)}</td><td class="num green">${formatBDT(x.reimbursed)}</td><td class="num ${x.closing>0?'amber':'green'}">${formatBDT(x.closing)}</td>
            <td>${dueNow>0?(canWrite()?`<button class="btn sm" onclick="openPaymentModal('EMPLOYEE', ${jsArg(x.name)})">Pay ${formatBDT(dueNow)}</button>`:'<span class="amber" style="font-size:12px;">Due</span>'):'<span class="muted" style="font-size:12px;">Settled</span>'}</td></tr>`;
        }).join('') : `<tr><td colspan="6" class="empty">No employee-paid expenses for this period.</td></tr>`}</tbody>
      </table>
    </div>

    <div class="card" style="padding:0;overflow-x:auto;">
      <div style="padding:16px 20px 4px;"><h3 style="margin:0;">Expense-wise Detail</h3></div>
      <table>
        <thead><tr><th>Date</th><th>Employee</th><th>Description</th><th class="num">Paid</th><th class="num">Reimbursed</th><th class="num">Outstanding</th><th>Status</th><th></th></tr></thead>
        <tbody>${rows.length ? rows.map(({e, carried}) => {
          const st = expStatus(e); const due = dueOf(e);
          return `<tr${carried?' style="background:var(--amber-bg);"':''}>
            <td style="white-space:nowrap;">${formatDate(e.date)}${carried?'<div><span class="tag" title="Not cleared before this month — carried forward">Carried fwd</span></div>':''}</td>
            <td>${esc(employeeName(e))}</td>
            <td class="click" onclick="showExpenseDetail('${e.id}')" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;">${esc(e.description||e.category)}</td>
            <td class="num">${formatBDT(e.amount)}</td><td class="num green">${formatBDT(paidSum(e))}</td><td class="num amber">${formatBDT(due)}</td>
            <td><span class="badge-status ${st.cls}">${st.label}</span></td>
            <td><div class="row" style="gap:6px;flex-wrap:nowrap;">
              ${due>0&&canWrite()?`<button class="btn sm" onclick="openPaymentModal('EXPENSE', '${e.id}')">Reimburse</button>`:''}
              <button class="btn sm outline" onclick="showExpenseDetail('${e.id}')">View</button>
            </div></td></tr>`;
        }).join('') : `<tr><td colspan="8" class="empty">Nothing to show for this period.</td></tr>`}</tbody>
      </table>
    </div>`;
}

/* ---------------------------------------------------------
   Company Funds — Cash Book
   --------------------------------------------------------- */
const KIND_TAG = { FUND:'Fund', EXPENSE:'Expense', REIMBURSE:'Reimbursement' };
function renderCompanyFunds(){
  const pr = periodRange();
  const r = computePeriod(pr.from, pr.to, pr.label);
  const cashNow = cashBalance();
  const rows = [...r.cashRows].reverse();
  return `
    <div class="page-head">
      <div><h1>Company Funds — Cash Book</h1><p class="subtitle" style="margin-bottom:0;">Every taka in and out of the company fund. Company-paid expenses and reimbursements are deducted automatically (<span class="tag">Auto</span>). Showing: <b>${pr.label}</b>.</p></div>
      <div class="actions">${periodPicker()}${canWrite()?'<button class="btn success" onclick="openFundModal()">+ Add Money</button>':''}</div>
    </div>
    <div class="kpi-grid">
      ${kpiCard({ label:'Cash in Hand (All Time)', value:cashNow, cls: cashNow<0?'negative':'positive', sub:'Current company fund balance' })}
      ${!pr.all ? kpiCard({ label:'Opening Balance', value:r.openingCash, cls:'info', sub:`On ${formatDate(pr.from)}` }) : ''}
      ${kpiCard({ label:'Cash In', value:r.fundsIn, cls:'positive', sub:'Funds received' })}
      ${kpiCard({ label:'Cash Out', value:r.cashOut, cls:'negative', sub:'Company-paid expenses + reimbursements' })}
      ${!pr.all ? kpiCard({ label:'Closing Balance', value:r.closingCash, cls: r.closingCash<0?'negative':'', sub:`On ${formatDate(pr.to)}` }) : ''}
    </div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Method</th><th class="num">Cash In</th><th class="num">Cash Out</th><th class="num">Balance</th><th></th></tr></thead>
        <tbody>
          ${rows.map(t => `<tr>
            <td style="white-space:nowrap;">${formatDate(t.date)}</td>
            <td>${esc(t.desc)}${t.kind!=='FUND'?' <span class="tag">Auto</span>':''}</td>
            <td><span class="muted" style="font-size:12px;">${KIND_TAG[t.kind]}</span></td>
            <td><span class="muted" style="font-size:12px;">${METHODS[t.method]||t.method||'—'}</span></td>
            <td class="num green">${t.inAmt?formatBDT(t.inAmt):'—'}</td>
            <td class="num red">${t.outAmt?formatBDT(t.outAmt):'—'}</td>
            <td class="num ${t.balance<0?'red':''}"><b>${formatBDT(t.balance)}</b></td>
            <td>${t.kind==='FUND' ? (canWrite() ? `<button class="btn sm danger" onclick="deleteFund('${t.ref}')">Delete</button>` : '') : `<button class="btn sm outline" onclick="showExpenseDetail('${t.ref}')">View</button>`}</td>
          </tr>`).join('')}
          ${!pr.all ? `<tr class="total-row"><td>${formatDate(pr.from)}</td><td colspan="5">Opening balance (brought forward)</td><td class="num">${formatBDT(r.openingCash)}</td><td></td></tr>` : ''}
          ${!rows.length && pr.all ? '<tr><td colspan="8" class="empty">No fund transactions yet. Click "+ Add Money" to record money received from the company.</td></tr>' : ''}
        </tbody>
      </table>
    </div>`;
}

/* ---------------------------------------------------------
   Chart of accounts
   --------------------------------------------------------- */
function renderAccounts(){
  const groups = ['ASSET','LIABILITY','EQUITY','EXPENSE'];
  const titles = {ASSET:'Assets', LIABILITY:'Liabilities', EQUITY:'Equity', EXPENSE:'Expenses'};
  return `
    <h1>Chart of Accounts</h1>
    <p class="subtitle">Ledger accounts used by the double-entry journal behind every transaction.</p>
    <div class="card">
      ${groups.map(g => `
        <div class="accounts-section-title">${titles[g]}</div>
        <table style="margin-bottom:10px;"><tbody>
          ${CHART_OF_ACCOUNTS.filter(a=>a.type===g).map(a=>`<tr><td style="width:70px;"><b>${a.code}</b></td><td>${a.name}</td></tr>`).join('')}
        </tbody></table>`).join('')}
    </div>`;
}

/* ---------------------------------------------------------
   Modal helpers
   --------------------------------------------------------- */
function openModal(id){ document.getElementById(id).classList.add('open'); }
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); });
function methodOptions(selected){ return Object.entries(METHODS).map(([k,v]) => `<option value="${k}" ${k===selected?'selected':''}>${v}</option>`).join(''); }
function confirmCash(amountOut, date){
  const after = round2(cashBalance() - amountOut);
  if (after >= 0) return true;
  return confirm(`Cash in Hand is ${formatBDT(cashBalance())}. This payment of ${formatBDT(amountOut)} will make it ${formatBDT(after)} (negative).\n\nAdd money first with "+ Add Money", or press OK to save anyway.`);
}

/* ---------------------------------------------------------
   Add / Edit Expense
   --------------------------------------------------------- */
function getPaidBy(){ return document.querySelector('input[name="exp_paidby"]:checked').value; }
function openExpenseModal(paidBy){
  prepExpenseModal();
  if (paidBy) { document.querySelector(`input[name="exp_paidby"][value="${paidBy}"]`).checked = true; togglePaidBy(); }
  openModal('expenseModal');
}
function prepExpenseModal(){
  document.getElementById('exp_editing_id').value = '';
  document.getElementById('expenseModalTitle').textContent = 'Add Expense';
  document.getElementById('expenseSaveBtn').textContent = 'Save Expense';
  const dateEl = document.getElementById('exp_date');
  dateEl.min = DATA_START; dateEl.value = todayStr() < DATA_START ? DATA_START : todayStr();
  document.getElementById('exp_cat_search').value = '';
  document.getElementById('exp_category').innerHTML = categoryOptionsHtml(EXPENSE_CATEGORIES);
  document.getElementById('exp_method').innerHTML = methodOptions('CASH');
  refreshEmployeeDropdown();
  setCostFundFor(null);
  window._expFilesKeep = []; window._expFilesNew = []; renderExpFiles();
  ['exp_description','exp_amount','exp_notes','exp_category_other','exp_photo'].forEach(id => document.getElementById(id).value = '');
  ['exp_photo_preview','exp_photo_filename','exp_photo_remove','exp_employee_field','exp_category_other_field'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.querySelector('input[name="exp_paidby"][value="COMPANY"]').checked = true;
  window._expPhotoFile = null; window._expPhotoKeep = null;
  onCategoryChange();
  togglePaidBy();
  applyRoleToExpenseModal();
}
function openEditExpense(id){
  const e = allExp(data).find(x => x.id === id);
  if (!e) return;
  closeModal('detailModal');
  prepExpenseModal();
  document.getElementById('exp_editing_id').value = id;
  document.getElementById('expenseModalTitle').textContent = 'Edit Expense';
  document.getElementById('expenseSaveBtn').textContent = 'Save Changes';
  document.getElementById('exp_date').value = e.date;
  document.getElementById('exp_description').value = e.description || '';
  document.getElementById('exp_amount').value = e.amount;
  document.getElementById('exp_notes').value = e.notes || '';
  document.getElementById('exp_method').value = e.paymentMethod || 'CASH';
  const catSelect = document.getElementById('exp_category');
  if ([...catSelect.options].some(o => o.value === e.category)) catSelect.value = e.category;
  else { catSelect.value = 'OTHERS'; document.getElementById('exp_category_other').value = e.category; document.getElementById('exp_category_other_field').classList.remove('hidden'); }
  document.querySelector(`input[name="exp_paidby"][value="${e.paidBy}"]`).checked = true;
  if (e.paidBy === 'EMPLOYEE'){
    refreshEmployeeDropdown(e.employee);
  }
  if (e.photo || e.photoPath){
    window._expPhotoKeep = { path:e.photoPath, name:e.photoName, mime:e.photoMime, url:e.photo };
    showPhotoPreview(e.photo, e.photoName, isImageFile(e));
  }
  window._expFilesKeep = (e.files || []).map(a => ({ ...a })); window._expFilesNew = []; renderExpFiles();
  setCostFundFor(e);
  togglePaidBy();
  applyRoleToExpenseModal();
  openModal('expenseModal');
}
function togglePaidBy(){
  const p = getPaidBy();
  document.getElementById('exp_employee_field').classList.toggle('hidden', p !== 'EMPLOYEE');
  updateExpensePreview();
}
function showPhotoPreview(src, name, isImage){
  const img = document.getElementById('exp_photo_preview');
  const fn = document.getElementById('exp_photo_filename');
  if (isImage && src){ img.src = src; img.classList.remove('hidden'); fn.classList.add('hidden'); }
  else { img.classList.add('hidden'); fn.textContent = 'Attached file: ' + (name || 'file'); fn.classList.remove('hidden'); }
  document.getElementById('exp_photo_remove').classList.remove('hidden');
}
function previewExpensePhoto(ev){
  const file = ev.target.files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024){ alert('File is larger than 10 MB. Please attach a smaller file.'); ev.target.value=''; return; }
  window._expPhotoFile = file;
  showPhotoPreview(URL.createObjectURL(file), file.name, String(file.type).startsWith('image/'));
}
function removeExpensePhoto(){
  window._expPhotoFile = null; window._expPhotoKeep = null;
  document.getElementById('exp_photo').value = '';
  ['exp_photo_preview','exp_photo_filename','exp_photo_remove'].forEach(id => document.getElementById(id).classList.add('hidden'));
}
function updateExpensePreview(){
  const amount = num(document.getElementById('exp_amount').value);
  const p = getPaidBy();
  const box = document.getElementById('exp_calc_preview');
  syncSplit(0, 0);
  if (amount <= 0){ box.innerHTML = '<span class="muted">Enter an amount to see how it affects the books.</span>'; return; }
  const editingId = document.getElementById('exp_editing_id').value;
  const old = editingId ? data.expenses.find(x => x.id === editingId) : null;
  const cashNow = cashBalance();
  let html = `<div><b>Effect on the books:</b></div><div>Total Expenses: <b>+${formatBDT(amount)}</b></div>`;
  if (p === 'COMPANY'){
    const adj = old && old.paidBy === 'COMPANY' ? num(old.amount) : 0;
    const after = round2(cashNow + adj - amount);
    html += `<div>Company Paid: <b>+${formatBDT(amount)}</b></div><div>Cash in Hand: ${formatBDT(cashNow)} → <b class="${after<0?'red':''}">${formatBDT(after)}</b></div>`;
    if (after < 0 && !editingId){ const avail = Math.max(0, round2(cashNow)); html += `<div class="warn-box">Cash in Hand is only <b>${formatBDT(avail)}</b>. The company pays <b>${formatBDT(avail)}</b> and the remaining <b>${formatBDT(round2(amount - avail))}</b> is paid by the person you pick below (they get it back as a reimbursement).</div>`; syncSplit(round2(amount - avail), avail); }
    else if (after < 0) html += `<div class="warn-box">Cash in Hand ${formatBDT(cashNow + adj)}. Short by <b>${formatBDT(-after)}</b> — cannot save. Add money first, or reduce the amount.</div>`;
  } else if (!canWrite()){
    html = `<div><b>Request to admin:</b> ${formatBDT(amount)}</div><div class="muted">After approval you get ${formatBDT(amount)} back as reimbursement.</div>`;
  } else {
    const emp = document.getElementById('exp_employee').value || 'employee';
    html += `<div>Employee Paid: <b>+${formatBDT(amount)}</b> (${esc(emp)})</div><div>Employee Payable: <b>+${formatBDT(amount)}</b> — ${esc(emp)} will get this back when reimbursed.</div><div class="muted">Cash in Hand does not change now (${formatBDT(cashNow)}).</div>`;
  }
  box.innerHTML = html;
}
function saveExpense(){
  const date = document.getElementById('exp_date').value;
  let category = document.getElementById('exp_category').value;
  const description = document.getElementById('exp_description').value.trim();
  const amount = round2(num(document.getElementById('exp_amount').value));
  const paidBy = getPaidBy();
  const paymentMethod = document.getElementById('exp_method').value;
  const employee = document.getElementById('exp_employee').value;
  const notes = document.getElementById('exp_notes').value.trim();
  const costFund = getCostFund();

  if (category === 'OTHERS'){
    const custom = document.getElementById('exp_category_other').value.trim();
    if (!custom){ alert('Please specify the "Others" category.'); return; }
    category = custom;
  }
  if (!date || amount <= 0){ alert('Please enter a date and an amount greater than zero.'); return; }
  if (date < DATA_START){ alert(`Books start on ${formatDate(DATA_START)}. Please choose a date on or after that.`); return; }
  if (!description){ alert('Please write a Description (what was this expense for?).'); document.getElementById('exp_description').focus(); return; }
  if (!costFund){ alert('Please choose a Cost Fund (NidusTime / NidusJob / NidusLab / Others).'); return; }
  if (paidBy === 'EMPLOYEE' && !employee){ alert('Please select which employee paid.'); return; }

  const editingId = document.getElementById('exp_editing_id').value;
  const accountCode = CATEGORY_ACCOUNT[category] || '5150'; // ledger account is picked automatically from the category
  const fields = { date, category, accountCode, accountLabel:null, description, amount, paidBy, paymentMethod,
    employee: paidBy === 'EMPLOYEE' ? employee : null, notes, costFund, ...photoFields() };

  if (!canWrite()){
    if (editingId){
      const e = data.mine.find(x => x.id === editingId); if (!e) return;
      if ((e.payments || []).length){ alert('Part of this is already paid back to you. Ask an admin to change it.'); return; }
      const wasApproved = e.status === 'APPROVED'; const wasRejected = e.status === 'REJECTED';
      Object.assign(e, fields, { paidBy:'EMPLOYEE', employee:me.name, status:'PENDING', approvedByName:'', rejectNote:'', rejectedByName:'' });
      saveData(); closeModal('expenseModal'); toast(wasApproved || wasRejected ? 'Changes sent. It needs approval again.' : 'Request updated.'); render(); return;
    }
    data.mine.push({ id:uid(), createdAt:Date.now(), payments:[], status:'PENDING', ...fields, paidBy:'EMPLOYEE', employee:me.name });
    saveData(); closeModal('expenseModal'); toast('Request sent to admin.'); render(); return;
  }
  if (editingId){
    const e = allExp(data).find(x => x.id === editingId);
    if (!e) return;
    let payments = e.payments || [];
    const kindNeeded = paidBy === 'EMPLOYEE' ? 'REIMBURSE' : null;
    const sameParty = paidBy !== e.paidBy ? false : paidBy === 'EMPLOYEE' ? employee === e.employee : true;
    if (payments.length && (!kindNeeded || !sameParty || payments.some(p => p.kind !== kindNeeded))){
      if (!confirm(`This expense already has ${formatBDT(paidSum(e))} paid back (${payments.length} payment(s)). Changing "Paid By" will delete those payment records and put that money back into Cash in Hand. Continue?`)) return;
      payments = [];
    }
    const paid = sumBy(payments, p => p.amount);
    if (amount < paid){ alert(`Amount cannot be less than what has already been paid back (${formatBDT(paid)}). Delete a payment from the expense details first.`); return; }
    if (payments.some(p => p.date < date)){ alert('Some payments are dated before the new expense date. Please check the date.'); return; }
    // Cash needed by this edit = new company-paid amount − old company-paid amount − payments being undone
    const freed = (e.paidBy === 'COMPANY' ? num(e.amount) : 0) + (payments.length ? 0 : paidSum(e));
    const extra = round2((paidBy === 'COMPANY' ? amount : 0) - freed);
    if (extra > 0 && !checkCashOrBlock(extra)) return;
    Object.assign(e, fields, { payments });
  } else {
    const avail = Math.max(0, round2(cashBalance()));
    if (paidBy === 'COMPANY' && amount > avail){
      const who = (document.getElementById('exp_split_person') || {}).value;
      if (!who){ alert(`Cash in Hand is only ${formatBDT(avail)}. Pick who paid the remaining ${formatBDT(round2(amount - avail))}.`); return; }
      const rest = round2(amount - avail);
      const tag = `Split: ${formatBDT(avail)} company + ${formatBDT(rest)} paid by ${who}`;
      const note = n => (n ? n + '\n' : '') + tag;
      if (avail > 0) data.expenses.push({ id:uid(), createdAt:Date.now(), payments:[], status:'APPROVED', ...fields, amount:avail, notes:note(fields.notes) });
      data.expenses.push({ id:uid(), createdAt:Date.now() + 1, payments:[], status:'APPROVED', ...fields, ...(avail > 0 ? { photoFile:null, photoPath:null, photoName:null, photoMime:null, photo:null, files:[], _filesNew:[] } : {}),
        amount:rest, paidBy:'EMPLOYEE', employee:who, notes:note(fields.notes) });
      toast(`Saved: ${formatBDT(avail)} from company, ${formatBDT(rest)} owed to ${who}.`);
    } else data.expenses.push({ id:uid(), createdAt:Date.now(), payments:[], status:'APPROVED', ...fields });
  }
  saveData();
  closeModal('expenseModal');
  render();
}
function deleteExpense(id){
  const e = data.expenses.find(x => x.id === id);
  if (!e) return;
  const paid = paidSum(e);
  const warn = paid > 0 ? `\n\n${formatBDT(paid)} has already been paid against it — those payment records will be deleted too and the money goes back to Cash in Hand.` : '';
  if (!confirm(`Delete this expense — "${e.description || e.category}" (${formatBDT(e.amount)})? This cannot be undone.${warn}`)) return;
  data.expenses = data.expenses.filter(x => x.id !== id);
  saveData(); closeModal('detailModal'); render();
}

/* ---------------------------------------------------------
   Add Money (fund received / returned)
   --------------------------------------------------------- */
function employeesWithDue(){
  const map = {};
  data.expenses.forEach(e => { const d = employeeDue(e); if (d > 0) map[employeeName(e)] = round2((map[employeeName(e)]||0) + d); });
  return map;
}
function openFundModal(){
  document.querySelector('input[name="fund_type"][value="IN"]').checked = true;
  const dateEl = document.getElementById('fund_date');
  dateEl.min = DATA_START; dateEl.value = todayStr() < DATA_START ? DATA_START : todayStr();
  document.getElementById('fund_amount').value = '';
  document.getElementById('fund_description').value = 'Company';
  document.getElementById('fund_method').innerHTML = methodOptions('CASH');
  const dues = employeesWithDue();
  const names = Object.keys(dues);
  document.getElementById('fund_settle').checked = false;
  document.getElementById('fund_settle_employee').innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)} — due ${formatBDT(dues[n])}</option>`).join('');
  document.getElementById('fund_settle_box').classList.toggle('hidden', !names.length);
  document.getElementById('fund_settle_amount').value = '';
  updateFundPreview();
  openModal('fundModal');
}
function onFundSettleEmployee(){
  const dues = employeesWithDue();
  const emp = document.getElementById('fund_settle_employee').value;
  const amount = num(document.getElementById('fund_amount').value);
  document.getElementById('fund_settle_amount').value = round2(amount > 0 ? Math.min(dues[emp]||0, amount) : (dues[emp]||0));
  updateFundPreview();
}
function updateFundPreview(){
  const type = document.querySelector('input[name="fund_type"]:checked').value;
  const amount = num(document.getElementById('fund_amount').value);
  const box = document.getElementById('fund_preview');
  const hasDues = Object.keys(employeesWithDue()).length > 0;
  document.getElementById('fund_settle_box').classList.toggle('hidden', type !== 'IN' || !hasDues);
  const settle = type === 'IN' && hasDues && document.getElementById('fund_settle').checked;
  document.getElementById('fund_settle_fields').classList.toggle('hidden', !settle);
  if (settle && !document.getElementById('fund_settle_amount').value) onFundSettleEmployee();
  const settleAmt = settle ? num(document.getElementById('fund_settle_amount').value) : 0;
  const cashNow = cashBalance();
  if (amount <= 0){ box.innerHTML = `<span class="muted">Current Cash in Hand: <b>${formatBDT(cashNow)}</b></span>`; return; }
  const after = round2(cashNow + (type === 'IN' ? amount : -amount) - settleAmt);
  box.innerHTML = `
    <div><b>Effect on Cash in Hand:</b></div>
    <div>Now: ${formatBDT(cashNow)}</div>
    <div>${type==='IN'?'+ Fund received':'− Fund returned'}: <b>${formatBDT(amount)}</b></div>
    ${settle ? `<div>− Reimbursed to ${esc(document.getElementById('fund_settle_employee').value)}: <b>${formatBDT(settleAmt)}</b></div>` : ''}
    <div style="margin-top:4px;">After: <b class="${after<0?'red':'green'}">${formatBDT(after)}</b></div>`;
}
function saveFund(){
  const type = document.querySelector('input[name="fund_type"]:checked').value;
  const date = document.getElementById('fund_date').value;
  const amount = round2(num(document.getElementById('fund_amount').value));
  const description = document.getElementById('fund_description').value.trim();
  const method = document.getElementById('fund_method').value;
  if (!date || amount <= 0){ alert('Please enter a date and an amount greater than zero.'); return; }
  if (date < DATA_START){ alert(`Books start on ${formatDate(DATA_START)}.`); return; }
  const settle = type === 'IN' && !document.getElementById('fund_settle_box').classList.contains('hidden') && document.getElementById('fund_settle').checked;
  let settleAmt = 0, emp = '';
  if (settle){
    emp = document.getElementById('fund_settle_employee').value;
    settleAmt = round2(num(document.getElementById('fund_settle_amount').value));
    const due = employeesWithDue()[emp] || 0;
    const eligible = sumBy(data.expenses.filter(e => e.paidBy==='EMPLOYEE' && employeeName(e)===emp && e.date <= date), e => employeeDue(e));
    if (settleAmt <= 0 || settleAmt > due){ alert(`Settle amount must be between ৳0 and ${formatBDT(due)}.`); return; }
    if (settleAmt > eligible){ alert(`Only ${formatBDT(eligible)} of ${emp}'s expenses are dated on or before ${formatDate(date)}.`); return; }
  }
  if (type === 'OUT' && !confirmCash(amount, date)) return;
  data.funds.push({ id:uid(), date, type, description, amount, method, createdAt:Date.now() });
  if (settle) allocatePayments(empDueList(emp, date), settleAmt, { date, method, note:'Settled from fund received', kind:'REIMBURSE' });
  saveData(); closeModal('fundModal'); render();
}
function deleteFund(id){
  const f = data.funds.find(x => x.id === id);
  if (!f) return;
  if (!confirm(`Delete this fund entry (${formatBDT(f.amount)} on ${formatDate(f.date)})? Cash in Hand will be recalculated.\n\nNote: reimbursements recorded with it are NOT deleted — remove them from the expense details if needed.`)) return;
  data.funds = data.funds.filter(x => x.id !== id);
  saveData(); render();
}

/* ---------------------------------------------------------
   Payments — reimbursement to employee
   Modes: EXPENSE (one expense), EMPLOYEE (all dues of one employee, oldest first)
   --------------------------------------------------------- */
let paymentCtx = null;
function empDueList(name, onOrBefore = END){ return data.expenses.filter(e => e.paidBy==='EMPLOYEE' && employeeName(e)===name && employeeDue(e) > 0 && e.date <= onOrBefore).sort(byDateAsc); }
function paymentTargets(dateLimit = END){
  if (!paymentCtx) return [];
  if (paymentCtx.mode === 'EXPENSE'){ const e = data.expenses.find(x => x.id === paymentCtx.ref); return e && e.date <= dateLimit && dueOf(e) > 0 ? [e] : []; }
  return empDueList(paymentCtx.ref, dateLimit);
}
function allocatePayments(list, amount, { date, method, note, kind, files }){
  let left = round2(amount);
  for (const e of list){
    if (left <= 0) break;
    const due = dueOf(e);
    if (due <= 0) continue;
    const pay = round2(Math.min(due, left));
    e.payments = e.payments || [];
    e.payments.push({ id:uid(), kind, date, amount:pay, method, note:note || '', attachments:[], _files:(files || []).slice(), createdAt:Date.now() });
    left = round2(left - pay);
  }
  return left;
}
function openPaymentModal(mode, ref){
  paymentCtx = { mode, ref };
  const pf = document.getElementById('payment_files'); if (pf) pf.value = '';
  const all = paymentTargets();
  if (!all.length){ alert('Nothing is due.'); return; }
  paymentCtx.kind = 'REIMBURSE';
  const due = sumBy(all, e => dueOf(e));
  const who = employeeName(all[0]);
  document.getElementById('paymentModalTitle').textContent = `Reimburse ${who}`;
  document.getElementById('paymentSaveBtn').textContent = 'Record Reimbursement';
  document.getElementById('payment_summary').innerHTML = `
    ${mode === 'EXPENSE' ? `<div><b>${esc(all[0].description || all[0].category)}</b> · ${formatDate(all[0].date)}</div>
      <div>Paid by employee: ${formatBDT(all[0].amount)} · Already paid back: ${formatBDT(paidSum(all[0]))}</div>`
      : `<div>${all.length} unpaid expense(s) — oldest is paid first.</div>`}
    <div>Outstanding: <b>${formatBDT(due)}</b></div>`;
  const dateEl = document.getElementById('payment_date');
  const minDate = all[0].date > DATA_START ? all[0].date : DATA_START;
  dateEl.min = minDate;
  dateEl.value = todayStr() < minDate ? minDate : todayStr();
  document.getElementById('payment_amount').value = due;
  document.getElementById('payment_method').innerHTML = methodOptions('CASH');
  document.getElementById('payment_note').value = '';
  updatePaymentPreview();
  openModal('paymentModal');
}
function updatePaymentPreview(){
  const amount = num(document.getElementById('payment_amount').value);
  const date = document.getElementById('payment_date').value || todayStr();
  const due = sumBy(paymentTargets(date), e => dueOf(e));
  const cashNow = cashBalance();
  const after = round2(cashNow - amount);
  document.getElementById('payment_preview').innerHTML = amount > 0 ? `<div class="calc-box">
    <div>Cash in Hand: ${formatBDT(cashNow)} → <b class="${after<0?'red':''}">${formatBDT(after)}</b></div>
    <div>Employee Payable: ${formatBDT(due)} → <b>${formatBDT(Math.max(due-amount,0))}</b></div>
    ${amount > due ? `<div class="warn-box">Amount is more than what is due (${formatBDT(due)}) for expenses dated on or before ${formatDate(date)}.</div>` : ''}
    ${after < 0 ? `<div class="warn-box">Not enough cash in hand — add money first.</div>` : ''}
  </div>` : '';
}
function savePayment(){
  const date = document.getElementById('payment_date').value;
  const amount = round2(num(document.getElementById('payment_amount').value));
  const method = document.getElementById('payment_method').value;
  const note = document.getElementById('payment_note').value.trim();
  const list = paymentTargets(date);
  const due = sumBy(list, e => dueOf(e));
  if (!date){ alert('Please choose a payment date.'); return; }
  if (amount <= 0 || amount > due){ alert(`Amount must be greater than 0 and not more than ${formatBDT(due)} (due for expenses dated on or before ${formatDate(date)}).`); return; }
  const files = [...((document.getElementById('payment_files') || {}).files || [])];
  if (files.some(f => f.size > 10 * 1024 * 1024)){ alert('Each file must be under 10 MB.'); return; }
  if (!confirmCash(amount, date)) return;
  allocatePayments(list, amount, { date, method, note, kind:paymentCtx.kind, files });
  saveData(); closeModal('paymentModal');
  if (document.getElementById('detailModal').classList.contains('open') && paymentCtx.mode === 'EXPENSE') showExpenseDetail(paymentCtx.ref);
  render();
}
function deletePayment(expenseId, paymentId){
  const e = data.expenses.find(x => x.id === expenseId);
  if (!e) return;
  const p = (e.payments||[]).find(x => x.id === paymentId);
  if (!p || !confirm(`Delete this payment of ${formatBDT(p.amount)} on ${formatDate(p.date)}? The amount goes back to outstanding and back into Cash in Hand.`)) return;
  e.payments = e.payments.filter(x => x.id !== paymentId);
  saveData(); showExpenseDetail(expenseId); render();
}

/* ---------------------------------------------------------
   Expense detail
   --------------------------------------------------------- */
function showExpenseDetail(id){
  const e = data.expenses.find(x => x.id === id);
  if (!e) return;
  const st = expStatus(e); const due = dueOf(e);
  const isImg = !!e.photo && isImageFile(e);
  document.getElementById('detailContent').innerHTML = `
    <h2 style="margin-bottom:2px;">${esc(e.description || e.category)}</h2>
    <p class="subtitle">${esc(e.category)} · ${formatDate(e.date)} · <span class="badge-status ${st.cls}">${st.label}</span></p>
    <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin:14px 0;">
      ${kpiCard({ label:'Amount', value:e.amount })}
      ${kpiCard({ label:'Company Paid', value:expCompany(e) })}
      ${kpiCard({ label:'Employee Paid', value:expEmployee(e) })}
      ${e.paidBy!=='COMPANY' ? kpiCard({ label:'Reimbursed', value:paidSum(e), cls:'positive' }) : ''}
      ${e.paidBy!=='COMPANY' ? kpiCard({ label:'Outstanding', value:due, cls:'warning' }) : ''}
    </div>
    <div class="row" style="margin-bottom:14px;">
      ${due>0&&canWrite()?`<button class="btn sm" onclick="openPaymentModal('EXPENSE', '${e.id}')">Reimburse</button>`:''}
      ${canWrite()?`<button class="btn sm outline" onclick="openEditExpense('${e.id}')">Edit</button>`:''}
      ${canWrite()?`<button class="btn sm danger" onclick="deleteExpense('${e.id}')">Delete</button>`:''}
    </div>
    ${allFilesOf(e).length ? `<div class="card"><h3>Receipts / Files (${allFilesOf(e).length})</h3>${fileViewerHtml(allFilesOf(e))}</div>` : ''}
    <div class="card">
      <h3>Details</h3>
      <div style="font-size:13px;line-height:1.9;">
        <div><span class="muted">Paid By:</span> <b>${esc(paidByName(e))}</b> ${e.paidBy==='EMPLOYEE'?'(own pocket)':'(company account)'}</div>
        <div><span class="muted">Payment Method:</span> ${METHODS[e.paymentMethod]||esc(e.paymentMethod)}</div>
        ${e.costFund ? `<div><span class="muted">Cost Fund:</span> ${esc(e.costFund)}</div>` : ''}
        ${e.approvedByName ? `<div><span class="muted">Approved by:</span> <b>${esc(e.approvedByName)}</b>${e.approvedAt ? ' · ' + new Date(e.approvedAt).toLocaleString('en-GB') : ''}</div>` : ''}
        ${e.notes ? `<div><span class="muted">Notes:</span> ${esc(e.notes)}</div>` : ''}
      </div>
    </div>
    ${(e.payments||[]).length ? `<div class="card">
      <h3>Reimbursement Payments</h3>
      <table><thead><tr><th>Date</th><th>Method</th><th>Note</th><th class="num">Amount</th><th></th></tr></thead><tbody>
      ${[...e.payments].sort(byDateAsc).map(p => `<tr><td>${formatDate(p.date)}</td><td>${METHODS[p.method]||esc(p.method)}</td><td>${esc(p.note||'—')}${(p.attachments||[]).length ? `<div style="font-size:12px;margin-top:3px;">${payAttachLinks(p)}</div>` : ''}</td><td class="num green">${formatBDT(p.amount)}</td>
        <td>${canWrite()?`<button class="btn sm danger" onclick="deletePayment('${e.id}','${p.id}')">Delete</button>`:''}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
    <div class="card">
      <h3>Journal Entries (Double-Entry)</h3>
      <table class="journal-table">
        <thead><tr><th>Date</th><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead>
        <tbody>${journalFor(e).map(j => `
          <tr><td colspan="4" class="muted" style="font-size:11px;padding-bottom:2px;">${formatDate(j.date)} · ${j.memo}</td></tr>
          ${j.lines.map(l => `<tr><td></td><td>${l.cr?'&nbsp;&nbsp;&nbsp;&nbsp;':''}${l.acc} · ${esc(accountLabelFor(e, l.acc))}</td><td class="num">${l.dr?formatBDT(l.dr):''}</td><td class="num">${l.cr?formatBDT(l.cr):''}</td></tr>`).join('')}`).join('')}
        </tbody>
      </table>
    </div>`;
  openModal('detailModal');
}

/* ---------------------------------------------------------
   Financial Summary — Month-wise or Custom Date Range.
   The same report body is used on screen, in the HTML download
   and in the PDF, so all three always show identical numbers.
   --------------------------------------------------------- */
let summaryState = { mode:'month', ym:null, from:'', to:'', kind:'books' };

function summaryRange(){
  if (summaryState.mode === 'range' && summaryState.from && summaryState.to){
    return { from:summaryState.from, to:summaryState.to, label:`${formatDate(summaryState.from)} to ${formatDate(summaryState.to)}` };
  }
  const ym = summaryState.ym || period.ym;
  return periodRange({ ym });
}
function renderSummary(){
  const months = availableMonths();
  const ym = summaryState.ym || period.ym;
  const pr = summaryRange();
  const r = summaryState.kind === 'wallet' ? walletReport(pr) : filterReport(computePeriod(pr.from, pr.to, pr.label));
  return `
    <h1>Financial Summary</h1>
    <p class="subtitle">Pick a month or a custom date range. Every card and table row below is clickable — the same links work in the downloaded PDF.</p>
    <div class="card noprint">
      ${summaryKindBar()}
      <div class="row" style="margin-bottom:14px;gap:18px;">
        <label class="check-line"><input type="radio" name="summary_mode" value="month" ${summaryState.mode==='month'?'checked':''} onchange="summaryState.mode='month';render()"> Month Wise</label>
        <label class="check-line"><input type="radio" name="summary_mode" value="range" ${summaryState.mode==='range'?'checked':''} onchange="summaryState.mode='range';render()"> Custom Date Range</label>
      </div>
      ${summaryState.mode==='month' ? `
        <div class="field" style="max-width:280px;"><label>Month</label>
          <select id="summary_month" onchange="summaryState.ym=this.value;render()">
            ${months.map(m => `<option value="${m}" ${m===ym?'selected':''}>${monthLabel(m)}</option>`).join('')}
            <option value="ALL" ${ym==='ALL'?'selected':''}>All Months</option>
          </select></div>` : `
        <div class="field-row" style="max-width:520px;">
          <div class="field"><label>From Date</label><input type="date" id="summary_from" min="${DATA_START}" value="${summaryState.from}"></div>
          <div class="field"><label>To Date</label><input type="date" id="summary_to" min="${DATA_START}" value="${summaryState.to}"></div>
        </div>
        <button class="btn" onclick="applySummaryRange()">Generate Summary</button>`}
      ${summaryFilterBar(r)}
    </div>
    ${summaryState.mode==='range' && !(summaryState.from && summaryState.to) ? '' : `
    <div class="card" style="border-color:var(--purple);">
      <div class="row noprint" style="justify-content:space-between;margin-bottom:6px;">
        <h3 style="margin:0;">Report — ${esc(pr.label)}${r.filterNote ? ' · ' + esc(r.filterNote) : ''}</h3>
        <div class="row">
          <button class="btn sm" onclick="downloadSummaryPdf()">⬇ Download PDF</button>
          <button class="btn sm outline" onclick="downloadSummaryHtml()">⬇ Download HTML</button>
        </div>
      </div>
      <div class="rpt">${r.isWallet ? walletReportBody(r) : reportBody(r)}</div>
    </div>`}`;
}
function applySummaryRange(){
  const from = document.getElementById('summary_from').value;
  const to = document.getElementById('summary_to').value;
  if (!from || !to){ alert('Please select both a From and To date.'); return; }
  if (to < from){ alert('"To" date must be on or after the "From" date.'); return; }
  summaryState.from = from < DATA_START ? DATA_START : from; summaryState.to = to;
  render();
}

function reportBody(r){
  const B = n => formatBDT(n);
  const K = [
    { l:'Opening Cash', v:r.openingCash, s:'Cash in hand at start', c:'info', t:'sec-cash' },
    { l:'Funds Received', v:r.fundsIn, s:'Money received from company', c:'pos', t:'sec-cash' },
    { l:'Total Expenses', v:r.totalExpenses, s:`${r.expenses.length} expense(s)`, c:'neg', t:'sec-category' },
    { l:'Company Paid', v:r.companyPaid, s:'Paid from company fund', c:'', t:'sec-register' },
    { l:'Employee Paid', v:r.employeePaid, s:'Paid from own pocket', c:'', t:'sec-employee' },
    { l:'Total Reimbursed', v:r.reimbursed, s:'Paid back to employees', c:'pos', t:'sec-employee' },
    ...(r.fundsOut ? [{ l:'Funds Returned', v:r.fundsOut, s:'Cash returned / withdrawn', c:'', t:'sec-cash' }] : []),
    { l:'Closing Cash', v:r.closingCash, s:'Cash in hand at end', c: r.closingCash<0?'neg':'pos', t:'sec-cash' },
    { l:'Employee Payable', v:r.employeeOutstanding, s:'Employee outstanding at end', c:'warn', t:'sec-employee' },
  ];
  const back = `<a class="back" href="#sec-exec">↑ Back to Executive Summary</a>`;
  const statusTxt = e => { const d = dueOf(e, r.to); return d > 0 ? `<span class="am">${paidSum(e, r.to) > 0 ? 'Partial' : 'Reimb. due'} ${B(d)}</span>` : `<span class="g">${e.paidBy==='COMPANY'?'Paid':'Reimbursed'}</span>`; };
  const paidByTxt = e => e.paidBy === 'EMPLOYEE' ? `${esc(employeeName(e))} (own pocket)` : `${esc(paidByName(e))} (company account)`;
  const catId = i => `cat-${i}`;

  return `
    <div class="rpt-head">
      <img src="${REPORT_LOGO}" alt="NidusLab" style="width:46px;height:46px;">
      <div><div class="rpt-title"><span style="color:#0A0A0A;">Nidus</span><span style="color:#2D4A8F;">Lab</span> — Financial Summary</div>
      <div class="meta">Report Period: <b>${esc(r.label)}</b> (${formatDate(r.from)} – ${r.to===END?'today':formatDate(r.to)}) · Generated: ${new Date().toLocaleString('en-GB')}</div></div>
    </div>

    <section id="sec-exec" style="padding-top:12px;">
      <h2>1. Executive Summary <span class="hint-click">— click a card to jump to its details</span></h2>
      <div class="kpis">
        ${K.map(k => `<a class="k ${k.c}" href="#${k.t}"><div class="l">${k.l}</div><div class="v">${B(k.v)}</div><div class="s">${k.s}</div><div class="c">View details ▸</div></a>`).join('')}
      </div>
      <div class="toc"><b style="margin-right:10px;">Contents:</b>
        <a href="#sec-split">Product &amp; Person</a>
        <a href="#sec-cash">2. Cash Flow &amp; Cash Book</a>
        <a href="#sec-category">3. Expenses by Category</a>
        <a href="#sec-register">4. Expense Register</a>
        <a href="#sec-employee">5. Employee Reimbursements</a>
        <a href="#sec-glossary">6. Terms Used</a>
      </div>
    </section>

    ${reportSplitHtml(r, B)}

    <section id="sec-cash">
      <h2>2. Cash Flow Statement &amp; Cash Book</h2>
      <div class="tw"><table><tbody>
        <tr><td>Opening Cash Balance</td><td class="r">${B(r.openingCash)}</td></tr>
        <tr><td>Add: Funds Received from Company</td><td class="r g">+ ${B(r.fundsIn)}</td></tr>
        <tr><td>Less: Company-paid Expenses</td><td class="r rd">− ${B(r.companyPaid)}</td></tr>
        <tr><td>Less: Reimbursements Paid to Employees</td><td class="r rd">− ${B(r.reimbursed)}</td></tr>
        <tr><td>Less: Funds Returned / Withdrawn</td><td class="r rd">− ${B(r.fundsOut)}</td></tr>
        <tr class="tot"><td>Closing Cash Balance (Cash in Hand)</td><td class="r">${B(r.closingCash)}</td></tr>
      </tbody></table></div>
      <h3>Cash Book — every cash movement</h3>
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Description</th><th class="r">Cash In</th><th class="r">Cash Out</th><th class="r">Balance</th></tr></thead>
        <tbody>
          <tr><td>${formatDate(r.from)}</td><td class="mut">Opening balance</td><td></td><td></td><td class="r"><b>${B(r.openingCash)}</b></td></tr>
          ${r.cashRows.map(t => `<tr><td>${formatDate(t.date)}</td><td>${esc(t.desc)}</td><td class="r g">${t.inAmt?B(t.inAmt):''}</td><td class="r rd">${t.outAmt?B(t.outAmt):''}</td><td class="r"><b>${B(t.balance)}</b></td></tr>`).join('')}
          <tr class="tot"><td colspan="2">Closing balance</td><td class="r">${B(r.fundsIn)}</td><td class="r">${B(r.cashOut)}</td><td class="r">${B(r.closingCash)}</td></tr>
        </tbody></table></div>
      ${back}
    </section>

    <section id="sec-category">
      <h2>3. Expenses by Category <span class="hint-click">— click a category to see its expenses</span></h2>
      <div class="tw"><table>
        <thead><tr><th>Category</th><th class="r">#</th><th class="r">Total</th><th class="r">Company Paid</th><th class="r">Employee Paid</th></tr></thead>
        <tbody>${r.byCategory.length ? r.byCategory.map((c,i) => `<tr><td><a class="lnk" href="#${catId(i)}">▸ ${esc(c.name)}</a></td><td class="r">${c.count}</td><td class="r"><b>${B(c.total)}</b></td><td class="r">${B(c.company)}</td><td class="r">${B(c.employee)}</td></tr>`).join('')
          + `<tr class="tot"><td>Total</td><td class="r">${r.expenses.length}</td><td class="r">${B(r.totalExpenses)}</td><td class="r">${B(r.companyPaid)}</td><td class="r">${B(r.employeePaid)}</td></tr>`
          : '<tr><td colspan="5" class="mut">No expenses in this period.</td></tr>'}</tbody></table></div>
      ${back}
    </section>

    <section id="sec-register">
      <h2>4. Expense Register (by Category)</h2>
      ${r.byCategory.length ? r.byCategory.map((c,i) => `
        <h3 id="${catId(i)}">${esc(c.name)} — ${B(c.total)} <a class="back" style="margin:0 0 0 8px;font-weight:600;" href="#sec-category">↑ categories</a></h3>
        <div class="tw"><table>
          <thead><tr><th>Date</th><th>Description</th><th>Paid By</th><th class="r">Amount</th><th>Status</th></tr></thead>
          <tbody>${c.items.map(e => `<tr><td>${formatDate(e.date)}</td>
            <td>${esc(e.description||'—')}${e.notes?`<div class="mut" style="font-size:11px;">${esc(e.notes)}</div>`:''}${e.photo && isImageFile(e) ? `<img class="thumb" src="${e.photo}">` : (e.photo ? `<div class="mut" style="font-size:11px;">📎 ${esc(e.photoName||'attachment')}</div>` : '')}</td>
            <td>${paidByTxt(e)}</td><td class="r"><b>${B(e.amount)}</b></td><td>${statusTxt(e)}</td></tr>`).join('')}</tbody>
        </table></div>`).join('') : '<p class="mut">No expenses in this period.</p>'}
      ${back}
    </section>

    <section id="sec-employee">
      <h2>5. Employee Reimbursements (Employee Payable)</h2>
      <div class="tw"><table>
        <thead><tr><th>Employee</th><th class="r">Opening Due</th><th class="r">Paid (own pocket)</th><th class="r">Reimbursed</th><th class="r">Closing Due</th></tr></thead>
        <tbody>${r.byEmployee.length ? r.byEmployee.map(x => `<tr><td><b>${esc(x.name)}</b></td><td class="r">${B(x.opening)}</td><td class="r">${B(x.paid)}</td><td class="r g">${B(x.reimbursed)}</td><td class="r ${x.closing>0?'am':'g'}">${B(x.closing)}</td></tr>`).join('')
          + `<tr class="tot"><td>Total</td><td class="r">${B(r.openingEmployeeDue)}</td><td class="r">${B(r.employeePaid)}</td><td class="r">${B(r.reimbursed)}</td><td class="r">${B(r.employeeOutstanding)}</td></tr>`
          : '<tr><td colspan="5" class="mut">No employee-paid expenses.</td></tr>'}</tbody></table></div>
      <h3>Reimbursement payments in this period</h3>
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Employee</th><th>Against Expense</th><th>Method</th><th class="r">Amount</th></tr></thead>
        <tbody>${r.reimbList.length ? r.reimbList.map(p => `<tr><td>${formatDate(p.date)}</td><td>${esc(employeeName(p.expense))}</td><td>${esc(p.expense.description||p.expense.category)} <span class="mut">(${formatDate(p.expense.date)})</span></td><td>${METHODS[p.method]||esc(p.method)}</td><td class="r g">${B(p.amount)}</td></tr>`).join('') : '<tr><td colspan="5" class="mut">No reimbursements paid in this period.</td></tr>'}</tbody></table></div>
      ${back}
    </section>

    <section id="sec-glossary">
      <h2>6. Terms Used</h2>
      <dl class="gl">
        <dt>Cash in Hand (Funds in Hand)</dt><dd>Company money currently held = Funds Received − Company-paid Expenses − Reimbursements − Funds Returned.</dd>
        <dt>Total Expenses</dt><dd>All expenses dated in the period, no matter who paid (Company Paid + Employee Paid).</dd>
        <dt>Company Paid</dt><dd>Expenses paid directly from the company fund; they reduce Cash in Hand immediately.</dd>
        <dt>Employee Paid</dt><dd>Expenses an employee paid from their own pocket; recorded as Employee Payable until reimbursed.</dd>
        <dt>Total Reimbursed</dt><dd>Money paid back to employees from the company fund during the period.</dd>
        <dt>Employee Payable (Employee Outstanding)</dt><dd>Amount the company still owes employees at the end of the period (carried forward).</dd>
      </dl>
      ${back}
    </section>
    <div class="foot">NidusLab Finance &amp; Accounting · Prepared By: __________ &nbsp;&nbsp; Approved By: __________</div>`;
}

function buildReportDocument(r){
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>NidusLab Financial Summary — ${esc(r.label)}</title>
  <style>
    html{scroll-behavior:smooth;}
    body{font-family:'Segoe UI',Arial,Helvetica,sans-serif;max-width:860px;margin:24px auto;padding:0 18px;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
    @page{size:A4;margin:12mm;}
    @media print{ body{margin:0;max-width:none;padding:0;} .rpt section{padding-top:14px;} }
    ${REPORT_CSS}
  </style></head><body><div class="rpt">${r.isWallet ? walletReportBody(r) : reportBody(r)}</div></body></html>`;
}
function reportFileName(r){ return `NidusLab-${r.isWallet ? 'Advance-Wallet' : 'Financial'}-Summary-${r.label.replace(/[^a-z0-9]+/gi,'_')}`; }
function currentSummaryReport(){ const pr = summaryRange(); return summaryState.kind === 'wallet' ? walletReport(pr) : filterReport(computePeriod(pr.from, pr.to, pr.label)); }

async function downloadSummaryHtml(rr){
  const r = (rr && rr.label) ? rr : currentSummaryReport();
  let html = buildReportDocument(r);
  const urls = [...new Set([...html.matchAll(/<img class="thumb" src="(https?:[^"]+)"/g)].map(m => m[1]))];
  for (const u of urls){ try { html = html.split(u).join(await toDataUri(u)); } catch (e){} }
  const blob = new Blob([html], { type:'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = reportFileName(r) + '.html';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** PDF: renders the report in a hidden frame and opens the print dialog → choose "Save as PDF".
 *  Chrome / Edge keep the internal links, so every card and category stays clickable in the PDF. */
function downloadSummaryPdf(rr){
  const r = (rr && rr.label) ? rr : currentSummaryReport();
  const old = document.getElementById('pdfFrame'); if (old) old.remove();
  const iframe = document.createElement('iframe');
  iframe.id = 'pdfFrame';
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open(); doc.write(buildReportDocument(r)); doc.close();
  const prevTitle = document.title;
  const go = () => {
    document.title = reportFileName(r); // used as the default PDF file name
    try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } finally { setTimeout(() => { document.title = prevTitle; }, 1500); }
  };
  const imgs = [...doc.images];
  Promise.all(imgs.map(img => img.complete ? null : new Promise(res => { img.onload = img.onerror = res; }))).then(() => setTimeout(go, 150));
}

/* ---------------------------------------------------------
   Responsive topbar + bootstrap
   --------------------------------------------------------- */
function handleResize(){
  const isMobile = window.innerWidth <= 800;
  document.getElementById('mobileTopbar').style.display = isMobile ? 'flex' : 'none';
  document.getElementById('desktopTopbar').style.display = isMobile ? 'none' : 'flex';
}
window.addEventListener('resize', handleResize);
handleResize();

boot();

/* =========================================================
   Supabase client, auth, data layer (diff-sync), realtime
   ========================================================= */
const CFG = window.NIDUS_CONFIG;
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
const EMAIL_DOMAIN = CFG.emailDomain || 'niduslab-finance.app';
const BUCKET = 'fin-receipts';
let me = null;          // { id, username, name, role, email }
let data = null;        // { employees:[], expenses:[], funds:[] }  (same shape the accounting engine expects)
let pendingCount = 0;
let animNext = true;    // play entrance animation on next render

const canWrite = () => !!me && ['SUPER_ADMIN','ADMIN','FINANCE'].includes(me.role);
const isAdmin = () => !!me && (me.role === 'ADMIN' || me.role === 'SUPER_ADMIN');
const isSuper = () => !!me && me.role === 'SUPER_ADMIN';
const isTopRole = r => r === 'ADMIN' || r === 'SUPER_ADMIN';
const ROLE_LABEL = { SUPER_ADMIN:'Super Admin', ADMIN:'Admin', FINANCE:'Finance', EMPLOYEE:'Employee', PENDING:'Pending approval' };
// Finance-only login for an email that already belongs to another NidusLab app on the shared Supabase project.
function aliasEmail(real){ return 'em+' + String(real).trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') + '@' + EMAIL_DOMAIN; }
function usernameToEmail(u){ u = String(u || '').trim().toLowerCase(); return u.includes('@') ? u : `${u}@${EMAIL_DOMAIN}`; }
const $ = id => document.getElementById(id);

/* ---------- Toast / loader / sync indicator ---------- */
function toast(msg, type = 'ok', ms = 3400){
  const box = $('toasts'); if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 350); }, ms);
}
function setLoader(on, msg){
  const l = $('loader'); if (!l) return;
  l.classList.toggle('hidden', !on);
  if (msg) $('loaderMsg').textContent = msg;
}
function setSync(state){
  const el = $('syncState'); if (!el) return;
  const map = { live:['Live sync','ok'], saving:['Saving…','busy'], offline:['Offline','off'], error:['Sync error','err'] };
  const [txt, cls] = map[state] || map.live;
  el.className = 'sync ' + cls; el.querySelector('.sync-txt').textContent = txt;
}
function setBusy(btn, busy, label){
  if (!btn) return;
  if (busy){ btn.dataset.label = btn.textContent; btn.disabled = true; btn.classList.add('busy'); if (label) btn.textContent = label; }
  else { btn.disabled = false; btn.classList.remove('busy'); if (btn.dataset.label) btn.textContent = btn.dataset.label; }
}

/* ---------- Screens ---------- */
function showScreen(which){
  $('authScreen').style.display = which === 'auth' ? 'flex' : 'none';
  $('pendingScreen').style.display = which === 'pending' ? 'flex' : 'none';
  $('appRoot').classList.toggle('hidden', which !== 'app');
}
function showAuthForm(which){
  $('loginFormBox').classList.toggle('hidden', which !== 'login');
  $('signupFormBox').classList.toggle('hidden', which !== 'signup');
  $('login_error').textContent = ''; $('signup_error').textContent = '';
}

/* ---------- Auth ---------- */
async function handleLogin(){
  const uname = $('login_username').value.trim().toLowerCase();
  const password = $('login_password').value;
  const err = $('login_error'); err.textContent = '';
  if (!uname || !password){ err.textContent = 'Enter your username and password.'; return; }
  const btn = $('loginBtn'); setBusy(btn, true, 'Signing in…');
  let error = null;
  if (uname.includes('@')){
    const r1 = await sb.auth.signInWithPassword({ email: aliasEmail(uname), password });
    if (r1.error){ const r2 = await sb.auth.signInWithPassword({ email: uname.toLowerCase(), password }); error = r2.error; }
  } else {
    error = (await sb.auth.signInWithPassword({ email: usernameToEmail(uname), password })).error;
    if (error){ // account was made with an email: look up its Finance login by username
      const { data: le } = await sb.rpc('fin_login_email', { p_username: uname });
      if (le){ const r3 = await sb.auth.signInWithPassword({ email: le, password }); error = r3.error; }
    }
  }
  setBusy(btn, false);
  if (error){ err.textContent = /invalid login/i.test(error.message) ? 'Invalid username or password.' : error.message; return; }
  await afterLogin();
}
async function handleSignup(){
  const name = $('signup_name').value.trim();
  const raw = $('signup_username').value.trim().toLowerCase();
  const password = $('signup_password').value;
  const confirmPw = $('signup_confirm').value;
  const invite = ($('signup_invite').value || '').trim();
  const err = $('signup_error'); err.textContent = '';
  if (!name || !raw || !password){ err.textContent = 'Please fill in all fields.'; return; }
  let email, username;
  if (raw.includes('@')){
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)){ err.textContent = 'Enter a valid email address.'; return; }
    email = aliasEmail(raw); username = raw.split('@')[0].replace(/[^a-z0-9._-]/g, '').slice(0, 30);
    if (username.length < 3) username = (username + 'user').slice(0, 30);
  } else {
    if (!/^[a-z0-9._-]{3,30}$/.test(raw)){ err.textContent = 'Username: 3–30 characters, letters, numbers, . _ - only.'; return; }
    email = usernameToEmail(raw); username = raw;
  }
  if (password.length < 6){ err.textContent = 'Password must be at least 6 characters.'; return; }
  if (password !== confirmPw){ err.textContent = 'Passwords do not match.'; return; }
  const btn = $('signupBtn'); setBusy(btn, true, 'Creating account…');
  const { data: d, error } = await sb.auth.signUp({
    email, password,
    options: { data: { app: 'niduslab_finance', name, username, invite, real_email: raw.includes('@') ? raw : null } },
  });
  setBusy(btn, false);
  if (error){
    const taken = /already registered|already exists|duplicate|database error/i.test(error.message);
    err.textContent = !taken ? error.message : raw.includes('@') ? 'This email already has a Finance account. Use Sign In.' : 'That username is already taken. Try another.';
    return;
  }
  if (!d.session){ err.textContent = 'Account created, but email confirmation is on. Ask the admin to disable it.'; return; }
  await afterLogin();
}
async function afterLogin(){
  setLoader(true, 'Loading your workspace…');
  try {
    const { data: { user } } = await sb.auth.getUser();
    if (!user){ showScreen('auth'); return; }
    const { data: profRow, error } = await sb.from('fin_profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    let prof2 = profRow;
    if (!prof2){
      await sb.auth.signOut(); showScreen('auth');
      $('login_error').textContent = 'No Finance account for this login. Please Sign Up (your other NidusLab apps are not affected).';
      return;
    }
    const prof_ = prof2;
    const prof = prof_;
    me = { id: prof.id, username: prof.username, name: prof.full_name || prof.username, role: prof.role, email: (user.user_metadata || {}).real_email || user.email, authEmail: user.email, avatarPath: prof.avatar_path || null, avatarUrl: null };
    if (prof.role === 'PENDING'){
      $('pending_name').textContent = me.name; showScreen('pending');
      clearInterval(window._pendPoll); // check every 20 s; open the app as soon as an admin approves
      window._pendPoll = setInterval(async () => {
        const { data: p2 } = await sb.from('fin_profiles').select('role').eq('id', prof.id).maybeSingle();
        if (p2 && p2.role !== 'PENDING'){ clearInterval(window._pendPoll); afterLogin(); }
      }, 20000);
      return;
    }
    clearInterval(window._pendPoll);
    await enterApp();
  } catch (e){
    console.error(e); showScreen('auth');
    $('login_error').textContent = 'Could not load your account: ' + (e.message || e);
  } finally { setLoader(false); }
}
async function handleLogout(){ stopRealtime(); await sb.auth.signOut(); location.reload(); }
async function handleChangePassword(){
  const cur = $('cp_current').value, next = $('cp_new').value, conf = $('cp_confirm').value;
  const err = $('cp_error'); err.style.color = ''; err.textContent = '';
  if (next.length < 6){ err.textContent = 'New password must be at least 6 characters.'; return; }
  if (next !== conf){ err.textContent = 'New passwords do not match.'; return; }
  const { error: e1 } = await sb.auth.signInWithPassword({ email: me.authEmail || me.email, password: cur });
  if (e1){ err.textContent = 'Current password is incorrect.'; return; }
  const { error: e2 } = await sb.auth.updateUser({ password: next });
  if (e2){ err.textContent = e2.message; return; }
  err.style.color = 'var(--green)'; err.textContent = 'Password updated successfully.';
  setTimeout(() => { closeModal('changePasswordModal'); err.style.color = ''; err.textContent = ''; ['cp_current','cp_new','cp_confirm'].forEach(id => $(id).value = ''); }, 900);
}
async function enterApp(){
  showScreen('app');
  $('topbar_name').textContent = me.name;
  $('topbar_role').textContent = me.role === 'SUPER_ADMIN' ? 'Admin' : (ROLE_LABEL[me.role] || me.role);
  $('topbar_avatar').textContent = (me.name || '?').trim().slice(0, 1).toUpperCase();
  $('mobile_avatar').textContent = $('topbar_avatar').textContent;
  await loadAvatar();
  if (!canWrite()) state.currentTab = 'mine';
  setLoader(true, 'Syncing your books…');
  await reloadData(true);
  if (isAdmin()) await refreshPendingBadge();
  startRealtime();
  animNext = true; render();
  const nl = $('navList'); nl.classList.add('intro'); setTimeout(() => nl.classList.remove('intro'), 1600);
  setLoader(false);
}

/* ---------- Data: fetch ---------- */
async function fetchRows(table){
  const out = [], size = 1000;
  for (let from = 0; ; from += size){
    const { data: rows, error } = await sb.from(table).select('*').order('created_at', { ascending: true }).order('id', { ascending: true }).range(from, from + size - 1);
    if (error) throw error;
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}
function buildData(emp, exp, pay, fund, cf){
  const d = { version:3, employees: emp.map(x => x.name).sort((a, b) => a.localeCompare(b)), costFunds:(cf || []).map(x => x.name), expenses:[], requests:[], mine:[], funds:[] };
  const byId = {};
  exp.forEach(r => {
    const e = {
      id:r.id, date:r.date, category:r.category, accountCode: CATEGORY_ACCOUNT[r.category] || r.account_code || '5150', accountLabel:null,
      description:r.description || '', amount:num(r.amount), paidBy:r.paid_by, paymentMethod:r.payment_method || 'CASH',
      employee:r.paid_by === 'EMPLOYEE' ? (r.employee || '') : null, notes:r.notes || '',
      costFund:r.cost_fund || '', status:r.status || 'APPROVED', createdByName:r.created_by_name || '', approvedByName:r.approved_by_name || '', approvedAt:r.approved_at || null, rejectNote:r.reject_note || '', rejectedByName:r.rejected_by_name || '',
      photoPath:r.photo_path || null, photoName:r.photo_name || null, photoMime:r.photo_mime || null, photo:null,
      files:(r.files || []).map(a => ({ path:a.path, name:a.name || null, mime:a.mime || null })),
      createdAt:Date.parse(r.created_at) || 0, payments:[],
    };
    byId[e.id] = e;
    if (!canWrite()) d.mine.push(e);
    else if (e.status === 'REJECTED') return; // rejected requests stay out of the books and the request list
    else if (e.status === 'PENDING') d.requests.push(e);
    else d.expenses.push(e);
  });
  pay.forEach(p => {
    const e = byId[p.expense_id];
    if (e && e.paidBy === 'EMPLOYEE') e.payments.push({ id:p.id, kind:p.kind || 'REIMBURSE', date:p.date, amount:num(p.amount), method:p.method || 'CASH', note:p.note || '', attachments:(p.attachments || []).map(a => ({ path:a.path, name:a.name || null, mime:a.mime || null })), createdAt:Date.parse(p.created_at) || 0 });
  });
  fund.forEach(f => d.funds.push({ id:f.id, date:f.date, type:f.type, description:f.description || '', amount:num(f.amount), method:f.method || 'CASH', createdAt:Date.parse(f.created_at) || 0 }));
  return d;
}
const allExp = d => d.expenses.concat(d.requests || [], d.mine || []);
let members = [];
// Signed-URL cache: the same file keeps the same URL for days, so the browser
// cache serves it instead of downloading it again on every refresh (egress).
const SIGN_TTL = 7 * 24 * 3600, urlCache = new Map();
async function signPaths(paths){
  const now = Date.now(), need = [...new Set(paths.filter(Boolean))].filter(p => { const c = urlCache.get(p); return !c || c.exp < now + 3600e3; });
  for (let i = 0; i < need.length; i += 200){
    const { data: signed } = await sb.storage.from(BUCKET).createSignedUrls(need.slice(i, i + 200), SIGN_TTL);
    (signed || []).forEach(x => { if (x.signedUrl) urlCache.set(x.path, { url:x.signedUrl, exp:now + SIGN_TTL * 1000 }); });
  }
  const m = new Map(); paths.forEach(p => { const c = urlCache.get(p); if (c) m.set(p, c.url); }); return m;
}
async function attachSignedUrls(list){
  const paths = list.filter(e => e.photoPath).map(e => e.photoPath);
  if (!paths.length) return;
  const m = await signPaths(paths);
  list.forEach(e => { if (e.photoPath && m.has(e.photoPath)) e.photo = m.get(e.photoPath); });
}
function isImageFile(e){
  return !!e.photo && (String(e.photoMime || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(e.photoName || e.photoPath || ''));
}
const tcache = {};
async function reloadData(force, only){
  const want = t => force || !only || !(t in tcache) || only.has(t);
  const get = (t, fn) => want(t) ? fn().then(v => (tcache[t] = v)) : Promise.resolve(tcache[t]);
  const [emp, exp, pay, fund, cf, mem, wal] = await Promise.all([
    get('fin_employees', () => fetchRows('fin_employees')), get('fin_expenses', () => fetchRows('fin_expenses')), get('fin_expense_payments', () => fetchRows('fin_expense_payments')),
    get('fin_funds', () => canWrite() ? fetchRows('fin_funds') : Promise.resolve([])), get('fin_cost_funds', () => fetchRows('fin_cost_funds')),
    get('fin_profiles', () => sb.from('fin_profiles').select('id,username,full_name,role').neq('role', 'PENDING')), get('fin_wallet', () => fetchWallet())]);
  members = (mem.data || []).map(m => ({ id:m.id, name:m.full_name || m.username, role:m.role })).sort((a, b) => a.name.localeCompare(b.name));
  const nd = buildData(emp, exp, pay, fund, cf);
  nd.wallet = wal;
  const s = snapshotOf(nd);
  if (!force && data && s.sig === snap.sig) return false;
  if (data && !force){ // keep already-resolved signed URLs / local previews for unchanged photos
    const old = new Map(allExp(data).map(e => [e.id, e]));
    allExp(nd).forEach(e => { const o = old.get(e.id); if (o && o.photoPath === e.photoPath && o.photo) e.photo = o.photo; });
  }
  await attachSignedUrls(allExp(nd).filter(e => !e.photo));
  await attachPaymentUrls(allExp(nd));
  data = nd; snap = s;
  return true;
}

/* ---------- Data: snapshot + diff push ---------- */
let snap = { exp:new Map(), pay:new Map(), fund:new Map(), emp:new Set(), cf:new Set(), sig:'' };
const iso = ms => new Date(ms || Date.now()).toISOString();
function expRow(e){ return { id:e.id, date:e.date, category:e.category, account_code:e.accountCode || '5150', description:e.description || '', amount:round2(num(e.amount)), paid_by:e.paidBy, payment_method:e.paymentMethod || 'CASH', employee:e.paidBy === 'EMPLOYEE' ? (e.employee || null) : null, notes:e.notes || '', cost_fund:e.costFund || '', status:e.status || 'APPROVED', photo_path:e.photoPath || null, photo_name:e.photoName || null, photo_mime:e.photoMime || null, files:(e.files || []).map(a => ({ path:a.path, name:a.name || null, mime:a.mime || null })), created_at:iso(e.createdAt) }; }
function payRow(p, eid){ return { id:p.id, expense_id:eid, kind:p.kind || 'REIMBURSE', date:p.date, amount:round2(num(p.amount)), method:p.method || 'CASH', note:p.note || '', attachments:(p.attachments || []).map(a => ({ path:a.path, name:a.name || null, mime:a.mime || null })), created_at:iso(p.createdAt) }; }
function fundRow(f){ return { id:f.id, date:f.date, type:f.type, description:f.description || '', amount:round2(num(f.amount)), method:f.method || 'CASH', created_at:iso(f.createdAt) }; }
function snapshotOf(d){
  const s = { exp:new Map(), pay:new Map(), fund:new Map(), emp:new Set(d.employees), cf:new Set(d.costFunds || []), sig:'' };
  allExp(d).forEach(e => {
    const r = expRow(e); s.exp.set(e.id, { json:JSON.stringify(r), row:r });
    (e.payments || []).forEach(p => { const pr = payRow(p, e.id); s.pay.set(p.id, { json:JSON.stringify(pr), row:pr }); });
  });
  d.funds.forEach(f => { const r = fundRow(f); s.fund.set(f.id, { json:JSON.stringify(r), row:r }); });
  const parts = [];
  ['exp','pay','fund'].forEach(k => { [...s[k].entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(([id, v]) => parts.push(k + id + v.json)); });
  parts.push('emp' + [...s.emp].sort().join('|'));
  parts.push('cf' + [...s.cf].sort().join('|'));
  parts.push('w' + JSON.stringify((d.wallet || []).map(w => [w.id, w.updatedAt, w.amount, w.type, w.date])));
  s.sig = parts.join('\n');
  return s;
}
let pushChain = Promise.resolve(), pushing = 0, rtPending = false;
function saveData(){
  pushing++; setSync('saving');
  pushChain = pushChain.then(pushChanges).catch(async err => {
    console.error('Sync failed', err);
    setSync('error'); toast('Could not save: ' + (err.message || err) + ' — reloading from server.', 'err', 6000);
    try { await reloadData(true); animNext = false; render(); } catch (e2){ console.error(e2); }
  }).finally(() => { pushing--; if (!pushing){ setSync('live'); if (rtPending){ rtPending = false; scheduleRefresh(false); } } });
}
function chk(res){ if (res && res.error) throw res.error; return res; }
function safeName(n){ return String(n || 'file').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80); }
async function pushChanges(){
  // 1) upload new attachments
  for (const e of allExp(data)){
    if (e.photoFile){
      const f = e.photoFile;
      const path = `${e.id}/${Date.now()}-${safeName(f.name)}`;
      chk(await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }));
      e.photoPath = path; e.photoMime = f.type || null; e.photoName = f.name; delete e.photoFile;
    }
  }
  // 1a) upload extra expense files
  for (const e of allExp(data)){
    if (!e._filesNew || !e._filesNew.length) continue;
    const add = [];
    for (const f of e._filesNew){
      const path = `${e.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName(f.name)}`;
      chk(await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }));
      add.push({ path, name: f.name, mime: f.type || null, url: URL.createObjectURL(f) });
    }
    e.files = (e.files || []).concat(add); delete e._filesNew;
  }
  // 1b) upload files attached to reimbursement payments (one upload per file, shared by split payments)
  const upCache = new Map();
  for (const e of allExp(data)) for (const p of (e.payments || [])){
    if (!p._files || !p._files.length) continue;
    const att = [];
    for (const f of p._files){
      if (!upCache.has(f)){
        const path = `payments/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName(f.name)}`;
        chk(await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }));
        upCache.set(f, { path, name: f.name, mime: f.type || null });
      }
      att.push(upCache.get(f));
    }
    p.attachments = (p.attachments || []).concat(att); delete p._files;
  }
  if (upCache.size) attachPaymentUrls(allExp(data));
  const cur = snapshotOf(data);
  const changed = m => [...cur[m].entries()].filter(([id, v]) => !snap[m].has(id) || snap[m].get(id).json !== v.json).map(([, v]) => v.row);
  const removed = m => [...snap[m].keys()].filter(id => !cur[m].has(id));
  const upE = changed('exp'), upF = changed('fund'), upP = changed('pay');
  const newEmp = [...cur.emp].filter(n => !snap.emp.has(n)), delEmp = [...snap.emp].filter(n => !cur.emp.has(n));
  const delP = removed('pay'), delE = removed('exp'), delF = removed('fund');
  const newCf = [...cur.cf].filter(n => !snap.cf.has(n)), delCf = [...snap.cf].filter(n => !cur.cf.has(n));

  if (upE.length) chk(await sb.from('fin_expenses').upsert(upE, { onConflict:'id' }));
  if (upF.length) chk(await sb.from('fin_funds').upsert(upF, { onConflict:'id' }));
  if (newEmp.length) chk(await sb.from('fin_employees').upsert(newEmp.map(name => ({ name })), { onConflict:'name', ignoreDuplicates:true }));
  if (newCf.length) chk(await sb.from('fin_cost_funds').upsert(newCf.map(name => ({ name })), { onConflict:'name', ignoreDuplicates:true }));
  if (upP.length) chk(await sb.from('fin_expense_payments').upsert(upP, { onConflict:'id' }));
  if (delP.length) chk(await sb.from('fin_expense_payments').delete().in('id', delP));
  if (delE.length) chk(await sb.from('fin_expenses').delete().in('id', delE));
  if (delF.length) chk(await sb.from('fin_funds').delete().in('id', delF));
  if (delCf.length) chk(await sb.from('fin_cost_funds').delete().in('name', delCf));
  if (delEmp.length) chk(await sb.from('fin_employees').delete().in('name', delEmp));

  // 2) clean up replaced / orphaned attachments (best effort)
  const orphan = [];
  snap.exp.forEach((v, id) => {
    const oldPath = v.row.photo_path; if (!oldPath) return;
    const now = cur.exp.get(id);
    if (!now || now.row.photo_path !== oldPath) orphan.push(oldPath);
  });
  if (orphan.length) sb.storage.from(BUCKET).remove(orphan).catch(() => {});
  snap = cur;
}

/* ---------- Realtime (other users' changes appear live) ---------- */
let rtChannel = null, rtTimer = null;
function startRealtime(){
  if (rtChannel) return;
  rtChannel = sb.channel('fin-live');
  ['fin_expenses','fin_expense_payments','fin_funds','fin_employees','fin_profiles','fin_cost_funds','fin_wallet'].forEach(t => rtChannel.on('postgres_changes', { event:'*', schema:'public', table:t }, () => scheduleRefresh(t)));
  rtChannel.subscribe(st => { if (!pushing) setSync(st === 'SUBSCRIBED' ? 'live' : (st === 'CLOSED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') ? 'offline' : 'live'); });
  setInterval(() => { if (data){ attachSignedUrls(allExp(data)); attachPaymentUrls(allExp(data)); } }, 45 * 60 * 1000);
}
function stopRealtime(){ if (rtChannel){ sb.removeChannel(rtChannel); rtChannel = null; } }
const rtDirty = new Set();
document.addEventListener('visibilitychange', () => { if (!document.hidden && rtDirty.size) scheduleRefresh(); });
function scheduleRefresh(t){
  if (t) rtDirty.add(t); else if (t !== false) ['fin_expenses','fin_expense_payments','fin_funds','fin_employees','fin_profiles','fin_cost_funds','fin_wallet'].forEach(x => rtDirty.add(x));
  clearTimeout(rtTimer);
  if (document.hidden) return; // catch up once when the tab is visible again
  rtTimer = setTimeout(async () => {
    if (pushing){ rtPending = true; return; }
    const only = new Set(rtDirty); rtDirty.clear();
    try {
      const changedData = await reloadData(false, only);
      if (isAdmin()) await refreshPendingBadge(true);
      if (changedData){ animNext = false; render(); }
      else if (state.currentTab === 'users') loadUsersTab();
    } catch (e){ console.error(e); setSync('offline'); }
  }, 900);
}

/* ---------- Admin: users page ---------- */
async function refreshPendingBadge(skipRender){
  const { count } = await sb.from('fin_profiles').select('id', { count:'exact', head:true }).eq('role', 'PENDING');
  const n = count || 0;
  if (n !== pendingCount){ pendingCount = n; if (!skipRender) renderNav(); else renderNav(); }
}
function renderUsersShell(){
  return `
    <div class="page-head">
      <div><h1>Users &amp; Access</h1><p class="subtitle" style="margin-bottom:0;">Approve new sign-ups and set roles. <b>Super Admin</b> = Admin + can change Admins. <b>Admin</b> &amp; <b>Finance</b> can add / edit / delete. <b>Employee</b> sees only own expenses and sends requests. <b>Pending</b> has no access.</p></div>
    </div>
    <div class="card" id="inviteCard" style="margin-top:18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;"><div style="flex:1;min-width:220px;"><div style="font-weight:700;">Team invite code</div><div class="muted" style="font-size:13px;">Share with your team. New sign-ups appear below as <b>Pending</b>. Pick a role to let them in.</div></div><code id="inviteCode" style="font-size:18px;font-weight:800;letter-spacing:1px;padding:8px 14px;border-radius:10px;background:#eef2fb;">…</code><button class="btn secondary" onclick="copyInvite()">Copy</button><button class="btn secondary" onclick="newInvite()">New code</button></div>
    <div class="card" style="padding:0;overflow-x:auto;margin-top:18px;" id="usersCard"><div class="empty">Loading users…</div></div>`;
}
async function loadInvite(){
  const { data } = await sb.from('fin_settings').select('value').eq('key','invite_code').maybeSingle();
  const el = $('inviteCode'); if (el) el.textContent = data ? data.value : '—';
}
function copyInvite(){
  const t = $('inviteCode').textContent;
  const fallback = () => { const i = document.createElement('textarea'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast('Code copied.'); } catch (e){ toast(t); } i.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast('Code copied.'), fallback); else fallback();
}
async function newInvite(){
  if (!confirm('Generate a new code? The old code will stop working.')) return;
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = '';
  for (let i = 0; i < 4; i++) c += a[Math.floor(Math.random() * a.length)];
  const code = 'NIDUS-FIN-' + c;
  const { error } = await sb.from('fin_settings').upsert({ key:'invite_code', value: code });
  if (error){ toast('Could not change code: ' + error.message, 'err'); return; }
  toast('New code ready.'); loadInvite();
}
async function loadUsersTab(){
  const card = $('usersCard'); if (!card) return;
  loadInvite();
  const { data: rows, error } = await sb.from('fin_profiles').select('*').order('created_at', { ascending:false });
  if (error){ card.innerHTML = `<div class="empty">Could not load users: ${esc(error.message)}</div>`; return; }
  pendingCount = rows.filter(r => r.role === 'PENDING').length; renderNav();
  rows.sort((x, y) => (y.role === 'PENDING') - (x.role === 'PENDING'));
  card.innerHTML = `<table>
    <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Joined</th></tr></thead>
    <tbody>${rows.map(u => `<tr>
      <td><b>${esc(u.full_name || '—')}</b>${u.id === me.id ? ' <span class="tag">You</span>' : ''} <button class="btn sm secondary" style="padding:3px 9px;margin-left:6px;" title="Edit name" onclick="renameMember('${u.id}', ${jsArg(u.full_name || '')})">✎ Edit</button></td>
      <td class="muted">${esc(u.username)}</td>
      <td><select class="inp role-sel ${u.role === 'PENDING' ? 'is-pending' : ''}" ${u.id === me.id || (isTopRole(u.role) && !isSuper()) ? 'disabled title="Only the Super Admin can change an Admin"' : ''} onchange="changeUserRole('${u.id}', this.value)">
        ${(isSuper() ? ['PENDING','EMPLOYEE','FINANCE','ADMIN','SUPER_ADMIN'] : ['PENDING','EMPLOYEE','FINANCE','ADMIN'].concat(u.role === 'SUPER_ADMIN' ? ['SUPER_ADMIN'] : [])).map(r => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}
      </select>${u.role === 'PENDING' ? `<button class="btn sm success" style="margin-left:8px;" onclick="changeUserRole('${u.id}', 'EMPLOYEE')">✓ Approve</button>` : ''}</td>
      <td class="muted">${formatDate(u.created_at)}</td></tr>`).join('')}
    </tbody></table>`;
}
async function changeUserRole(id, role){
  const { data: upd, error } = await sb.from('fin_profiles').update({ role }).eq('id', id).select('id, role');
  if (error){ toast('Could not change role: ' + error.message, 'err'); loadUsersTab(); return; }
  if (!upd || !upd.length){ toast('Not allowed to change this user.', 'err'); loadUsersTab(); return; }
  toast(`Role updated: ${ROLE_LABEL[role] || role}. They get access right away.`); loadUsersTab();
}

/* ---------- Attachments helpers used by the expense modal ---------- */
function photoFields(){
  return Object.assign(photoFieldsPrimary(), { files:(window._expFilesKeep || []).slice(), _filesNew:(window._expFilesNew || []).slice() });
}
function photoFieldsPrimary(){
  const file = window._expPhotoFile, keep = window._expPhotoKeep;
  if (file) return { photoFile:file, photoPath:(keep && keep.path) || null, photoName:file.name, photoMime:file.type || null, photo:URL.createObjectURL(file) };
  if (keep) return { photoFile:null, photoPath:keep.path || null, photoName:keep.name || null, photoMime:keep.mime || null, photo:keep.url || null };
  return { photoFile:null, photoPath:null, photoName:null, photoMime:null, photo:null };
}

/* ---------- Boot ---------- */
async function boot(){
  try { REPORT_CSS = await (await fetch('css/report.css')).text(); } catch (e){ REPORT_CSS = ''; }
  try { REPORT_LOGO = await toDataUri('assets/logo-navy-sm.png'); } catch (e){ REPORT_LOGO = 'assets/logo-navy-sm.png'; }
  const { data: { session } } = await sb.auth.getSession();
  if (session){ await afterLogin(); }
  else { showScreen('auth'); }
  setLoader(false);
}
async function toDataUri(url){
  const blob = await (await fetch(url)).blob();
  return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}

/* ---------- Signed links for reimbursement payment attachments ---------- */
async function attachPaymentUrls(list){
  const atts = [];
  list.forEach(e => { (e.files || []).forEach(a => { if (a.path) atts.push(a); }); (e.payments || []).forEach(p => (p.attachments || []).forEach(a => { if (a.path) atts.push(a); })); });
  if (!atts.length) return;
  const m = await signPaths(atts.map(a => a.path));
  atts.forEach(a => { a.url = m.get(a.path) || a.url || null; });
}
function payAttachLinks(p){
  return (p.attachments || []).filter(a => a.url).map(a => `<a href="${a.url}" target="_blank" rel="noopener" title="${esc(a.name || 'file')}">📎 ${esc((a.name || 'file').slice(0, 24))}</a>`).join('<br>');
}

/* ---------- Advance wallet (money given to a person to spend) ---------- */
async function fetchWallet(){
  const out = [];
  for (let from = 0; ; from += 1000){
    const { data: rows, error } = await sb.from('fin_wallet').select('*').order('date', { ascending:true }).order('created_at', { ascending:true }).range(from, from + 999);
    if (error){ console.warn('wallet', error.message); return out; }
    rows.forEach(r => out.push({ id:r.id, ownerId:r.owner_id, ownerName:r.owner_name || '', type:r.type, date:r.date, amount:num(r.amount), source:r.source || '', category:r.category || '',
      costFund:r.cost_fund || '', description:r.description || '', notes:r.notes || '', method:r.method || 'CASH', fundedBy:r.funded_by || 'OFFICE', repaidAt:r.repaid_at || null, repaidByName:r.repaid_by_name || '', repaidNote:r.repaid_note || '', createdByName:r.created_by_name || '', createdBy:r.created_by,
      files:(r.files || []).map(a => ({ path:a.path, name:a.name || null, mime:a.mime || null })), createdAt:Date.parse(r.created_at) || 0, updatedAt:r.updated_at || '' }));
    if (rows.length < 1000) break;
  }
  const atts = []; out.forEach(w => w.files.forEach(a => atts.push(a)));
  if (atts.length){
    const m = await signPaths(atts.map(a => a.path)); atts.forEach(a => { a.url = m.get(a.path) || null; });
  }
  return out;
}

/* =========================================================
   UI additions: KPI cards (navy gradient), ring, count-up, entrance animation
   ========================================================= */
const KPI_SVG = {
  wallet:   '<svg viewBox="0 0 20 20" fill="none"><rect x="2.5" y="4.5" width="15" height="11" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M2.5 8h15M13.5 12h1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  inflow:   '<svg viewBox="0 0 20 20" fill="none"><path d="M10 3v9m0 0L6.5 8.5M10 12l3.5-3.5M4 16h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  outflow:  '<svg viewBox="0 0 20 20" fill="none"><path d="M10 16V7m0 0L6.5 10.5M10 7l3.5 3.5M4 4h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  receipt:  '<svg viewBox="0 0 20 20" fill="none"><path d="M5 2.5h10v14.6l-2-1.2-1.5 1.2-1.5-1.2-1.5 1.2-1.5-1.2-2 1.2V2.5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.3 7h5.4M7.3 9.8h5.4M7.3 12.6h3.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  building: '<svg viewBox="0 0 20 20" fill="none"><rect x="4" y="3" width="12" height="14" rx="1.6" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 7h1M11.5 7h1M7.5 10h1M11.5 10h1M8.5 17v-3h3v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  user:     '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="7" r="3.2" stroke="currentColor" stroke-width="1.7"/><path d="M3.8 16.5c.8-3 3.2-4.5 6.2-4.5s5.4 1.5 6.2 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  check:    '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.7"/><path d="M6.8 10.2l2.2 2.2 4.2-4.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  clock:    '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.7"/><path d="M10 5.8V10l2.8 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock:     '<svg viewBox="0 0 20 20" fill="none"><rect x="4.5" y="9" width="11" height="8" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="M7 9V6.8a3 3 0 016 0V9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  layers:   '<svg viewBox="0 0 20 20" fill="none"><path d="M10 3l7 3.8-7 3.8-7-3.8L10 3z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 10.2l7 3.8 7-3.8M3 13.4l7 3.8 7-3.8" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
};
function kpiIconFor(label){
  const l = String(label).toLowerCase();
  if (/payable|outstanding/.test(l)) return KPI_SVG.clock;
  if (/cash in hand/.test(l)) return KPI_SVG.wallet;
  if (/opening|closing/.test(l)) return KPI_SVG.lock;
  if (/cash out|returned/.test(l)) return KPI_SVG.outflow;
  if (/received|cash in/.test(l)) return KPI_SVG.inflow;
  if (/reimbursed/.test(l)) return KPI_SVG.check;
  if (/employee/.test(l)) return KPI_SVG.user;
  if (/company/.test(l)) return KPI_SVG.building;
  if (/expense|amount/.test(l)) return KPI_SVG.receipt;
  return KPI_SVG.layers;
}
function kpiCard({ label, value, sub, cls = '', onclick = '', big = false, icon = '' }){
  const ic = icon || kpiIconFor(label);
  const chip = cls.includes('positive') ? 'chip-green' : cls.includes('warning') ? 'chip-violet' : cls.includes('negative') ? 'chip-rose' : cls.includes('info') ? 'chip-sky' : 'chip-glass';
  const v = num(value);
  return `<div class="kpi ${cls} ${onclick?'clickable':''} ${big?'big':''}" ${onclick?`onclick="${onclick}" tabindex="0"`:''}>
    <div class="kpi-top"><div class="label">${label}</div><div class="chip ${chip}">${ic}</div></div>
    <div class="value count ${v<0?'is-neg':''}" data-v="${v}">${formatBDT(v)}</div>${sub?`<div class="sub">${sub}</div>`:''}
  </div>`;
}
function ringCard({ label, pct, sub }){
  pct = Math.max(0, Math.min(100, Math.round(num(pct))));
  return `<div class="kpi ring-card">
    <div class="kpi-top"><div class="label">${label}</div></div>
    <div class="ring-row"><div class="value">${pct}%</div>
      <svg class="ring" viewBox="0 0 44 44"><circle class="ring-bg" cx="22" cy="22" r="18" pathLength="100"/><circle class="ring-fg" cx="22" cy="22" r="18" pathLength="100" style="--pct:${pct}"/><text x="22" y="25.6" text-anchor="middle">${pct}%</text></svg>
    </div>${sub?`<div class="sub">${sub}</div>`:''}
  </div>`;
}
function animateNumbers(root){
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll('.count[data-v]').forEach(el => {
    const to = parseFloat(el.dataset.v) || 0; if (!to) return;
    const dur = 850 + Math.min(500, Math.abs(to) / 2000), t0 = performance.now();
    el.textContent = formatBDT(0);
    const step = now => { const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3); el.textContent = formatBDT(to * k); if (p < 1) requestAnimationFrame(step); else el.textContent = formatBDT(to); };
    requestAnimationFrame(step);
  });
}
function postRender(){
  const c = $('content'); if (!c) return;
  if (animNext){
    c.querySelectorAll('.kpi').forEach((k, i) => k.style.setProperty('--i', i));
    [...c.children].forEach((k, i) => k.style.setProperty('--c', i));
    c.classList.remove('enter'); void c.offsetWidth; c.classList.add('enter');
    animateNumbers(c); animNext = false;
  } else c.classList.remove('enter');
}

/* =========================================================
   Features: cost funds, employee picker, requests, settings, avatar
   ========================================================= */
function navVisible(n){ if (!n) return false; if (n.any) return true; if (n.emp) return !canWrite(); if (n.admin) return isAdmin(); return canWrite(); }
function badgeFor(n){
  const c = n.id === 'users' ? pendingCount : n.id === 'requests' ? ((data && data.requests) || []).length : 0;
  return c ? `<span class="nav-badge">${c}</span>` : '';
}

/* ----- Cost fund chips ----- */
let costFundSel = '';
function renderFundChips(){
  const box = $('exp_fund_chips'); if (!box) return;
  const list = (data.costFunds || []);
  box.innerHTML = list.map(n => `<button type="button" class="chip-btn ${costFundSel === n ? 'on' : ''}" onclick="pickCostFund(${jsArg(n)})">${esc(n)}</button>`).join('')
    + `<button type="button" class="chip-btn ${costFundSel === '__OTHERS__' ? 'on' : ''}" onclick="pickCostFund('__OTHERS__')">Others</button>`
    + (canWrite() ? `<button type="button" class="chip-btn add" onclick="addCostFundPrompt()">+ Add</button>` : '');
  $('exp_fund_other_field').classList.toggle('hidden', costFundSel !== '__OTHERS__');
}
function pickCostFund(n){ costFundSel = n; renderFundChips(); if (n === '__OTHERS__') setTimeout(() => $('exp_fund_other').focus(), 30); }
function addCostFundPrompt(){
  const name = (prompt('New cost fund name (e.g. product / project):') || '').trim();
  if (!name) return;
  if ((data.costFunds || []).some(x => x.toLowerCase() === name.toLowerCase())){ alert('That cost fund already exists.'); return; }
  data.costFunds.push(name); saveData(); pickCostFund(name);
}
function getCostFund(){ return costFundSel === '__OTHERS__' ? $('exp_fund_other').value.trim() : costFundSel; }
function setCostFundFor(e){
  const v = e ? e.costFund : '';
  $('exp_fund_other').value = '';
  if (v && !(data.costFunds || []).includes(v)){ costFundSel = '__OTHERS__'; $('exp_fund_other').value = v; }
  else costFundSel = v || '';
  renderFundChips();
}

/* ----- Employee picker (group members as clickable chips) ----- */
function pickEmployee(n){ $('exp_employee').value = n; renderEmployeeChips(); updateExpensePreview(); }
function renderEmployeeChips(){
  const box = $('exp_employee_chips'); if (!box) return;
  const cur = $('exp_employee').value;
  box.innerHTML = [...$('exp_employee').options].map(o => `<button type="button" class="chip-btn ${o.value === cur ? 'on' : ''}" onclick="pickEmployee(${jsArg(o.value)})">${esc(o.value)}</button>`).join('') || '<span class="muted">No team members yet.</span>';
}
function refreshEmployeeDropdown(selectValue){
  const names = members.map(m => m.name);
  if (selectValue && !names.includes(selectValue)) names.push(selectValue);
  const sel = $('exp_employee');
  sel.innerHTML = names.map(e => `<option value="${esc(e)}">${esc(e)}</option>`).join('');
  sel.value = selectValue && names.includes(selectValue) ? selectValue : (names[0] || '');
  renderEmployeeChips();
}
function applyRoleToExpenseModal(){
  const w = canWrite();
  $('exp_paidby_field').classList.toggle('hidden', !w);
  const editing = !!$('exp_editing_id').value;
  if (!w){
    document.querySelector('input[name="exp_paidby"][value="EMPLOYEE"]').checked = true;
    refreshEmployeeDropdown(me.name);
    $('exp_employee_field').classList.add('hidden');
    $('expenseModalTitle').textContent = editing ? 'Edit Request' : 'Request Expense';
    $('expenseSaveBtn').textContent = editing ? 'Save & Send for Approval' : 'Send Request';
    updateExpensePreview();
  }
}

/* ----- Cash check: block when company cash is short ----- */
function checkCashOrBlock(need){
  const cash = cashBalance();
  if (round2(cash - need) >= 0) return true;
  const short = round2(need - Math.max(0, cash));
  alert(`Cash in Hand is only ${formatBDT(cash)}. Short by ${formatBDT(short)}. Not saved.\n\nSave the ${formatBDT(Math.max(0, cash))} here as Company Fund, then add the ${formatBDT(short)} as a separate expense with "Employee (Own Pocket)". Or add money to Company Funds first.`);
  return false;
}
function fundSummaryHtml(list){
  const t = {}; list.forEach(e => { const k = e.costFund || 'Unassigned'; t[k] = (t[k] || 0) + num(e.amount); });
  const keys = Object.keys(t).sort((a, b) => t[b] - t[a]);
  if (!keys.length) return '';
  return `<div class="card fund-sum"><div style="font-weight:700;margin-bottom:8px;">Spending by Cost Fund</div><div class="chips">${keys.map(k => `<span class="fund-pill"><b>${esc(k)}</b> ${formatBDT(t[k])}</span>`).join('')}</div></div>`;
}

/* ----- Requests (admin/finance) ----- */
function approveRequest(id){
  const i = data.requests.findIndex(x => x.id === id); if (i < 0) return;
  const e = data.requests.splice(i, 1)[0]; e.status = 'APPROVED'; data.expenses.push(e);
  saveData(); toast('Approved. Added to books.'); render();
}
let rejectingId = null;
function rejectRequest(id){
  const e = data.requests.find(x => x.id === id); if (!e) return;
  rejectingId = id;
  $('reject_info').innerHTML = `<b>${esc(e.employee || '—')}</b> · ${esc(e.category)} · <b>${formatBDT(e.amount)}</b><br><span class="muted">${esc(e.description || '—')}</span>`;
  $('reject_note').value = ''; $('reject_error').textContent = '';
  openModal('rejectModal'); setTimeout(() => $('reject_note').focus(), 60);
}
async function confirmReject(){
  const note = $('reject_note').value.trim();
  if (note.length < 3){ $('reject_error').textContent = 'Please write why you are rejecting (required).'; $('reject_note').focus(); return; }
  const btn = $('rejectBtn'); setBusy(btn, true, 'Rejecting…');
  const { error } = await sb.rpc('fin_reject_request', { p_id: rejectingId, p_note: note });
  setBusy(btn, false);
  if (error){ $('reject_error').textContent = 'Could not reject: ' + error.message; return; }
  closeModal('rejectModal'); toast('Request rejected. The employee will see your note.');
  await reloadData(true); animNext = false; render();
}
function photoLink(e){ return e.photo ? `<a href="${e.photo}" target="_blank" rel="noopener">📎 View</a>` : '<span class="muted">—</span>'; }
function renderRequests(){
  const list = [...data.requests].sort(byDateDesc);
  const total = sumBy(list, e => e.amount);
  const rows = list.length ? list.map(e => `<tr class="click-row" onclick="if(!event.target.closest('button,a'))showRequestDetail('${e.id}')" style="cursor:pointer;" title="Click for full details">
    <td style="white-space:nowrap;">${formatDate(e.date)}</td><td><b>${esc(e.employee || '—')}</b></td>
    <td>${e.costFund ? `<span class="tag">${esc(e.costFund)}</span>` : '—'}</td><td>${esc(e.category)}</td>
    <td style="max-width:220px;">${esc(e.description || '—')}${e.notes ? `<div class="muted" style="font-size:11.5px;">${esc(e.notes)}</div>` : ''}</td>
    <td>${photoLink(e)}</td><td class="num"><b>${formatBDT(e.amount)}</b></td>
    <td><div class="row" style="gap:6px;flex-wrap:nowrap;"><button class="btn sm success" onclick="approveRequest('${e.id}')">Approve</button><button class="btn sm danger" onclick="rejectRequest('${e.id}')">Reject</button></div></td></tr>`).join('')
    : `<tr><td colspan="8" class="empty">No pending requests.</td></tr>`;
  return `<div class="page-head"><div><h1>Expense Requests</h1><p class="subtitle" style="margin-bottom:0;">Team members send expenses here. Click a row to see full details, then Approve or Reject.</p></div></div>
    <div class="kpi-grid">${kpiCard({ label:'Requested Amount', value:total, cls:'warning', icon:KPI_SVG.clock, sub:`${list.length} waiting for approval` })}</div>
    <div class="card" style="padding:0;overflow-x:auto;"><table><thead><tr><th>Date</th><th>By</th><th>Cost Fund</th><th>Category</th><th>Description</th><th>Receipt</th><th class="num">Amount</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ----- Employee view ----- */
function renderMine(){
  const rows = [...data.mine].sort(byDateDesc);
  const appr = rows.filter(e => e.status === 'APPROVED'), pend = rows.filter(e => e.status === 'PENDING');
  const total = sumBy(appr, e => e.amount), got = sumBy(appr, e => sumBy(e.payments || [], p => p.amount));
  const due = Math.max(0, round2(total - got)), pendAmt = sumBy(pend, e => e.amount);
  const body = rows.length ? rows.map(e => {
    const paid = sumBy(e.payments || [], p => p.amount), left = round2(e.amount - paid);
    const st = e.status === 'REJECTED' ? `<span class="badge-status badge-rejected">Rejected</span><div style="font-size:11.5px;margin-top:4px;color:#b42318;max-width:260px;"><b>Reason:</b> ${esc(e.rejectNote || '—')}</div>${e.rejectedByName ? `<div class="muted" style="font-size:11px;">by ${esc(e.rejectedByName)}</div>` : ''}<div class="muted" style="font-size:11px;">Edit and send again</div>`
      : e.status === 'PENDING' ? '<span class="badge-status badge-pending">Pending approval</span>'
      : (left <= 0 ? '<span class="badge-status badge-reimbursed">Received</span>'
      : paid > 0 ? `<span class="badge-status badge-partial">Partly received</span><div class="amber" style="font-size:11.5px;margin-top:3px;">Due ${formatBDT(left)}</div>`
      : `<span class="badge-status badge-partial">Approved</span><div class="amber" style="font-size:11.5px;margin-top:3px;">You get ${formatBDT(left)}</div>`)
        + (e.approvedByName ? `<div class="muted" style="font-size:11.5px;margin-top:3px;">✓ Approved by ${esc(e.approvedByName)}</div>` : '');
    return `<tr><td style="white-space:nowrap;">${formatDate(e.date)}</td><td>${e.costFund ? `<span class="tag">${esc(e.costFund)}</span>` : '—'}</td><td>${esc(e.category)}</td>
      <td style="max-width:220px;">${esc(e.description || '—')}${e.photo ? ' 📎' : ''}</td><td class="num"><b>${formatBDT(e.amount)}</b></td><td>${st}${(e.payments || []).some(p => (p.attachments || []).length) ? `<div style="font-size:11.5px;margin-top:4px;">${(e.payments || []).map(payAttachLinks).filter(Boolean).join('<br>')}</div>` : ''}</td>
      <td>${(e.payments || []).length ? '' : `<button class="btn sm outline" onclick="openEditExpense('${e.id}')">✎ Edit</button>`}</td></tr>`;
  }).join('') : `<tr><td colspan="7" class="empty">No expenses yet. Tap "+ Request Expense".</td></tr>`;
  return `<div class="page-head"><div><h1>My Dashboard</h1><p class="subtitle" style="margin-bottom:0;">Hi ${esc(me.name)} — how much you will get back, and your own expenses. New or edited expenses go to admin for approval.</p></div>
    <div class="actions"><button class="btn" onclick="openExpenseModal()">+ Request Expense</button></div></div>
    <div class="kpi-grid">
      ${kpiCard({ label:'You Will Get', value:due, cls:'warning', icon:KPI_SVG.wallet, sub:'Still to receive from company', big:true })}
      ${kpiCard({ label:'Received', value:got, cls:'positive', icon:KPI_SVG.check, sub:'Already paid back to you' })}
      ${kpiCard({ label:'Approved Cost', value:total, cls:'negative', sub:`${appr.length} approved expense(s)` })}
      ${kpiCard({ label:'Pending Requests', value:pendAmt, cls:'info', icon:KPI_SVG.layers, sub:`${pend.length} waiting` })}
      ${kpiCard({ label:'Advance Wallet Balance', value:walletBalance(me.id), cls:'positive', icon:KPI_SVG.wallet, sub:'Money given to you · tap to open', onclick:"switchTab('wallet')" })}
    </div>
    <div class="card" style="padding:0;overflow-x:auto;"><table><thead><tr><th>Date</th><th>Cost Fund</th><th>Category</th><th>Description</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ----- Settings + avatar ----- */
function applyAvatar(){
  ['topbar_avatar', 'mobile_avatar', 'set_avatar'].forEach(id => {
    const el = $(id); if (!el) return;
    if (me.avatarUrl){ el.style.backgroundImage = `url("${me.avatarUrl}")`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; el.textContent = ''; }
    else { el.style.backgroundImage = ''; el.textContent = (me.name || '?').trim().slice(0, 1).toUpperCase(); }
  });
}
async function loadAvatar(){
  me.avatarUrl = null;
  if (me.avatarPath){ const { data: s } = await sb.storage.from(BUCKET).createSignedUrl(me.avatarPath, 3600); if (s) me.avatarUrl = s.signedUrl; }
  applyAvatar();
}
async function uploadAvatar(ev){
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  if (!String(f.type).startsWith('image/')){ toast('Choose an image file.', 'err'); return; }
  if (f.size > 3 * 1024 * 1024){ toast('Image must be under 3 MB.', 'err'); return; }
  const path = `avatars/${me.id}/${Date.now()}-${safeName(f.name)}`;
  const up = await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type, upsert: false });
  if (up.error){ toast('Upload failed: ' + up.error.message, 'err'); return; }
  const r = await sb.rpc('fin_set_avatar', { p_path: path });
  if (r.error){ toast('Could not save: ' + r.error.message, 'err'); return; }
  const old = me.avatarPath; me.avatarPath = path; await loadAvatar();
  if (old) sb.storage.from(BUCKET).remove([old]).catch(() => {});
  toast('Photo updated.');
}
async function removeAvatar(){
  const old = me.avatarPath; if (!old) return;
  const r = await sb.rpc('fin_set_avatar', { p_path: null });
  if (r.error){ toast(r.error.message, 'err'); return; }
  me.avatarPath = null; me.avatarUrl = null; applyAvatar();
  sb.storage.from(BUCKET).remove([old]).catch(() => {});
  toast('Photo removed.');
}
function renderSettings(){
  return `<div class="page-head"><div><h1>Settings</h1><p class="subtitle" style="margin-bottom:0;">Your profile and security.</p></div></div>
    <div class="card" style="display:flex;gap:22px;align-items:center;flex-wrap:wrap;">
      <div class="avatar" id="set_avatar" style="width:92px;height:92px;font-size:36px;border-radius:26px;">${esc((me.name || '?').slice(0, 1).toUpperCase())}</div>
      <div style="flex:1;min-width:220px;"><div style="font-size:20px;font-weight:800;">${esc(me.name)}</div>
        <div class="muted">${esc(me.email || '')}</div><div class="muted">${esc(ROLE_LABEL[me.role] || me.role)} · @${esc(me.username)}</div>
        <div class="row" style="gap:8px;margin-top:12px;"><button class="btn sm" onclick="$('avatar_file').click()">Upload photo</button><button class="btn sm secondary" onclick="renameMember(me.id, me.name)">✎ Edit name</button>${me.avatarPath ? '<button class="btn sm secondary" onclick="removeAvatar()">Remove</button>' : ''}</div>
        <input type="file" id="avatar_file" accept="image/*" class="hidden" onchange="uploadAvatar(event)"></div>
    </div>
    <div class="card" style="margin-top:18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
      <div><div style="font-weight:700;">Password</div><div class="muted" style="font-size:13px;">Change the password you use to sign in.</div></div>
      <button class="btn secondary" onclick="openModal('changePasswordModal')">Change Password</button>
    </div>
    <div class="card" style="margin-top:18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
      <div><div style="font-weight:700;">Sign out</div><div class="muted" style="font-size:13px;">Log out of this device.</div></div>
      <button class="btn outline" onclick="handleLogout()">Logout</button>
    </div>`;
}

/* ----- Rename member (admin: anyone, others: self). Old expenses follow the new name. ----- */
async function renameMember(id, current){
  const name = (prompt('New name:', current || '') || '').trim();
  if (!name || name === current) return;
  if (name.length > 60){ toast('Name is too long (max 60).', 'err'); return; }
  const { error } = await sb.rpc('fin_rename_member', { p_id: id, p_name: name });
  if (error){ toast('Could not rename: ' + error.message, 'err'); return; }
  if (id === me.id){
    me.name = name; $('topbar_name').textContent = name; applyAvatar();
  }
  toast('Name updated.');
  await reloadData(true); animNext = false; render();
  if (state.currentTab === 'users') loadUsersTab();
}

/* ----- Searchable category list ----- */
function categoryOptionsHtml(list){ return list.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') + `<option value="OTHERS">Others (type your own)</option>`; }
function filterCategories(){
  const q = $('exp_cat_search').value.trim().toLowerCase();
  const sel = $('exp_category'), cur = sel.value;
  const list = q ? EXPENSE_CATEGORIES.filter(c => c.toLowerCase().includes(q)) : EXPENSE_CATEGORIES;
  sel.innerHTML = categoryOptionsHtml(list);
  sel.value = (cur === 'OTHERS' || !list.includes(cur)) ? 'OTHERS' : cur;
  onCategoryChange();
}

/* ----- Full request details before approval ----- */
function showRequestDetail(id){
  const e = (data.requests || []).find(x => x.id === id); if (!e) return;
  const row = (k, v) => `<tr><td class="muted" style="width:38%;padding:8px 10px;">${k}</td><td style="padding:8px 10px;"><b>${v}</b></td></tr>`;
  const isImg = !!e.photo && isImageFile(e);
  $('detailContent').innerHTML = `
    <h2 style="margin-bottom:4px;">Expense Request</h2>
    <p class="muted" style="margin-top:0;">Check everything before approving.</p>
    <table style="width:100%;border-collapse:collapse;">
      ${row('Requested by', esc(e.employee || '—'))}
      ${row('Date', formatDate(e.date))}
      ${row('Amount', formatBDT(e.amount))}
      ${row('Cost Fund', e.costFund ? `<span class="tag">${esc(e.costFund)}</span>` : '—')}
      ${row('Category', esc(e.category))}
      ${row('Description', esc(e.description || '—'))}
      ${row('Payment Method', esc(METHODS[e.paymentMethod] || e.paymentMethod || '—'))}
      ${row('Notes', e.notes ? esc(e.notes).replace(/\n/g, '<br>') : '—')}
      ${row('Sent on', e.createdAt ? new Date(e.createdAt).toLocaleString('en-GB') : '—')}
    </table>
    <div style="margin-top:14px;"><div class="muted" style="margin-bottom:6px;">Receipts / Files (${allFilesOf(e).length})</div>
      ${fileViewerHtml(allFilesOf(e))}
    </div>
    <div class="modal-actions">
      <button class="btn success" onclick="closeModal('detailModal');approveRequest('${e.id}')">✓ Approve</button>
      <button class="btn outline" onclick="closeModal('detailModal');openEditExpense('${e.id}')">✎ Edit</button>
      <button class="btn danger" onclick="closeModal('detailModal');rejectRequest('${e.id}')">Reject</button>
      <button class="btn secondary" onclick="closeModal('detailModal')">Close</button>
    </div>`;
  openModal('detailModal');
}

/* ----- Who paid: employee name, or the person who runs the company account ----- */
function paidByName(e){ return e.paidBy === 'EMPLOYEE' ? employeeName(e) : ((e.createdByName || '').trim() || 'Company Fund'); }

/* ----- Expenses page with filters (date via month picker, cost fund, person) ----- */
let expFilter = { fund:'', person:'', cat:'' };
function setExpFilter(k, v){ expFilter[k] = v; animNext = false; render(); }
function renderExpenses(){
  const pr = periodRange();
  const r = computePeriod(pr.from, pr.to, pr.label);
  const all = r.expenses;
  const fundOf = e => e.costFund || 'Unassigned';
  const funds = [...new Set(all.map(fundOf))].sort((a, b) => a.localeCompare(b));
  const people = [...new Set(all.map(paidByName))].sort((a, b) => a.localeCompare(b));
  const cats = [...new Set(all.map(e => e.category))].sort((a, b) => a.localeCompare(b));
  if (expFilter.cat && !cats.includes(expFilter.cat)) expFilter.cat = '';
  if (expFilter.fund && !funds.includes(expFilter.fund)) expFilter.fund = '';
  if (expFilter.person && !people.includes(expFilter.person)) expFilter.person = '';
  const list = all.filter(e => (!expFilter.fund || fundOf(e) === expFilter.fund) && (!expFilter.person || paidByName(e) === expFilter.person) && (!expFilter.cat || e.category === expFilter.cat)).sort(byDateDesc);
  const total = sumBy(list, e => e.amount), comp = sumBy(list.filter(e => e.paidBy === 'COMPANY'), e => e.amount), emp = sumBy(list.filter(e => e.paidBy === 'EMPLOYEE'), e => e.amount);
  const filtered = !!(expFilter.fund || expFilter.person || expFilter.cat);
  const scope = pr.label + (expFilter.fund ? ' · ' + expFilter.fund : '') + (expFilter.person ? ' · ' + expFilter.person : '') + (expFilter.cat ? ' · ' + expFilter.cat : '');

  let body = '';
  if (!list.length) body = `<tr><td colspan="7" class="empty">No expenses for ${esc(scope)}.</td></tr>`;
  else if (pr.all){
    const groups = {};
    list.forEach(e => (groups[e.date.slice(0,7)] = groups[e.date.slice(0,7)] || []).push(e));
    body = Object.keys(groups).sort().reverse().map(ym => `
      <tr class="month-row"><td colspan="4">${monthLabel(ym)} · ${groups[ym].length} expense(s)</td><td class="num">${formatBDT(sumBy(groups[ym], e=>e.amount))}</td><td colspan="2"></td></tr>
      ${groups[ym].map(expenseRowHtml).join('')}`).join('');
  } else body = list.map(expenseRowHtml).join('');

  const pills = (title, keyFn, key) => {
    const t = {}; all.filter(e => (!expFilter.cat || e.category === expFilter.cat) && (key === 'fund' ? (!expFilter.person || paidByName(e) === expFilter.person) : (!expFilter.fund || fundOf(e) === expFilter.fund)))
      .forEach(e => { const k = keyFn(e); t[k] = (t[k] || 0) + num(e.amount); });
    const keys = Object.keys(t).sort((a, b) => t[b] - t[a]);
    return `<div style="flex:1;min-width:260px;"><div style="font-weight:700;margin-bottom:8px;">${title}</div><div class="chips">${keys.length ? keys.map(k => `<button type="button" class="chip-btn ${expFilter[key] === k ? 'on' : ''}" onclick="setExpFilter('${key}', ${jsArg(expFilter[key] === k ? '' : k)})">${esc(k)} · <b>${formatBDT(t[k])}</b></button>`).join('') : '<span class="muted">—</span>'}</div></div>`;
  };
  const opt = (arr, cur) => arr.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');

  return `
    <div class="page-head">
      <div><h1>Expenses</h1><p class="subtitle" style="margin-bottom:0;">Showing: <b>${esc(scope)}</b> · newest date first · click a row for full details.</p></div>
      <div class="actions">${periodPicker()}${canWrite()?'<button class="btn" onclick="openExpenseModal()">+ Add Expense</button>':''}</div>
    </div>
    <div class="card filter-bar">
      <div class="field" style="margin:0;"><label>Cost Fund (product)</label><select onchange="setExpFilter('fund', this.value)"><option value="">All products</option>${opt(funds, expFilter.fund)}</select></div>
      <div class="field" style="margin:0;"><label>Person</label><select onchange="setExpFilter('person', this.value)"><option value="">Everyone</option>${opt(people, expFilter.person)}</select></div>
      <div class="field" style="margin:0;"><label>Category</label><select onchange="setExpFilter('cat', this.value)"><option value="">All categories</option>${opt(cats, expFilter.cat)}</select></div>
      ${filtered ? `<button class="btn secondary sm" style="align-self:flex-end;" onclick="expFilter={fund:'',person:'',cat:''};animNext=false;render();">✕ Clear filters</button>` : ''}
    </div>
    <div class="kpi-grid">
      ${kpiCard({ label:'Total Expenses', value:total, cls:'negative', sub:`${list.length} expense(s)` })}
      ${kpiCard({ label:'Company Paid', value:comp, sub:'From company account' })}
      ${kpiCard({ label:'Employee Paid', value:emp, sub:'From own pocket' })}
    </div>
    <div class="card" style="display:flex;gap:22px;flex-wrap:wrap;margin-bottom:18px;">
      ${pills('By Cost Fund (product)', fundOf, 'fund')}
      ${pills('By Person', paidByName, 'person')}
    </div>
    <div class="card" style="padding:0;overflow-x:auto;">
      <table>
        <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Paid By</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead>
        <tbody>${body}
          ${list.length ? `<tr class="total-row"><td colspan="4">Total — ${esc(scope)}</td><td class="num">${formatBDT(total)}</td><td colspan="2"></td></tr>` : ''}
        </tbody>
      </table>
    </div>`;
}

/* ----- Financial Summary: product / person filters + breakdown ----- */
let sumFilter = { fund:'', person:'', cat:'' };
function setSumFilter(k, v){ sumFilter[k] = v; animNext = false; render(); }
const fundOfExp = e => e.costFund || 'Unassigned';
function splitTotals(list, keyFn){
  const t = {};
  list.forEach(e => { const k = keyFn(e); const o = t[k] || (t[k] = { name:k, count:0, total:0, company:0, employee:0 }); o.count++; o.total += num(e.amount); if (e.paidBy === 'COMPANY') o.company += num(e.amount); else o.employee += num(e.amount); });
  return Object.values(t).sort((a, b) => b.total - a.total);
}
function filterReport(r){
  r.allPeriodExpenses = r.expenses;
  r.fundOptions = [...new Set(r.expenses.map(fundOfExp))].sort((a, b) => a.localeCompare(b));
  r.personOptions = [...new Set(r.expenses.map(paidByName))].sort((a, b) => a.localeCompare(b));
  r.catOptions = [...new Set(r.expenses.map(e => e.category))].sort((a, b) => a.localeCompare(b));
  if (sumFilter.cat && !r.catOptions.includes(sumFilter.cat)) sumFilter.cat = '';
  if (sumFilter.fund && !r.fundOptions.includes(sumFilter.fund)) sumFilter.fund = '';
  if (sumFilter.person && !r.personOptions.includes(sumFilter.person)) sumFilter.person = '';
  if (sumFilter.fund || sumFilter.person || sumFilter.cat){
    const ex = r.expenses.filter(e => (!sumFilter.fund || fundOfExp(e) === sumFilter.fund) && (!sumFilter.person || paidByName(e) === sumFilter.person) && (!sumFilter.cat || e.category === sumFilter.cat));
    r.expenses = ex;
    r.totalExpenses = sumBy(ex, e => e.amount);
    r.companyPaid = sumBy(ex, e => e.paidBy === 'COMPANY' ? e.amount : 0);
    r.employeePaid = sumBy(ex, e => e.paidBy === 'EMPLOYEE' ? e.amount : 0);
    const cat = {};
    ex.forEach(e => { const c = cat[e.category] || (cat[e.category] = { name:e.category, count:0, total:0, company:0, employee:0, items:[] }); c.count++; c.total += num(e.amount); if (e.paidBy === 'COMPANY') c.company += num(e.amount); else c.employee += num(e.amount); c.items.push(e); });
    r.byCategory = Object.values(cat).sort((a, b) => b.total - a.total);
    r.filterNote = [sumFilter.fund && ('Cost Fund: ' + sumFilter.fund), sumFilter.person && ('Person: ' + sumFilter.person), sumFilter.cat && ('Category: ' + sumFilter.cat)].filter(Boolean).join(' · ');
  }
  r.byFund = splitTotals(r.expenses, fundOfExp);
  r.byPerson = splitTotals(r.expenses, paidByName);
  return r;
}
function summaryFilterBar(r){
  const opt = (arr, cur) => arr.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
  return `<div class="filter-bar" style="margin:16px 0 0;">
      <div class="field" style="margin:0;"><label>Cost Fund (product)</label><select onchange="setSumFilter('fund', this.value)"><option value="">All products</option>${opt(r.fundOptions || [], sumFilter.fund)}</select></div>
      <div class="field" style="margin:0;"><label>Person</label><select onchange="setSumFilter('person', this.value)"><option value="">Everyone</option>${opt(r.personOptions || [], sumFilter.person)}</select></div>
      <div class="field" style="margin:0;"><label>Category</label><select onchange="setSumFilter('cat', this.value)"><option value="">All categories</option>${opt(r.catOptions || [], sumFilter.cat)}</select></div>
      ${sumFilter.fund || sumFilter.person || sumFilter.cat ? `<button class="btn secondary sm" style="align-self:flex-end;" onclick="sumFilter={fund:'',person:'',cat:''};animNext=false;render();">✕ Clear filters</button>` : ''}
    </div>`;
}
function reportSplitHtml(r, B){
  const tbl = (title, rows, first) => `<h3>${title}</h3><div class="tw"><table>
      <thead><tr><th>${first}</th><th class="r">#</th><th class="r">Total</th><th class="r">Company account</th><th class="r">Own pocket</th></tr></thead>
      <tbody>${rows.length ? rows.map(x => `<tr><td><b>${esc(x.name)}</b></td><td class="r">${x.count}</td><td class="r"><b>${B(x.total)}</b></td><td class="r">${B(x.company)}</td><td class="r">${B(x.employee)}</td></tr>`).join('')
        + `<tr class="tot"><td>Total</td><td class="r">${r.expenses.length}</td><td class="r">${B(r.totalExpenses)}</td><td class="r">${B(r.companyPaid)}</td><td class="r">${B(r.employeePaid)}</td></tr>` : '<tr><td colspan="5" class="mut">No expenses.</td></tr>'}</tbody></table></div>`;
  return `<section id="sec-split">
      <h2>Spending by Product &amp; Person${r.filterNote ? ` <span class="hint-click">— filtered: ${esc(r.filterNote)}</span>` : ''}</h2>
      ${r.filterNote ? `<p class="mut" style="font-size:12px;">Expense figures are filtered (${esc(r.filterNote)}). The cash flow and cash book below always show the whole company account.</p>` : ''}
      ${tbl('By Cost Fund (product)', r.byFund || [], 'Cost Fund')}
      ${tbl('By Person', r.byPerson || [], 'Person')}
      ${(() => {
        const sp = r.expenses.filter(e => /(^|\n)Split: /.test(e.notes || ''));
        if (!sp.length) return '';
        return `<h3>Split payments (cash in hand was short)</h3><div class="tw"><table>
          <thead><tr><th>Date</th><th>Description</th><th>Paid by</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
          ${sp.map(e => `<tr><td>${formatDate(e.date)}</td><td>${esc(e.description || e.category)}<div class="mut" style="font-size:11px;">${esc(((e.notes || '').match(/Split: .*/) || [''])[0])}</div></td>
            <td>${e.paidBy === 'COMPANY' ? esc(paidByName(e)) + ' (company)' : esc(employeeName(e)) + ' (own pocket)'}</td><td class="r"><b>${B(e.amount)}</b></td>
            <td>${e.paidBy === 'COMPANY' ? '<span class="g">Paid</span>' : (dueOf(e, r.to) > 0 ? `<span class="am">Due ${B(dueOf(e, r.to))}</span>` : '<span class="g">Reimbursed</span>')}</td></tr>`).join('')}
          </tbody></table></div>`;
      })()}
    </section>`;
}

/* ----- Expense files: several per expense + inline viewer (PDF / image) ----- */
const isPdfFile = a => /pdf/i.test(a.mime || '') || /\.pdf$/i.test(a.name || a.path || '');
const isImgFile = a => /^image\//i.test(a.mime || '') || /\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(a.name || a.path || '');
function allFilesOf(e){
  const out = [];
  if (e.photo || e.photoPath) out.push({ path:e.photoPath, name:e.photoName || 'Receipt', mime:e.photoMime, url:e.photo });
  (e.files || []).forEach(a => out.push(a));
  return out;
}
function fileViewerHtml(files){
  if (!files.length) return '<span class="muted">No receipt attached</span>';
  return files.map((a, i) => {
    const name = esc(a.name || ('File ' + (i + 1)));
    if (!a.url) return `<div class="file-card"><div class="file-head">📎 ${name}</div><div class="muted" style="padding:10px;">Loading link…</div></div>`;
    const open = `<a class="btn sm secondary" href="${a.url}" target="_blank" rel="noopener">Open full</a>`;
    if (isImgFile(a)) return `<div class="file-card"><div class="file-head">🖼 ${name} ${open}</div><a href="${a.url}" target="_blank" rel="noopener"><img src="${a.url}" style="display:block;max-width:100%;max-height:420px;margin:0 auto;"></a></div>`;
    if (isPdfFile(a)) return `<div class="file-card"><div class="file-head">📄 ${name} ${open}</div><iframe src="${a.url}" title="${name}" style="width:100%;height:520px;border:0;background:#f4f6fb;"></iframe></div>`;
    return `<div class="file-card"><div class="file-head">📎 ${name} ${open}</div></div>`;
  }).join('');
}
function renderExpFiles(){
  const box = $('exp_files_list'); if (!box) return;
  const items = [];
  if (window._expPhotoFile) items.push({ t:'new', name:window._expPhotoFile.name, rm:'removeExpensePhoto()' });
  else if (window._expPhotoKeep && (window._expPhotoKeep.path || window._expPhotoKeep.url)) items.push({ t:'saved', name:window._expPhotoKeep.name || 'Receipt', url:window._expPhotoKeep.url, rm:'removeExpensePhoto()' });
  (window._expFilesKeep || []).forEach((a, i) => items.push({ t:'saved', name:a.name || 'File', url:a.url, rm:`removeExpFile('keep',${i})` }));
  (window._expFilesNew || []).forEach((a, i) => items.push({ t:'new', name:a.name, rm:`removeExpFile('new',${i})` }));
  box.innerHTML = items.length ? items.map(x => `<div class="file-chip">📎 ${x.url ? `<a href="${x.url}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)} <span class="muted">${x.t === 'new' ? '(new)' : ''}</span> <a href="#" style="color:var(--red);margin-left:auto;" onclick="${x.rm};return false;">✕ Remove</a></div>`).join('') : '';
  ['exp_photo_preview', 'exp_photo_filename', 'exp_photo_remove'].forEach(id => { const el = $(id); if (el) el.classList.add('hidden'); });
}
// overrides of the single-file helpers (later declarations win)
function showPhotoPreview(){ renderExpFiles(); }
function previewExpensePhoto(ev){
  const files = [...(ev.target.files || [])]; ev.target.value = '';
  if (files.some(x => x.size > 10 * 1024 * 1024)){ alert('Each file must be under 10 MB.'); return; }
  window._expFilesNew = window._expFilesNew || [];
  files.forEach(x => {
    if (!window._expPhotoFile && !(window._expPhotoKeep && (window._expPhotoKeep.path || window._expPhotoKeep.url))) window._expPhotoFile = x;
    else window._expFilesNew.push(x);
  });
  renderExpFiles();
}
function removeExpensePhoto(){ window._expPhotoFile = null; window._expPhotoKeep = null; renderExpFiles(); }
function removeExpFile(kind, i){ (kind === 'keep' ? window._expFilesKeep : window._expFilesNew).splice(i, 1); renderExpFiles(); }

/* =========================================================
   Advance Wallet: money handed to a person + what they spent from it
   ========================================================= */
let walletState = { person:null };
const W = () => (data && data.wallet) || [];
function walletPeople(){
  const m = new Map();
  if (me) m.set(me.id, me.name);
  if (isSuper()){ members.forEach(x => m.set(x.id, x.name)); W().forEach(w => { if (!m.has(w.ownerId)) m.set(w.ownerId, w.ownerName || 'Unknown'); }); }
  return [...m.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
const wDelta = w => w.type === 'IN' ? w.amount : (w.fundedBy === 'EMPLOYEE' ? 0 : -w.amount); // own-money spending does not touch the wallet
const isOwnOut = w => w.type === 'OUT' && w.fundedBy === 'EMPLOYEE';
function walletBalance(ownerId, upTo){ return round2(sumBy(W().filter(w => w.ownerId === ownerId && (!upTo || w.date <= upTo)), wDelta)); }
function walletOwed(ownerId){ return round2(sumBy(W().filter(w => w.ownerId === ownerId && w.fundedBy === 'EMPLOYEE' && !w.repaidAt), w => w.amount)); }
function canEditWallet(w){ return isSuper() || w.ownerId === me.id; }
function setWalletPerson(id){ walletState.person = id; animNext = false; render(); }
function renderWallet(){
  const people = walletPeople();
  if (!walletState.person || !people.some(p => p.id === walletState.person)) walletState.person = me.id;
  const pid = walletState.person, pname = (people.find(p => p.id === pid) || {}).name || me.name;
  const pr = periodRange();
  const mine = W().filter(w => w.ownerId === pid);
  const inR = w => w.date >= pr.from && w.date <= pr.to;
  const list = mine.filter(inR).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt);
  const opening = pr.all ? 0 : walletBalance(pid, addDays(pr.from, -1));
  const rin = sumBy(list.filter(w => w.type === 'IN'), w => w.amount), rout = sumBy(list.filter(w => w.type === 'OUT'), w => w.amount);
  const routOwn = sumBy(list.filter(isOwnOut), w => w.amount);
  const closing = round2(opening + rin - rout + routOwn);
  let bal = opening;
  const rows = list.map(w => { bal = round2(bal + wDelta(w)); return { w, bal }; }).reverse();
  const fund = {}; list.filter(w => w.type === 'OUT').forEach(w => { const k = w.costFund || 'Unassigned'; fund[k] = (fund[k] || 0) + w.amount; });
  const fundKeys = Object.keys(fund).sort((a, b) => fund[b] - fund[a]);
  const body = rows.length ? rows.map(({ w, bal }) => `<tr>
      <td style="white-space:nowrap;">${formatDate(w.date)}</td>
      <td>${w.type === 'IN' ? '<span class="badge-status badge-reimbursed">Money In</span>' : '<span class="badge-status badge-pending">Spent</span>'}</td>
      <td style="max-width:260px;">${w.type === 'IN' ? (w.fundedBy === 'EMPLOYEE' ? `<b>Own money</b> (${esc(w.ownerName || 'employee')}) ${w.repaidAt ? `<span class="badge-status badge-reimbursed">Repaid ${formatDate(w.repaidAt)}</span>${w.repaidByName ? ` <span class="muted" style="font-size:11px;">by ${esc(w.repaidByName)}</span>` : ''}` : '<span class="badge-status badge-pending">Company owes</span>'}${!w.repaidAt && (isSuper() || w.ownerId === me.id) ? ` <button class="btn sm success" style="padding:2px 8px;" onclick="markWalletRepaid('${w.id}')">Mark repaid</button>` : ''}` : (w.fundedBy === 'OTHER' ? `From <b>${esc(w.source || '—')}</b> <span class="muted" style="font-size:11px;">(others)</span>` : 'From <b>Office</b>')) : `${w.costFund ? `<span class="tag">${esc(w.costFund)}</span> ` : ''}${esc(w.category)}<div style="font-size:12px;margin-top:2px;">${isOwnOut(w) ? `Paid by <b>${esc(w.source || w.ownerName || 'employee')}</b> (own money) ${w.repaidAt ? `<span class="badge-status badge-reimbursed">Repaid ${formatDate(w.repaidAt)}</span>${w.repaidByName ? ` <span class="muted" style="font-size:11px;">by ${esc(w.repaidByName)}</span>` : ''}` : '<span class="badge-status badge-pending">Company owes</span>'}${!w.repaidAt && (isSuper() || w.ownerId === me.id) ? ` <button class="btn sm success" style="padding:2px 8px;" onclick="markWalletRepaid('${w.id}')">Mark repaid</button>` : ''}` : 'Paid from <b>Office</b> (wallet)'}</div>`}<div>${esc(w.description || '')}</div>${w.notes ? `<div class="muted" style="font-size:11.5px;">${esc(w.notes)}</div>` : ''}${w.files.length ? `<div style="font-size:12px;margin-top:3px;">${w.files.filter(a => a.url).map(a => `<a href="${a.url}" target="_blank" rel="noopener">📎 ${esc((a.name || 'file').slice(0, 26))}</a>`).join(' ')}</div>` : ''}</td>
      <td class="num green">${w.type === 'IN' ? formatBDT(w.amount) : ''}</td>
      <td class="num red">${w.type === 'OUT' ? formatBDT(w.amount) + (isOwnOut(w) ? '<div class="muted" style="font-size:10.5px;">own money</div>' : '') : ''}</td>
      <td class="num"><b>${formatBDT(bal)}</b></td>
      <td>${canEditWallet(w) ? `<div class="row" style="gap:6px;flex-wrap:nowrap;"><button class="btn sm outline" onclick="openWalletModal('${w.type}','${w.id}')">Edit</button><button class="btn sm danger" onclick="deleteWallet('${w.id}')">Delete</button></div>` : ''}</td></tr>`).join('')
    : `<tr><td colspan="7" class="empty">No wallet entries for ${esc(pr.label)}.</td></tr>`;
  return `
    <div class="page-head">
      <div><h1>Advance Wallet</h1><p class="subtitle" style="margin-bottom:0;">Money given to ${esc(pname)} to spend (e.g. 5,000 from the CTO), and every taka spent from it. Separate from reimbursement requests. Showing: <b>${esc(pr.label)}</b></p></div>
      <div class="actions">${periodPicker()}<button class="btn sm" onclick="downloadSummaryPdf(walletPageReport())">⬇ Summary PDF</button><button class="btn sm outline" onclick="downloadSummaryHtml(walletPageReport())">⬇ HTML</button></div>
    </div>
    <div class="card filter-bar" style="justify-content:space-between;">
      ${people.length > 1 ? `<div class="field" style="margin:0;"><label>Person</label><select onchange="setWalletPerson(this.value)">${people.map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : `<div><b>${esc(pname)}</b></div>`}
      <div class="row" style="gap:8px;"><button class="btn success" onclick="openWalletModal('IN')">+ Money Received</button><button class="btn" onclick="openWalletModal('OUT')">+ Expense from Wallet</button></div>
    </div>
    <div class="kpi-grid">
      ${kpiCard({ label:'Opening Balance', value:opening, onclick:"walletCardDetail('opening')", icon:KPI_SVG.lock, sub:'Left from before' })}
      ${kpiCard({ label:'Money Received', value:rin, onclick:"walletCardDetail('in')", cls:'positive', icon:KPI_SVG.inflow, sub:`${list.filter(w => w.type === 'IN').length} time(s)` })}
      ${kpiCard({ label:'Spent', value:rout, onclick:"walletCardDetail('out')", cls:'negative', icon:KPI_SVG.outflow, sub: routOwn ? `${formatBDT(rout - routOwn)} from wallet · ${formatBDT(routOwn)} own money` : `${list.filter(w => w.type === 'OUT').length} expense(s)` })}
      ${kpiCard({ label:'Company Owes (own money)', value:walletOwed(pid), onclick:"walletCardDetail('owed')", cls:'warning', icon:KPI_SVG.clock, sub:'Your own money put in, not paid back yet' })}
      ${kpiCard({ label:'Balance in Hand', value:closing, onclick:"walletCardDetail('balance')", cls:closing < 0 ? 'negative' : 'info', icon:KPI_SVG.wallet, sub:pr.all ? 'All time' : 'At end of ' + esc(pr.label) })}
    </div>
    ${fundKeys.length ? `<div class="card" style="margin-bottom:18px;"><div style="font-weight:700;margin-bottom:8px;">Spent by Cost Fund</div><div class="chips">${fundKeys.map(k => `<span class="fund-pill"><b>${esc(k)}</b> ${formatBDT(fund[k])}</span>`).join('')}</div></div>` : ''}
    <div class="card" style="padding:0;overflow-x:auto;"><table>
      <thead><tr><th>Date</th><th>Type</th><th>Details</th><th class="num">Money In</th><th class="num">Spent</th><th class="num">Balance</th><th></th></tr></thead>
      <tbody>${body}${list.length ? `<tr class="total-row"><td colspan="3">Total — ${esc(pr.label)}</td><td class="num">${formatBDT(rin)}</td><td class="num">${formatBDT(rout)}</td><td class="num">${formatBDT(closing)}</td><td></td></tr>` : ''}</tbody>
    </table></div>`;
}

/* ----- wallet add / edit ----- */
let walletEdit = { id:null, type:'OUT', keep:[], add:[] };
function openWalletModal(type, id){
  const w = id ? W().find(x => x.id === id) : null;
  walletEdit = { id: w ? w.id : null, type, keep: w ? w.files.map(a => ({ ...a })) : [], add: [] };
  walletSplit = { on:false, who:'' };
  $('walletModalTitle').textContent = (w ? 'Edit ' : '') + (type === 'IN' ? 'Money Received' : 'Expense from Wallet');
  $('wal_in_fields').classList.toggle('hidden', type !== 'IN');
  $('wal_out_fields').classList.toggle('hidden', type !== 'OUT');
  $('wal_date').min = DATA_START; $('wal_date').value = w ? w.date : (todayStr() < DATA_START ? DATA_START : todayStr());
  $('wal_amount').value = w ? w.amount : '';
  $('wal_source').value = w ? w.source : '';
  const ownerNm = w ? w.ownerName : ((walletPeople().find(p => p.id === walletOwnerId()) || {}).name || me.name);
  $('wal_funded_emp_name').textContent = ownerNm;
  $('wal_source').value = w && w.fundedBy === 'OTHER' ? w.source : '';
  setWalletFunded(w ? w.fundedBy : 'OFFICE');
  $('wal_paidfrom_emp_name').textContent = ownerNm;
  setWalletPaidFrom(w && w.type === 'OUT' ? w.fundedBy : 'OFFICE');
  $('wal_desc').value = w ? w.description : '';
  $('wal_notes').value = w ? w.notes : '';
  $('wal_method').innerHTML = methodOptions(w ? w.method : 'CASH');
  $('wal_cat_search').value = '';
  $('wal_category').innerHTML = categoryOptionsHtml(EXPENSE_CATEGORIES);
  const cat = w ? w.category : EXPENSE_CATEGORIES[0];
  if (w && w.type === 'OUT' && !EXPENSE_CATEGORIES.includes(cat)){ $('wal_category').value = 'OTHERS'; $('wal_cat_other').value = cat; } else { $('wal_category').value = cat; $('wal_cat_other').value = ''; }
  walletCatChanged();
  const funds = data.costFunds || [];
  $('wal_fund').innerHTML = '<option value="">— choose —</option>' + funds.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('') + '<option value="__OTHERS__">Others (type)</option>';
  const cf = w ? w.costFund : '';
  if (cf && !funds.includes(cf)){ $('wal_fund').value = '__OTHERS__'; $('wal_fund_other').value = cf; } else { $('wal_fund').value = cf; $('wal_fund_other').value = ''; }
  $('wal_fund_other').classList.toggle('hidden', $('wal_fund').value !== '__OTHERS__');
  $('wal_error').textContent = ''; $('wal_files').value = '';
  renderWalletFiles(); updateWalletPreview();
  openModal('walletModal');
}
function filterWalletCats(){
  const q = $('wal_cat_search').value.trim().toLowerCase(), sel = $('wal_category'), cur = sel.value;
  const list = q ? EXPENSE_CATEGORIES.filter(c => c.toLowerCase().includes(q)) : EXPENSE_CATEGORIES;
  sel.innerHTML = categoryOptionsHtml(list); sel.value = (cur === 'OTHERS' || !list.includes(cur)) ? 'OTHERS' : cur;
  walletCatChanged(true);
}
function addWalletFiles(ev){
  const fs = [...(ev.target.files || [])]; ev.target.value = '';
  if (fs.some(x => x.size > 10 * 1024 * 1024)){ alert('Each file must be under 10 MB.'); return; }
  walletEdit.add.push(...fs); renderWalletFiles();
}
function renderWalletFiles(){
  const items = walletEdit.keep.map((a, i) => `<div class="file-chip">📎 ${a.url ? `<a href="${a.url}" target="_blank" rel="noopener">${esc(a.name || 'file')}</a>` : esc(a.name || 'file')} <a href="#" style="color:var(--red);margin-left:auto;" onclick="walletEdit.keep.splice(${i},1);renderWalletFiles();return false;">✕ Remove</a></div>`)
    .concat(walletEdit.add.map((a, i) => `<div class="file-chip">📎 ${esc(a.name)} <span class="muted">(new)</span> <a href="#" style="color:var(--red);margin-left:auto;" onclick="walletEdit.add.splice(${i},1);renderWalletFiles();return false;">✕ Remove</a></div>`));
  $('wal_files_list').innerHTML = items.join('');
}
function walletOwnerId(){ return walletState.person || me.id; }
function updateWalletPreview(){
  const amt = num($('wal_amount').value), box = $('wal_preview');
  const old = walletEdit.id ? W().find(x => x.id === walletEdit.id) : null;
  const owner = old ? old.ownerId : walletOwnerId();
  const bal = round2(walletBalance(owner) - (old ? wDelta(old) : 0));
  if (walletEdit.type === 'OUT' && walletPaidFrom() === 'EMPLOYEE'){ box.innerHTML = amt ? `Paid with own money: wallet stays at <b>${formatBDT(bal)}</b>. The company will owe <b>${formatBDT(amt)}</b>.` : `<span class="muted">Own money: the wallet balance (${formatBDT(bal)}) does not change.</span>`; return; }
  if (!amt){ box.innerHTML = `<span class="muted">Balance in hand now: <b>${formatBDT(bal)}</b></span>`; return; }
  const after = round2(bal + (walletEdit.type === 'IN' ? amt : -amt));
  const short = walletEdit.type === 'OUT' && after < 0;
  box.innerHTML = `Balance: ${formatBDT(bal)} → <b class="${after < 0 ? 'red' : ''}">${formatBDT(after)}</b>` + (short ? `<div class="warn-box">Not enough money in the wallet. Short by <b>${formatBDT(-after)}</b>. Spend only ${formatBDT(Math.max(0, bal))} from the wallet and the rest is paid by someone's own money?
      <div style="margin-top:8px;">${walletSplit.on ? `<b>Yes</b> — wallet pays <b>${formatBDT(Math.max(0, bal))}</b>, the remaining <b>${formatBDT(round2(amt - Math.max(0, bal)))}</b> is paid by the person picked below (company owes them). <a href="#" onclick="walletSplit.on=false;updateWalletPreview();return false;">Cancel</a>` : `<button type="button" class="btn sm success" onclick="walletSplit.on=true;updateWalletPreview()">Yes, split it</button>`}</div></div>` : '');
  renderWalletSplit(short && walletSplit.on);
}
let walletSplit = { on:false, who:'' };
function renderWalletSplit(show){
  const box = $('wal_split_box'); if (!box) return;
  box.classList.toggle('hidden', !show);
  if (!show) return;
  const old = walletEdit.id ? W().find(x => x.id === walletEdit.id) : null;
  const ownerName = old ? old.ownerName : ((walletPeople().find(p => p.id === walletOwnerId()) || {}).name || me.name);
  const names = [...new Set([ownerName].concat(members.map(m => m.name)))].filter(Boolean);
  if (!walletSplit.who || !names.includes(walletSplit.who)) walletSplit.who = ownerName;
  box.innerHTML = `<label>Who paid the remaining with own money? <span style="color:var(--rose,#e5484d);">*</span></label><div class="chips">${names.map(n => `<button type="button" class="chip-btn ${n === walletSplit.who ? 'on' : ''}" onclick="walletSplit.who=${esc(JSON.stringify(n))};renderWalletSplit(true)">${esc(n)}</button>`).join('')}</div>`;
}
async function saveWallet(){
  const err = $('wal_error'); err.textContent = '';
  const type = walletEdit.type, date = $('wal_date').value, amount = round2(num($('wal_amount').value));
  const description = $('wal_desc').value.trim(), notes = $('wal_notes').value.trim(), method = $('wal_method').value;
  let source = '', category = '', costFund = '';
  if (!date || amount <= 0){ err.textContent = 'Enter a date and an amount above 0.'; return; }
  if (date < DATA_START){ err.textContent = 'Date must be on or after ' + formatDate(DATA_START) + '.'; return; }
  const fundedBy = type === 'IN' ? walletFunded() : walletPaidFrom();
  if (type === 'IN'){
    if (fundedBy === 'OTHER'){ source = $('wal_source').value.trim(); if (!source){ err.textContent = 'Write who gave the money (Others).'; return; } }
    else source = fundedBy === 'EMPLOYEE' ? 'Own money' : 'Office';
  }
  else {
    category = $('wal_category').value; if (category === 'OTHERS') category = $('wal_cat_other').value.trim();
    costFund = $('wal_fund').value === '__OTHERS__' ? $('wal_fund_other').value.trim() : $('wal_fund').value;
    if (!category){ err.textContent = 'Choose a category.'; return; }
    if (!costFund){ err.textContent = 'Choose a Cost Fund.'; return; }
    if (!description){ err.textContent = 'Description is required.'; return; }
  }
  const old = walletEdit.id ? W().find(x => x.id === walletEdit.id) : null;
  const owner = old ? old.ownerId : walletOwnerId();
  if (type === 'OUT' && fundedBy !== 'EMPLOYEE'){
    const bal = round2(walletBalance(owner) - (old ? wDelta(old) : 0));
    if (amount > bal && !(walletSplit.on && walletSplit.who)){ err.textContent = `Not enough in the wallet (balance ${formatBDT(bal)}). Short by ${formatBDT(round2(amount - bal))}. Press "Yes, split it" and pick who paid the rest.`; return; }
  }
  const btn = $('walletSaveBtn'); setBusy(btn, true, 'Saving…');
  try {
    const id = old ? old.id : uid();
    const files = walletEdit.keep.map(a => ({ path:a.path, name:a.name, mime:a.mime }));
    for (const fl of walletEdit.add){
      const path = `wallet/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName(fl.name)}`;
      chk(await sb.storage.from(BUCKET).upload(path, fl, { contentType: fl.type || 'application/octet-stream', upsert: false }));
      files.push({ path, name: fl.name, mime: fl.type || null });
    }
    let row = { id, owner_id: owner, type, date, amount, source, category, cost_fund: costFund, description, notes, method, files, funded_by: fundedBy };
    const balNow = type === 'OUT' && fundedBy !== 'EMPLOYEE' ? Math.max(0, round2(walletBalance(owner) - (old ? wDelta(old) : 0))) : Infinity;
    if (type === 'OUT' && fundedBy !== 'EMPLOYEE' && amount > balNow && walletSplit.on && walletSplit.who){
      const rest = round2(amount - balNow);
      const tag = `Split: ${formatBDT(balNow)} from wallet + ${formatBDT(rest)} paid by ${walletSplit.who} (own money)`;
      const n2 = (notes ? notes + '\n' : '') + tag;
      const ownRow = { id: balNow > 0 ? uid() : id, owner_id: owner, type, date, amount: rest, source: walletSplit.who, category, cost_fund: costFund, description, notes: n2, method, files: balNow > 0 ? [] : files, funded_by: 'EMPLOYEE' };
      if (balNow > 0){
        row = { ...row, amount: balNow, notes: n2 };
        chk(old ? await sb.from('fin_wallet').update(row).eq('id', id) : await sb.from('fin_wallet').insert(row));
        chk(await sb.from('fin_wallet').insert(ownRow));
      } else chk(old ? await sb.from('fin_wallet').update(ownRow).eq('id', id) : await sb.from('fin_wallet').insert(ownRow));
    } else chk(old ? await sb.from('fin_wallet').update(row).eq('id', id) : await sb.from('fin_wallet').insert(row));
    const removed = old ? old.files.filter(a => !files.some(b => b.path === a.path)).map(a => a.path) : [];
    if (removed.length) sb.storage.from(BUCKET).remove(removed).catch(() => {});
    closeModal('walletModal'); toast(type === 'IN' ? 'Money added to the wallet.' : 'Wallet expense saved.');
    await reloadData(true); animNext = false; render();
  } catch (e){ err.textContent = 'Could not save: ' + (e.message || e); }
  finally { setBusy(btn, false); }
}
async function deleteWallet(id){
  const w = W().find(x => x.id === id); if (!w) return;
  if (!confirm(`Delete this ${w.type === 'IN' ? 'money received' : 'wallet expense'} entry of ${formatBDT(w.amount)}? This cannot be undone.`)) return;
  const { error } = await sb.from('fin_wallet').delete().eq('id', id);
  if (error){ toast('Could not delete: ' + error.message, 'err'); return; }
  if (w.files.length) sb.storage.from(BUCKET).remove(w.files.map(a => a.path)).catch(() => {});
  toast('Deleted.'); await reloadData(true); animNext = false; render();
}

/* ----- Advance Wallet report (Financial Summary → Advance Wallets) ----- */
function walletReport(pr, onlyName){
  const F = onlyName ? { person:onlyName, fund:'', cat:'' } : sumFilter;
  const all = W();
  const inR = w => w.date >= pr.from && w.date <= pr.to;
  const prev = addDays(pr.from, -1);
  let list = all.filter(inR);
  const r = { isWallet:true, label: pr.label, from: pr.from, to: pr.to };
  r.personOptions = [...new Set(list.map(w => w.ownerName || 'Unknown'))].sort((a, b) => a.localeCompare(b));
  r.fundOptions = [...new Set(list.filter(w => w.type === 'OUT').map(w => w.costFund || 'Unassigned'))].sort((a, b) => a.localeCompare(b));
  r.catOptions = [...new Set(list.filter(w => w.type === 'OUT').map(w => w.category))].sort((a, b) => a.localeCompare(b));
  if (F.person && !r.personOptions.includes(F.person)) F.person = '';
  if (F.fund && !r.fundOptions.includes(F.fund)) F.fund = '';
  if (F.cat && !r.catOptions.includes(F.cat)) F.cat = '';
  const pOk = w => !F.person || (w.ownerName || 'Unknown') === F.person;
  const xOk = w => w.type === 'IN' ? !(F.fund || F.cat) : ((!F.fund || (w.costFund || 'Unassigned') === F.fund) && (!F.cat || w.category === F.cat));
  list = list.filter(w => pOk(w) && xOk(w));
  r.filterNote = [F.person && ('Person: ' + F.person), F.fund && ('Cost Fund: ' + F.fund), F.cat && ('Category: ' + F.cat)].filter(Boolean).join(' · ');
  const people = [...new Set(all.filter(pOk).map(w => w.ownerName || 'Unknown'))];
  r.byPerson = people.map(n => {
    const ws = all.filter(w => (w.ownerName || 'Unknown') === n);
    const open = round2(sumBy(ws.filter(w => w.date <= prev), wDelta));
    const rin = sumBy(ws.filter(inR).filter(w => w.type === 'IN'), w => w.amount), rout = sumBy(ws.filter(inR).filter(w => w.type === 'OUT'), w => w.amount);
    const own = sumBy(ws.filter(inR).filter(w => w.type === 'IN' && w.fundedBy === 'EMPLOYEE'), w => w.amount);
    const routOwn = sumBy(ws.filter(inR).filter(isOwnOut), w => w.amount);
    const owed = round2(sumBy(ws.filter(w => w.fundedBy === 'EMPLOYEE' && w.date <= pr.to && (!w.repaidAt || w.repaidAt > pr.to)), w => w.amount));
    const oth = sumBy(ws.filter(inR).filter(w => w.type === 'IN' && w.fundedBy === 'OTHER'), w => w.amount);
    return { name:n, open, rin, office: round2(rin - own - oth), other: oth, own, rout, routOwn, close: round2(open + rin - rout + routOwn), owed };
  }).filter(x => x.open || x.rin || x.rout || x.owed).sort((a, b) => a.name.localeCompare(b.name));
  r.opening = sumBy(r.byPerson, x => x.open); r.received = sumBy(list.filter(w => w.type === 'IN'), w => w.amount);
  r.spent = sumBy(list.filter(w => w.type === 'OUT'), w => w.amount); r.closing = sumBy(r.byPerson, x => x.close);
  r.fromOffice = sumBy(r.byPerson, x => x.office); r.fromOther = sumBy(r.byPerson, x => x.other); r.ownMoney = sumBy(r.byPerson, x => x.own); r.owed = sumBy(r.byPerson, x => x.owed);
  const fund = {}; list.filter(w => w.type === 'OUT').forEach(w => { const k = w.costFund || 'Unassigned'; fund[k] = (fund[k] || 0) + w.amount; });
  r.byFund = Object.keys(fund).map(k => ({ name:k, total:fund[k] })).sort((a, b) => b.total - a.total);
  r.entries = list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt);
  return r;
}
function walletReportBody(r){
  const B = n => formatBDT(n);
  const logo = typeof REPORT_LOGO !== 'undefined' ? REPORT_LOGO : 'assets/logo-navy-sm.png';
  const back = `<a class="back" href="#w-top">↑ Back to Overview</a>`;
  const people = [...new Set(r.entries.map(w => w.ownerName || 'Unknown'))].sort((a, b) => a.localeCompare(b));
  const pid = n => 'wp-' + Math.max(0, people.indexOf(n));
  const funds = r.byFund.map(x => x.name);
  const fid = n => 'wf-' + Math.max(0, funds.indexOf(n));
  const kind = w => w.type === 'IN'
    ? (w.fundedBy === 'EMPLOYEE' ? 'Own money in' : w.fundedBy === 'OTHER' ? 'Money in (others)' : 'Money in (office)')
    : (isOwnOut(w) ? 'Spent (own money)' : 'Spent (wallet)');
  const owedTxt = w => w.fundedBy !== 'EMPLOYEE' ? '' : (w.repaidAt ? `<span class="g">Repaid ${formatDate(w.repaidAt)}${w.repaidByName ? ' by ' + esc(w.repaidByName) : ''}${w.repaidNote ? ' · ' + esc(w.repaidNote) : ''}</span>` : '<span class="am">Company owes</span>');
  const files = w => (w.files || []).length ? `<div style="margin-top:4px;">${w.files.map(a => !a.url ? `<span class="mut">📎 ${esc(a.name || 'file')}</span>`
      : isImgFile(a) ? `<a href="${a.url}" target="_blank" rel="noopener"><img class="thumb" src="${a.url}" alt="${esc(a.name || 'photo')}"></a>`
      : `<a class="lnk" href="${a.url}" target="_blank" rel="noopener">${isPdfFile(a) ? '📄' : '📎'} ${esc(a.name || 'file')}</a>`).join(' ')}</div>` : '';
  const details = w => `${w.type === 'IN' ? (w.fundedBy === 'OTHER' ? 'From <b>' + esc(w.source || '—') + '</b>' : w.fundedBy === 'EMPLOYEE' ? 'Own money of <b>' + esc(w.ownerName || '—') + '</b>' : 'From <b>Office</b>')
      : `${w.costFund ? `<a class="lnk" href="#${fid(w.costFund || 'Unassigned')}">${esc(w.costFund)}</a> · ` : ''}${esc(w.category)}${isOwnOut(w) ? ' · paid by <b>' + esc(w.source || w.ownerName || '—') + '</b> (own money)' : ''}`}
      ${w.description ? `<div>${esc(w.description)}</div>` : ''}
      ${w.notes ? `<div class="mut" style="font-size:11px;white-space:pre-wrap;"><b>Note:</b> ${esc(w.notes)}</div>` : ''}
      <div class="mut" style="font-size:11px;">${esc(METHODS[w.method] || w.method || '')}${w.createdByName ? ' · entered by ' + esc(w.createdByName) : ''} ${owedTxt(w)}</div>
      ${files(w)}`;
  const nFiles = sumBy(r.entries, w => (w.files || []).length);
  const K = [
    { l:'Opening Balance', v:r.opening, s:'With people at start', c:'', t:'w-person' },
    { l:'Money Given', v:r.received, s:'Received into wallets', c:'pos', t:'w-register' },
    { l:'Spent', v:r.spent, s:'From wallets & own money', c:'neg', t:'w-fund' },
    { l:'Closing Balance', v:r.closing, s:'Still with people', c:'info', t:'w-person' },
    { l:'From Office', v:r.fromOffice, s:'Company money given', c:'pos', t:'w-register' },
    { l:'From Others', v:r.fromOther, s:'e.g. CTO, client', c:'pos', t:'w-register' },
    { l:'Own Money Put In', v:r.ownMoney, s:"People's own money", c:'warn', t:'w-owed' },
    { l:'Company Owes', v:r.owed, s:'Own money not repaid (as of ' + formatDate(r.to) + ')', c:'neg', t:'w-owed' },
  ];
  const owedList = r.entries.filter(w => w.fundedBy === 'EMPLOYEE');
  return `
    <div id="w-top" class="rpt-head"><img src="${logo}" alt="NidusLab" style="width:46px;height:46px;">
      <div><h1 class="rpt-title">NidusLab — Advance Wallet Summary</h1>
      <div class="meta">Period: <b>${esc(r.label)}</b>${r.filterNote ? ' · ' + esc(r.filterNote) : ''} · Generated: ${new Date().toLocaleString('en-GB')}</div></div></div>
    <section id="w-over" style="padding-top:12px;">
      <h2>1. Overview <span class="hint-click">— click a card to jump to its details</span></h2>
      <div class="kpis">${K.map(k => `<a class="k ${k.c}" href="#${k.t}"><div class="l">${k.l}</div><div class="v">${B(k.v)}</div><div class="s">${k.s}</div><div class="c">View details ▸</div></a>`).join('')}</div>
      <div class="toc"><b style="margin-right:10px;">Contents:</b>
        <a href="#w-person">2. By Person</a><a href="#w-fund">3. By Cost Fund</a><a href="#w-owed">4. Own Money &amp; Company Owes</a><a href="#w-register">5. Wallet Register (notes &amp; ${nFiles} attachment${nFiles === 1 ? '' : 's'})</a></div>
      <p class="mut" style="font-size:12px;">Advance wallet money is tracked separately from company cash, expenses and reimbursement requests.</p>
    </section>
    <section id="w-person"><h2>2. By Person <span class="hint-click">— click a name to see that person's entries</span></h2><div class="tw"><table>
      <thead><tr><th>Person</th><th class="r">Opening</th><th class="r">From Office</th><th class="r">From Others</th><th class="r">Own Money</th><th class="r">Spent</th><th class="r">Closing</th><th class="r">Company Owes</th></tr></thead><tbody>
      ${r.byPerson.length ? r.byPerson.map(x => `<tr><td><a class="lnk" href="#${pid(x.name)}">▸ ${esc(x.name)}</a></td><td class="r">${B(x.open)}</td><td class="r g">${B(x.office)}</td><td class="r g">${B(x.other)}</td><td class="r g">${B(x.own)}</td><td class="r rd">${B(x.rout)}</td><td class="r"><b>${B(x.close)}</b></td><td class="r am">${B(x.owed)}</td></tr>`).join('')
        + `<tr class="tot"><td>Total</td><td class="r">${B(r.opening)}</td><td class="r">${B(r.fromOffice)}</td><td class="r">${B(r.fromOther)}</td><td class="r">${B(r.ownMoney)}</td><td class="r">${B(sumBy(r.byPerson, x => x.rout))}</td><td class="r">${B(r.closing)}</td><td class="r">${B(r.owed)}</td></tr>` : '<tr><td colspan="8" class="mut">No wallet activity.</td></tr>'}
      </tbody></table></div>${back}</section>
    <section id="w-fund"><h2>3. Spent by Cost Fund (product) <span class="hint-click">— click a cost fund to see its expenses</span></h2><div class="tw"><table>
      <thead><tr><th>Cost Fund</th><th class="r">#</th><th class="r">Spent</th></tr></thead><tbody>
      ${r.byFund.length ? r.byFund.map(x => `<tr><td><a class="lnk" href="#${fid(x.name)}">▸ ${esc(x.name)}</a></td><td class="r">${r.entries.filter(w => w.type === 'OUT' && (w.costFund || 'Unassigned') === x.name).length}</td><td class="r"><b>${B(x.total)}</b></td></tr>`).join('') : '<tr><td colspan="3" class="mut">No wallet expenses.</td></tr>'}
      </tbody></table></div>
      ${r.byFund.map(x => `<h3 id="${fid(x.name)}">${esc(x.name)} — ${B(x.total)} <a class="back" style="margin:0 0 0 8px;font-weight:600;" href="#w-fund">↑ cost funds</a></h3>
        <div class="tw"><table><thead><tr><th>Date</th><th>Person</th><th>Details</th><th class="r">Spent</th></tr></thead><tbody>
        ${r.entries.filter(w => w.type === 'OUT' && (w.costFund || 'Unassigned') === x.name).map(w => `<tr><td>${formatDate(w.date)}</td><td>${esc(w.ownerName || '—')}</td><td>${details(w)}</td><td class="r rd">${B(w.amount)}</td></tr>`).join('')}
        </tbody></table></div>`).join('')}
      ${back}</section>
    <section id="w-owed"><h2>4. Own Money &amp; Company Owes</h2><div class="tw"><table>
      <thead><tr><th>Date</th><th>Person</th><th>Type</th><th>Details</th><th class="r">Amount</th></tr></thead><tbody>
      ${owedList.length ? owedList.map(w => `<tr><td>${formatDate(w.date)}</td><td>${esc(w.ownerName || '—')}</td><td>${kind(w)}</td><td>${details(w)}</td><td class="r ${w.repaidAt ? 'g' : 'am'}">${B(w.amount)}</td></tr>`).join('') : '<tr><td colspan="5" class="mut">No own-money entries in this period.</td></tr>'}
      </tbody></table></div>${back}</section>
    <section id="w-register"><h2>5. Wallet Register <span class="hint-click">— every entry with notes and attachments, by person</span></h2>
      ${people.length ? people.map(n => {
        const ws = r.entries.filter(w => (w.ownerName || 'Unknown') === n);
        const p = r.byPerson.find(x => x.name === n) || { open:0 };
        let bal = p.open;
        return `<h3 id="${pid(n)}">${esc(n)} <a class="back" style="margin:0 0 0 8px;font-weight:600;" href="#w-person">↑ people</a></h3>
          <div class="tw"><table><thead><tr><th>Date</th><th>Type</th><th>Details, notes &amp; attachments</th><th class="r">In</th><th class="r">Spent</th><th class="r">Balance</th></tr></thead><tbody>
          <tr><td>${formatDate(r.from)}</td><td class="mut" colspan="4">Opening balance</td><td class="r"><b>${B(p.open)}</b></td></tr>
          ${ws.map(w => { bal = round2(bal + wDelta(w)); return `<tr><td style="white-space:nowrap;">${formatDate(w.date)}</td><td>${kind(w)}</td><td>${details(w)}</td><td class="r g">${w.type === 'IN' ? B(w.amount) : ''}</td><td class="r rd">${w.type === 'OUT' ? B(w.amount) : ''}</td><td class="r"><b>${B(bal)}</b></td></tr>`; }).join('')}
          </tbody></table></div>`;
      }).join('') : '<p class="mut">No entries.</p>'}
      <p class="mut" style="font-size:11px;">Attachment links in a downloaded PDF stay valid for 7 days; download a fresh report for older links. Photos are embedded in the HTML download.</p>
      ${back}</section>`;
}
function walletPageReport(){
  const people = walletPeople(), pid = walletState.person || me.id;
  const name = (people.find(p => p.id === pid) || {}).name || me.name;
  const owner = W().find(w => w.ownerId === pid);
  return walletReport(periodRange(), owner ? (owner.ownerName || name) : name);
}
function summaryKindBar(){
  if (!isSuper()){ summaryState.kind = 'books'; return ''; }
  const k = summaryState.kind || 'books';
  return `<div class="row" style="margin-bottom:14px;gap:8px;">
    <button class="chip-btn ${k === 'books' ? 'on' : ''}" onclick="summaryState.kind='books';animNext=true;render()">Company Books &amp; Requests</button>
    <button class="chip-btn ${k === 'wallet' ? 'on' : ''}" onclick="summaryState.kind='wallet';animNext=true;render()">Advance Wallets</button></div>`;
}

/* ----- wallet: office money vs employee's own money ----- */
function walletFunded(){ const r = document.querySelector('input[name="wal_funded"]:checked'); return r ? r.value : 'OFFICE'; }
function setWalletFunded(v){
  v = ['EMPLOYEE', 'OTHER'].includes(v) ? v : 'OFFICE';
  const r = document.querySelector(`input[name="wal_funded"][value="${v}"]`); if (r) r.checked = true;
  $('wal_source_field').classList.toggle('hidden', v !== 'OTHER');
  $('wal_funded_hint').innerHTML = v === 'EMPLOYEE' ? 'Own money put into the wallet. The company <b>owes it back</b> until it is marked repaid (by you after you get it back, or by the Super Admin).'
    : v === 'OTHER' ? 'Write who gave the money.' : 'Money from the office / company.';
}
function markWalletRepaid(id){ openRepaidForm([id]); }

/* ----- clickable wallet cards: details + repay ----- */
function walletCtx(){
  const pid = walletState.person || me.id, pr = periodRange();
  const mine = W().filter(w => w.ownerId === pid);
  const inR = w => w.date >= pr.from && w.date <= pr.to;
  const name = (walletPeople().find(p => p.id === pid) || {}).name || me.name;
  return { pid, pr, mine, inR, name };
}
function walletLine(w){
  return `<tr><td style="white-space:nowrap;">${formatDate(w.date)}</td>
    <td>${w.type === 'IN' ? (w.fundedBy === 'EMPLOYEE' ? 'Own money in' : w.fundedBy === 'OTHER' ? 'From ' + esc(w.source || '—') : 'From Office') : (isOwnOut(w) ? 'Spent (own money)' : 'Spent (wallet)')}
      ${w.type === 'OUT' ? `<div class="muted" style="font-size:11.5px;">${w.costFund ? esc(w.costFund) + ' · ' : ''}${esc(w.category)}</div>` : ''}</td>
    <td>${esc(w.description || '—')}${w.notes ? `<div class="muted" style="font-size:11.5px;white-space:pre-wrap;">${esc(w.notes)}</div>` : ''}${w.files.filter(a => a.url).length ? `<div style="font-size:12px;">${w.files.filter(a => a.url).map(a => `<a href="${a.url}" target="_blank" rel="noopener">📎 ${esc((a.name || 'file').slice(0, 24))}</a>`).join(' ')}</div>` : ''}</td>
    <td class="num ${w.type === 'IN' ? 'green' : 'red'}"><b>${formatBDT(w.amount)}</b></td></tr>`;
}
function walletTable(list, empty){
  return `<table><thead><tr><th>Date</th><th>Type</th><th>Details</th><th class="num">Amount</th></tr></thead><tbody>${list.length ? list.map(walletLine).join('') + `<tr class="total-row"><td colspan="3">Total</td><td class="num">${formatBDT(sumBy(list, w => w.amount))}</td></tr>` : `<tr><td colspan="4" class="empty">${empty}</td></tr>`}</tbody></table>`;
}
function walletCardDetail(kind){
  const { pid, pr, mine, inR, name } = walletCtx();
  const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt;
  let title = '', intro = '', body = '';
  if (kind === 'opening'){
    const before = mine.filter(w => w.date < pr.from).sort(byDate);
    const v = pr.all ? 0 : walletBalance(pid, addDays(pr.from, -1));
    title = 'Opening Balance — ' + formatBDT(v);
    intro = pr.all ? 'All time starts at ৳0.' : `Money left in ${esc(name)}'s wallet before ${formatDate(pr.from)} = money in − spent from wallet (own-money spending is not counted).`;
    body = walletTable(before, 'No entries before this period.');
  } else if (kind === 'in'){
    const l = mine.filter(inR).filter(w => w.type === 'IN').sort(byDate);
    title = 'Money Received — ' + formatBDT(sumBy(l, w => w.amount));
    const s = k => formatBDT(sumBy(l.filter(w => w.fundedBy === k), w => w.amount));
    intro = `From Office ${s('OFFICE')} · From Others ${s('OTHER')} · Own money ${s('EMPLOYEE')} (${esc(pr.label)})`;
    body = walletTable(l, 'No money received in this period.');
  } else if (kind === 'out'){
    const l = mine.filter(inR).filter(w => w.type === 'OUT').sort(byDate);
    const own = sumBy(l.filter(isOwnOut), w => w.amount);
    title = 'Spent — ' + formatBDT(sumBy(l, w => w.amount));
    intro = `${formatBDT(sumBy(l, w => w.amount) - own)} from the wallet · ${formatBDT(own)} with own money (${esc(pr.label)})`;
    body = walletTable(l, 'Nothing spent in this period.');
  } else if (kind === 'owed'){ openRepaidForm([]); return; }
  else if (kind === 'balance'){
    const op = pr.all ? 0 : walletBalance(pid, addDays(pr.from, -1));
    const l = mine.filter(inR);
    const rin = sumBy(l.filter(w => w.type === 'IN'), w => w.amount), rw = sumBy(l.filter(w => w.type === 'OUT' && !isOwnOut(w)), w => w.amount);
    title = 'Balance in Hand — ' + formatBDT(round2(op + rin - rw));
    intro = 'How the balance is worked out:';
    body = `<table><tbody>
      <tr><td>Opening balance</td><td class="num">${formatBDT(op)}</td></tr>
      <tr><td>+ Money received</td><td class="num green">+ ${formatBDT(rin)}</td></tr>
      <tr><td>− Spent from the wallet</td><td class="num red">− ${formatBDT(rw)}</td></tr>
      <tr class="total-row"><td>Balance in hand (${esc(pr.label)})</td><td class="num">${formatBDT(round2(op + rin - rw))}</td></tr>
      <tr><td class="muted" colspan="2">Spending with own money does not reduce the wallet; it shows under Company Owes.</td></tr></tbody></table>`;
  }
  $('detailContent').innerHTML = `<h2 style="margin-bottom:4px;">${title}</h2><p class="muted" style="margin-top:0;">${intro}</p><div style="overflow-x:auto;">${body}</div>
    <div class="modal-actions"><button class="btn secondary" onclick="closeModal('detailModal')">Close</button></div>`;
  openModal('detailModal');
}
function openRepaidForm(ids){
  const { pid, name } = walletCtx();
  const target = ids.length ? W().find(w => w.id === ids[0]) : null;
  const owner = target ? target.ownerId : pid;
  const owed = W().filter(w => w.ownerId === owner && w.fundedBy === 'EMPLOYEE' && !w.repaidAt).sort((a, b) => a.date < b.date ? -1 : 1);
  const paid = W().filter(w => w.ownerId === owner && w.fundedBy === 'EMPLOYEE' && w.repaidAt).sort((a, b) => a.repaidAt < b.repaidAt ? 1 : -1).slice(0, 20);
  const canRepay = isSuper() || owner === me.id;
  const who = target ? (target.ownerName || name) : name;
  $('detailContent').innerHTML = `<h2 style="margin-bottom:4px;">Company Owes — ${formatBDT(sumBy(owed, w => w.amount))}</h2>
    <p class="muted" style="margin-top:0;">Own money of <b>${esc(who)}</b> not paid back yet. ${canRepay && owed.length ? 'Tick what was paid back, set the date and save.' : ''}</p>
    <div style="overflow-x:auto;"><table><thead><tr>${canRepay ? '<th></th>' : ''}<th>Date</th><th>Type</th><th>Details</th><th class="num">Amount</th></tr></thead><tbody>
    ${owed.length ? owed.map(w => `<tr>${canRepay ? `<td><input type="checkbox" class="rp-chk" value="${w.id}" ${!ids.length || ids.includes(w.id) ? 'checked' : ''} onchange="repaidTotal()"></td>` : ''}<td style="white-space:nowrap;">${formatDate(w.date)}</td><td>${w.type === 'IN' ? 'Own money in' : 'Spent (own money)'}</td><td>${esc(w.description || w.category || '—')}${w.notes ? `<div class="muted" style="font-size:11.5px;">${esc(w.notes)}</div>` : ''}</td><td class="num"><b>${formatBDT(w.amount)}</b></td></tr>`).join('')
      : `<tr><td colspan="5" class="empty">Nothing owed. 🎉</td></tr>`}
    </tbody></table></div>
    ${canRepay && owed.length ? `<div class="field-row" style="margin-top:14px;">
      <div class="field"><label>Repaid on</label><input type="date" id="rp_date" value="${todayStr()}"></div>
      <div class="field"><label>Note (optional)</label><input type="text" id="rp_note" placeholder="e.g. bKash, cash, bank"></div></div>
      <div class="calc-box" id="rp_total"></div><div id="rp_error" class="auth-err"></div>` : ''}
    ${paid.length ? `<h3 style="margin-top:16px;">Already repaid</h3><div style="overflow-x:auto;"><table><tbody>${paid.map(w => `<tr><td>${formatDate(w.date)}</td><td>${esc(w.description || w.category || (w.type === 'IN' ? 'Own money in' : '—'))}</td><td class="num">${formatBDT(w.amount)}</td><td><span class="badge-status badge-reimbursed">Repaid ${formatDate(w.repaidAt)}</span>${w.repaidByName ? ` <span class="muted" style="font-size:11px;">by ${esc(w.repaidByName)}</span>` : ''}${w.repaidNote ? `<div class="muted" style="font-size:11px;">${esc(w.repaidNote)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="modal-actions">${canRepay && owed.length ? `<button class="btn success" id="rpBtn" onclick="confirmRepaid()">✓ Mark selected as repaid</button>` : ''}<button class="btn secondary" onclick="closeModal('detailModal')">Close</button></div>`;
  openModal('detailModal'); repaidTotal();
}
function repaidTotal(){
  const box = $('rp_total'); if (!box) return;
  const ids = [...document.querySelectorAll('.rp-chk:checked')].map(c => c.value);
  box.innerHTML = `Selected: <b>${ids.length}</b> item(s) · <b>${formatBDT(sumBy(W().filter(w => ids.includes(w.id)), w => w.amount))}</b>`;
}
async function confirmRepaid(){
  const ids = [...document.querySelectorAll('.rp-chk:checked')].map(c => c.value);
  const d = $('rp_date').value, note = $('rp_note').value.trim();
  if (!ids.length){ $('rp_error').textContent = 'Tick at least one item.'; return; }
  if (!d){ $('rp_error').textContent = 'Choose the repaid date.'; return; }
  const btn = $('rpBtn'); setBusy(btn, true, 'Saving…');
  const { error } = await sb.from('fin_wallet').update({ repaid_at: d, repaid_note: note }).in('id', ids);
  setBusy(btn, false);
  if (error){ $('rp_error').textContent = 'Could not save: ' + error.message; return; }
  closeModal('detailModal'); toast(`Marked ${ids.length} item(s) as repaid.`);
  await reloadData(true); animNext = false; render();
}

/* ----- wallet expense: paid from office (wallet) or the account holder's own money ----- */
function walletPaidFrom(){ const r = document.querySelector('input[name="wal_paidfrom"]:checked'); return r && r.value === 'EMPLOYEE' ? 'EMPLOYEE' : 'OFFICE'; }
function setWalletPaidFrom(v){
  const r = document.querySelector(`input[name="wal_paidfrom"][value="${v === 'EMPLOYEE' ? 'EMPLOYEE' : 'OFFICE'}"]`); if (r) r.checked = true;
  $('wal_paidfrom_hint').innerHTML = v === 'EMPLOYEE' ? 'Paid with own money: the wallet balance does not change and the company <b>owes it back</b>.' : 'Paid from the office money in this wallet.';
  updateWalletPreview();
}

/* ----- category search box shows only when "Others" is picked ----- */
function walletCatChanged(keepSearch){
  const o = $('wal_category').value === 'OTHERS';
  $('wal_cat_other_field').classList.toggle('hidden', !o);
  $('wal_cat_search').classList.toggle('hidden', !o);
  if (!o && !keepSearch && $('wal_cat_search').value){ $('wal_cat_search').value = ''; const cur = $('wal_category').value; $('wal_category').innerHTML = categoryOptionsHtml(EXPENSE_CATEGORIES); $('wal_category').value = cur; }
}
function onCategoryChange(){
  const o = $('exp_category').value === 'OTHERS';
  $('exp_category_other_field').classList.toggle('hidden', !o);
  const s = $('exp_cat_search'); if (!s) return;
  s.classList.toggle('hidden', !o);
  if (!o && s.value){ s.value = ''; const cur = $('exp_category').value; $('exp_category').innerHTML = categoryOptionsHtml(EXPENSE_CATEGORIES); $('exp_category').value = cur; }
}

/* ----- split: company pays what is in hand, the rest by a chosen person ----- */
function syncSplit(rest, avail){
  const box = $('exp_split_field'); if (!box) return;
  const show = rest > 0 && canWrite();
  box.classList.toggle('hidden', !show);
  if (!show) return;
  $('exp_split_label').innerHTML = `Who paid the remaining <b>${formatBDT(rest)}</b>? <span style="color:var(--rose,#e5484d);">*</span>`;
  const sel = $('exp_split_person'), cur = sel.value;
  const names = members.map(m => m.name);
  if (!sel.options.length || sel.dataset.n !== names.join('|')){
    sel.innerHTML = '<option value="">— choose person —</option>' + names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    sel.dataset.n = names.join('|'); sel.value = names.includes(cur) ? cur : '';
  }
  renderSplitChips();
}
function renderSplitChips(){
  const sel = $('exp_split_person'), box = $('exp_split_chips'); if (!sel || !box) return;
  box.innerHTML = [...sel.options].filter(o => o.value).map(o => `<button type="button" class="chip-btn ${o.value === sel.value ? 'on' : ''}" onclick="document.getElementById('exp_split_person').value=${esc(JSON.stringify(o.value))};renderSplitChips()">${esc(o.value)}</button>`).join('');
}
