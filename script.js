// CONFIGURAÇÃO FIREBASE - Credenciais de Pedro inseridas
const firebaseConfig = {
  apiKey: "AIzaSyCW0OxMRvZm6bJrJeAdWGNHCHDs7jE5bj8",
  authDomain: "wallet-trading-6d33a.firebaseapp.com",
  databaseURL: "https://wallet-trading-6d33a-default-rtdb.firebaseio.com",
  projectId: "wallet-trading-6d33a",
  storageBucket: "wallet-trading-6d33a.firebasestorage.app",
  messagingSenderId: "872570842129",
  appId: "1:872570842129:web:29a2f288453ee5bbabd5b0"
};

// Inicializa Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.database();

let history = [];
let registeredWallets = [];
let monthlyGoal = 5000;
let currentDate = new Date();
let capitalChart, emotionChart, assetChart;

// ESCUTA EM TEMPO REAL: Sincronização Celular e PC
db.ref('ktrader').on('value', (snapshot) => {
    const data = snapshot.val();
    if (data) {
        history = data.history || [];
        registeredWallets = data.wallets || [];
        monthlyGoal = data.goal || 5000;
        renderCalendar(); 
    }
});

// FUNÇÃO PARA SALVAR NA NUVEM
function syncToCloud() {
    db.ref('ktrader').set({
        history: history,
        wallets: registeredWallets,
        goal: monthlyGoal
    });
}

// --- TODAS AS FUNÇÕES DE INTERFACE (Gráficos e Calendário mantidos intactos) ---

function toggleMenu() { document.getElementById('sideMenu').classList.toggle('active'); }

function openGalleryModal() {
    const container = document.getElementById('galleryContainer'); container.innerHTML = '';
    const tradesWithImages = history.filter(h => h.screenshot);
    if (tradesWithImages.length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #555; padding: 40px;">Nenhuma imagem.</p>';
    } else {
        tradesWithImages.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
            const dateFmt = t.date.split('-').reverse().join('/');
            const liq = (parseFloat(t.result) - parseFloat(t.fees)).toFixed(2);
            const color = liq >= 0 ? 'var(--green)' : 'var(--red)';
            const item = document.createElement('div');
            item.className = 'gallery-item';
            item.onclick = () => window.open(t.screenshot);
            item.innerHTML = `<img src="${t.screenshot}"><div style="position:absolute; bottom:0; left:0; width:100%; background:rgba(0,0,0,0.7); padding:4px; font-size:0.5rem; text-align:center;"><span style="color:${color}">${liq}</span> | ${dateFmt}</div>`;
            container.appendChild(item);
        });
    }
    document.getElementById('galleryModal').style.display = 'block';
}

function updateWalletSelect() {
    const select = document.getElementById('modalWalletSelect');
    select.innerHTML = '<option value="" disabled selected>Selecionar Carteira</option>';
    const allWallets = [...new Set([...registeredWallets, ...history.map(h => h.wallet)])];
    allWallets.sort().forEach(w => { select.innerHTML += `<option value="${w}">${w}</option>`; });
}

function openAddWalletModal() {
    const modal = document.getElementById('walletEditModal');
    document.getElementById('walletEditTitle').innerText = "CRIAR NOVA CARTEIRA";
    document.getElementById('walletNameInput').value = "";
    document.getElementById('deleteWalletBtn').style.display = "none";
    document.getElementById('saveWalletBtn').onclick = () => {
        const name = document.getElementById('walletNameInput').value.trim();
        if (name && !registeredWallets.includes(name)) {
            registeredWallets.push(name); syncToCloud(); closeModal(); openWalletModal();
        }
    };
    modal.style.display = "block";
}

function openWalletModal() {
    const container = document.getElementById('walletCardsContainer'); container.innerHTML = '';
    const allWallets = [...new Set([...registeredWallets, ...history.map(h => h.wallet)])];
    const balances = {};
    allWallets.forEach(w => balances[w] = 0);
    history.forEach(h => {
        const res = parseFloat(h.result) || 0, fee = parseFloat(h.fees) || 0;
        balances[h.wallet] += (h.type === 'Aporte' ? res : h.type === 'Saque' ? -res : res - fee);
    });
    allWallets.forEach(w => {
        const val = balances[w] || 0;
        container.innerHTML += `<div style="background:#111; padding:12px; border-radius:10px; text-align:center; border: 1px solid #1a1a1a;">
            <p style="font-size:0.6rem; color:#888; margin:0;">${w}</p>
            <span style="font-weight:900; color:${val >= 0 ? 'var(--green)' : 'var(--red)'}">R$ ${val.toFixed(2)}</span>
        </div>`;
    });
    document.getElementById('walletModal').style.display = 'block';
}

function openDateModal() {
    const mSel = document.getElementById('selectMonth'), ySel = document.getElementById('selectYear');
    mSel.innerHTML = ''; ySel.innerHTML = '';
    ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"].forEach((m, i) => mSel.innerHTML += `<option value="${i}" ${i === currentDate.getMonth() ? 'selected' : ''}>${m}</option>`);
    const cy = new Date().getFullYear();
    for (let i = cy - 2; i <= cy + 2; i++) ySel.innerHTML += `<option value="${i}" ${i === cy ? 'selected' : ''}>${i}</option>`;
    document.getElementById('dateModal').style.display = 'block';
}

function applyNewDate() { currentDate = new Date(document.getElementById('selectYear').value, document.getElementById('selectMonth').value, 1); renderCalendar(); closeModal(); }

function renderCalendar() {
    const daysCont = document.getElementById('calendarDays'), monthLabel = document.getElementById('monthDisplay');
    const badgeBRL = document.getElementById('monthProfitBadge'), badgeUSD = document.getElementById('monthProfitBadgeUSD');
    if (!daysCont) return;
    daysCont.innerHTML = '';
    const year = currentDate.getFullYear(), month = currentDate.getMonth();
    monthLabel.innerText = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(currentDate);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let totalBRL = 0, totalUSD = 0;

    for (let d = 1; d <= daysInMonth; d++) {
        const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        let dBRL = 0, dUSD = 0, hBRL = false, hUSD = false;
        history.filter(h => h.date === dStr).forEach(t => {
            const liq = (t.type === 'Aporte' ? parseFloat(t.result) : t.type === 'Saque' ? -parseFloat(t.result) : parseFloat(t.result) - parseFloat(t.fees));
            if(t.currency === 'USD') { dUSD += liq; hUSD = true; } else { dBRL += liq; hBRL = true; }
        });
        totalBRL += dBRL; totalUSD += dUSD;
        const cell = document.createElement('div');
        cell.className = `day-cell ${(dBRL+dUSD) > 0 ? 'gain' : (dBRL+dUSD < 0 ? 'loss' : '')}`;
        cell.onclick = () => showDayDetails(dStr);
        cell.innerHTML = `<small>${d}</small>${hBRL ? `<div class="day-value">R$ ${dBRL.toFixed(0)}</div>` : ''}${hUSD ? `<div class="day-value" style="color:#00bfff;">$ ${dUSD.toFixed(0)}</div>` : ''}`;
        daysCont.appendChild(cell);
    }
    badgeBRL.innerText = `R$ ${totalBRL.toFixed(2)}`;
    badgeUSD.innerText = `$ ${totalUSD.toFixed(2)}`;
    updateDashboard(month, year);
}

function updateDashboard(m, y) {
    let gBRL = 0, lBRL = 0, gUSD = 0, lUSD = 0, tBRL = 0, wBRL = 0;
    const emotions = {"Calmo/Focado":0, "Ansioso":0, "Ganancioso":0, "Medo":0}, wallets = {};
    history.forEach(h => {
        const dt = new Date(h.date + 'T00:00:00');
        const liq = (h.type === 'Aporte' ? parseFloat(h.result) : h.type === 'Saque' ? -parseFloat(h.result) : parseFloat(h.result) - parseFloat(h.fees));
        wallets[h.wallet] = (wallets[h.wallet] || 0) + liq;
        if (dt.getMonth() === m && dt.getFullYear() === y) {
            if (h.currency === 'USD') { if(liq>0) gUSD+=liq; else lUSD+=Math.abs(liq); }
            else { if(liq>0) { gBRL+=liq; wBRL++; } else lBRL+=Math.abs(liq); tBRL++; }
            if(h.emotion) emotions[h.emotion]++;
        }
    });
    document.getElementById('totalGains').innerText = `R$ ${gBRL.toFixed(2)}`;
    document.getElementById('totalLosses').innerText = `R$ ${lBRL.toFixed(2)}`;
    document.getElementById('totalGainsUSD').innerText = `$ ${gUSD.toFixed(2)}`;
    document.getElementById('totalLossesUSD').innerText = `$ ${lUSD.toFixed(2)}`;
    document.getElementById('taxaAcerto').innerText = `${tBRL > 0 ? (wBRL/tBRL*100).toFixed(0) : 0}%`;
    updateGoalBar(gBRL - lBRL);
    updateCharts(emotions, wallets);
}

function updateCharts(em, wa) {
    const ctxE = document.getElementById('emotionChart').getContext('2d');
    if (emotionChart) emotionChart.destroy();
    emotionChart = new Chart(ctxE, { type: 'doughnut', data: { labels: Object.keys(em), datasets: [{ data: Object.values(em), backgroundColor: ['#00ff88', '#ff4d4d', '#ffaa00', '#00bfff'] }] }, options: { plugins: { legend: { display: false } } } });
    
    const ctxA = document.getElementById('assetChart').getContext('2d');
    if (assetChart) assetChart.destroy();
    const labels = Object.keys(wa).filter(k => wa[k] !== 0);
    assetChart = new Chart(ctxA, { type: 'pie', data: { labels: labels, datasets: [{ data: labels.map(l => Math.abs(wa[l])), backgroundColor: ['#800080', '#4B0082', '#000080'] }] }, options: { plugins: { legend: { display: false } } } });
    initLineChart();
}

function initLineChart() {
    const ctx = document.getElementById('capitalChart').getContext('2d'); if (!ctx) return;
    if (capitalChart) capitalChart.destroy();
    const curr = document.getElementById('chartCurrencySelector').value;
    let acc = 0; const pts = [];
    history.filter(h => (h.currency || 'BRL') === curr).sort((a,b) => new Date(a.date) - new Date(b.date)).forEach(h => {
        acc += (h.type === 'Aporte' ? parseFloat(h.result) : h.type === 'Saque' ? -parseFloat(h.result) : parseFloat(h.result) - parseFloat(h.fees));
        pts.push(acc);
    });
    capitalChart = new Chart(ctx, { type: 'line', data: { labels: pts.map((_,i)=>i), datasets: [{ data: pts, borderColor: '#00ff88', fill: true }] }, options: { scales: { x: { display: false } }, plugins: { legend: { display: false } } } });
}

function updateGoalBar(cur) {
    const perc = Math.min(100, Math.max(0, (cur / monthlyGoal) * 100));
    const bar = document.getElementById('goalProgressBar');
    if(bar) bar.style.width = `${perc}%`;
    const text = document.getElementById('goalPercent');
    if(text) text.innerText = `${perc.toFixed(1)}%`;
}

document.getElementById('modalTradeForm').onsubmit = function(e) {
    e.preventDefault();
    const save = (img = null) => {
        history.push({
            date: document.getElementById('modalTradeDate').value,
            wallet: document.getElementById('modalWalletSelect').value,
            currency: document.getElementById('modalCurrency').value,
            type: document.getElementById('modalEntryType').value,
            result: document.getElementById('modalTradeResult').value,
            risk: document.getElementById('modalTradeRisk').value,
            fees: document.getElementById('modalTradeFees').value,
            setup: document.getElementById('modalTradeSetup').value,
            time: document.getElementById('modalTradeTime').value,
            emotion: document.getElementById('modalTradeEmotion').value,
            note: document.getElementById('modalTradeNote').value,
            screenshot: img
        });
        syncToCloud(); 
        showDayDetails(document.getElementById('modalTradeDate').value);
    };
    const file = document.getElementById('modalTradeScreenshot').files[0];
    if (file) { const reader = new FileReader(); reader.onload = (ev) => save(ev.target.result); reader.readAsDataURL(file); } else save();
};

function showDayDetails(date) {
    const body = document.getElementById('modalBody'); document.getElementById('modalTradeDate').value = date;
    document.getElementById('modalTitle').innerText = date; updateWalletSelect();
    body.innerHTML = '';
    history.filter(h => h.date === date).forEach((t, i) => {
        const liq = (t.type === 'Aporte' ? parseFloat(t.result) : t.type === 'Saque' ? -parseFloat(t.result) : parseFloat(t.result) - parseFloat(t.fees));
        body.innerHTML += `<div style="padding:10px; border:1px solid #222; margin-bottom:5px;">
            ${t.setup} | <span style="color:${liq>=0?'#00ff88':'#ff4d4d'}">${liq}</span>
            <button onclick="deleteTrade('${date}', ${i})" style="float:right">X</button>
        </div>`;
    });
    document.getElementById('detailsModal').style.display = 'block';
}

function deleteTrade(date, idx) {
    const dayTrades = history.filter(h => h.date === date);
    const gIdx = history.indexOf(dayTrades[idx]);
    history.splice(gIdx, 1); syncToCloud(); showDayDetails(date);
}

function clearAllData() { history = []; registeredWallets = []; syncToCloud(); closeModal(); }
function closeModal() { document.querySelectorAll('.modal').forEach(m => m.style.display = 'none'); }
function toggleModalFormFields() { document.getElementById('modalOpFields').style.display = document.getElementById('modalEntryType').value === 'Operação' ? 'block' : 'none'; }
window.onclick = (e) => { if (e.target.className === 'modal') closeModal(); };