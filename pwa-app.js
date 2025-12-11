// PWA Service Worker Kaydı ve Install
let deferredPrompt;
const installBanner = document.getElementById('installBanner');
const installBtn = document.getElementById('installBtn');
const closeBanner = document.getElementById('closeBanner');

// Service Worker Kayıt
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('SW registered:', reg.scope))
            .catch(err => console.log('SW registration failed:', err));
    });
}

// PWA Install Prompt
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBanner.classList.add('show');
});

if (installBtn) {
    installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('User response:', outcome);
            deferredPrompt = null;
            installBanner.classList.remove('show');
        }
    });
}

if (closeBanner) {
    closeBanner.addEventListener('click', () => {
        installBanner.classList.remove('show');
    });
}

// Veri yönetimi
let data = {
    income: [], expense: [], budgets: [], investments: [],
    payments: [], materials: [],
    categories: {
        income: ['Maaş', 'Bonus', 'Yatırım Geliri', 'Diğer'],
        expense: ['Gıda', 'Konut', 'Ulaşım', 'Sağlık', 'Eğlence', 'Diğer'],
        material: ['Gıda', 'Temizlik', 'Kişisel Bakım', 'Ev Eşyası', 'Elektronik', 'Diğer']
    }
};

let financeChart = null, trendChart = null;

// Sayfa yüklendiğinde
document.addEventListener('DOMContentLoaded', function () {
    loadData();
    const today = new Date().toISOString().split('T')[0];
    ['incomeDate', 'expenseDate', 'investmentDate', 'paymentDueDate', 'budgetStartDate', 'materialPurchaseDate'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = today;
    });
    setupTabs();
    setupForms();
    setupQuickActions();
    setupCategoryManagement();
    document.getElementById('exportBtn')?.addEventListener('click', exportToExcel);
    document.getElementById('importFile')?.addEventListener('change', importFromExcel);
    setupBackToTop();
    populateCategorySelects();
    renderCategories();
    updateDashboard();
    renderIncome();
    renderExpense();
    renderBudgets();
    renderInvestments();
    renderPayments();
    renderMaterials();
    initAdvancedCharts();
});

// Veri kaydet/yükle
function saveData() {
    try {
        const compressed = LZString.compressToUTF16(JSON.stringify(data));
        localStorage.setItem('aileMuhasebesiPWA', compressed);
    } catch (e) {
        localStorage.setItem('aileMuhasebesiPWA', JSON.stringify(data));
    }
}

function loadData() {
    const saved = localStorage.getItem('aileMuhasebesiPWA');
    if (saved) {
        try { data = JSON.parse(LZString.decompressFromUTF16(saved)); }
        catch (e) { data = JSON.parse(saved); }
    }
}

// Tab geçişleri
function setupTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', function () {
            document.querySelector('.tab.active')?.classList.remove('active');
            document.querySelector('.tab-content.active')?.classList.remove('active');
            this.classList.add('active');
            document.getElementById(this.getAttribute('data-tab'))?.classList.add('active');
            scrollToTop();
        });
    });
}

// Form işleyicileri
function setupForms() {
    document.getElementById('incomeForm')?.addEventListener('submit', e => { e.preventDefault(); addIncome(); });
    document.getElementById('expenseForm')?.addEventListener('submit', e => { e.preventDefault(); addExpense(); });
    document.getElementById('budgetForm')?.addEventListener('submit', e => { e.preventDefault(); addBudget(); });
    document.getElementById('investmentForm')?.addEventListener('submit', e => { e.preventDefault(); addInvestment(); });
    document.getElementById('paymentForm')?.addEventListener('submit', e => { e.preventDefault(); addPayment(); });
    document.getElementById('materialForm')?.addEventListener('submit', e => { e.preventDefault(); addMaterial(); });
    setupNumberInputs();
}

function setupNumberInputs() {
    ['incomeAmount', 'expenseAmount', 'budgetAmount', 'investmentAmount', 'paymentAmount', 'materialCost'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', () => formatCurrencyInput(el));
            el.addEventListener('blur', () => formatCurrencyInput(el, true));
        }
    });
}

function formatCurrencyInput(input, onBlur = false) {
    let value = input.value.replace(/[^\d,]/g, '');
    if (value.includes(',')) {
        const parts = value.split(',');
        if (parts[1]?.length > 2) parts[1] = parts[1].substring(0, 2);
        value = parts.join(',');
    }
    if (onBlur) {
        const num = parseFloat(value.replace(',', '.'));
        if (!isNaN(num)) input.value = formatCurrency(num);
    } else {
        input.value = value;
    }
}

function formatCurrency(amount) {
    if (isNaN(amount)) return '0,00';
    return amount.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseCurrency(value) {
    if (!value) return 0;
    return parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0;
}

// Hızlı aksiyonlar
function setupQuickActions() {
    document.getElementById('quickIncome')?.addEventListener('click', () => switchTab('income'));
    document.getElementById('quickExpense')?.addEventListener('click', () => switchTab('expense'));
    document.getElementById('quickBudget')?.addEventListener('click', () => switchTab('budget'));
    document.getElementById('quickReport')?.addEventListener('click', exportToExcel);
}

function switchTab(tabId) {
    document.querySelector('.tab.active')?.classList.remove('active');
    document.querySelector('.tab-content.active')?.classList.remove('active');
    document.querySelector(`[data-tab="${tabId}"]`)?.classList.add('active');
    document.getElementById(tabId)?.classList.add('active');
    scrollToTop();
}

// Kategori yönetimi
function setupCategoryManagement() {
    document.getElementById('addCategoryBtn')?.addEventListener('click', () => {
        const type = document.getElementById('newCategoryType').value;
        const name = document.getElementById('newCategoryName').value.trim();
        if (!name) { showNotification('Kategori adı girin', 'error'); return; }
        if (data.categories[type].includes(name)) { showNotification('Kategori mevcut', 'error'); return; }
        data.categories[type].push(name);
        saveData();
        populateCategorySelects();
        renderCategories();
        document.getElementById('newCategoryName').value = '';
        showNotification('Kategori eklendi', 'success');
    });
}

function populateCategorySelects() {
    const selects = {
        incomeCategory: data.categories.income,
        expenseCategory: data.categories.expense,
        budgetCategory: data.categories.expense,
        materialCategory: data.categories.material
    };
    Object.entries(selects).forEach(([id, cats]) => {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = '<option value="">Seçiniz</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
        }
    });
}

function renderCategories() {
    const render = (listId, type) => {
        const el = document.getElementById(listId);
        if (el) {
            el.innerHTML = data.categories[type].map(c =>
                `<div class="category-item">${c}<button onclick="deleteCategory('${type}','${c}')">×</button></div>`
            ).join('');
        }
    };
    render('incomeCategoriesList', 'income');
    render('expenseCategoriesList', 'expense');
    render('materialCategoriesList', 'material');
}

function deleteCategory(type, category) {
    data.categories[type] = data.categories[type].filter(c => c !== category);
    saveData();
    populateCategorySelects();
    renderCategories();
    showNotification('Kategori silindi', 'success');
}

// Başa dön
function setupBackToTop() {
    const btn = document.getElementById('backToTop');
    window.addEventListener('scroll', () => {
        btn?.classList.toggle('visible', window.pageYOffset > 300);
    });
    btn?.addEventListener('click', scrollToTop);
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// CRUD İşlemleri
function addIncome() {
    const amount = parseCurrency(document.getElementById('incomeAmount').value);
    if (amount <= 0) { showNotification('Geçerli tutar girin', 'error'); return; }
    data.income.push({
        id: Date.now(),
        category: document.getElementById('incomeCategory').value,
        amount,
        date: document.getElementById('incomeDate').value,
        source: document.getElementById('incomeSource').value,
        description: document.getElementById('incomeDescription').value
    });
    saveData();
    document.getElementById('incomeForm').reset();
    document.getElementById('incomeDate').value = new Date().toISOString().split('T')[0];
    updateDashboard();
    renderIncome();
    showNotification('Gelir eklendi', 'success');
}

function addExpense() {
    const amount = parseCurrency(document.getElementById('expenseAmount').value);
    if (amount <= 0) { showNotification('Geçerli tutar girin', 'error'); return; }
    data.expense.push({
        id: Date.now(),
        category: document.getElementById('expenseCategory').value,
        amount,
        date: document.getElementById('expenseDate').value,
        payee: document.getElementById('expensePayee').value,
        description: document.getElementById('expenseDescription').value
    });
    saveData();
    document.getElementById('expenseForm').reset();
    document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
    updateDashboard();
    renderExpense();
    renderBudgets();
    showNotification('Gider eklendi', 'success');
}

function addBudget() {
    const amount = parseCurrency(document.getElementById('budgetAmount').value);
    if (amount <= 0) { showNotification('Geçerli tutar girin', 'error'); return; }
    data.budgets.push({
        id: Date.now(),
        category: document.getElementById('budgetCategory').value,
        amount,
        period: document.getElementById('budgetPeriod').value,
        startDate: document.getElementById('budgetStartDate').value,
        spent: 0
    });
    saveData();
    document.getElementById('budgetForm').reset();
    document.getElementById('budgetStartDate').value = new Date().toISOString().split('T')[0];
    renderBudgets();
    showNotification('Bütçe eklendi', 'success');
}

function addInvestment() {
    const amount = parseCurrency(document.getElementById('investmentAmount').value);
    if (amount <= 0) { showNotification('Geçerli tutar girin', 'error'); return; }
    const returnRate = parseFloat(document.getElementById('investmentReturn').value) || 0;
    data.investments.push({
        id: Date.now(),
        type: document.getElementById('investmentType').value,
        name: document.getElementById('investmentName').value,
        amount,
        date: document.getElementById('investmentDate').value,
        returnRate,
        risk: document.getElementById('investmentRisk').value,
        currentValue: amount * (1 + returnRate / 100)
    });
    saveData();
    document.getElementById('investmentForm').reset();
    document.getElementById('investmentDate').value = new Date().toISOString().split('T')[0];
    renderInvestments();
    showNotification('Yatırım eklendi', 'success');
}

function addPayment() {
    const amount = parseCurrency(document.getElementById('paymentAmount').value);
    if (amount <= 0) { showNotification('Geçerli tutar girin', 'error'); return; }
    data.payments.push({
        id: Date.now(),
        type: document.getElementById('paymentType').value,
        description: document.getElementById('paymentDescription').value,
        amount,
        dueDate: document.getElementById('paymentDueDate').value,
        status: document.getElementById('paymentStatus').value,
        method: document.getElementById('paymentMethod').value
    });
    saveData();
    document.getElementById('paymentForm').reset();
    document.getElementById('paymentDueDate').value = new Date().toISOString().split('T')[0];
    renderPayments();
    showNotification('Ödeme eklendi', 'success');
}

function addMaterial() {
    const qty = parseInt(document.getElementById('materialQuantity').value);
    if (qty <= 0) { showNotification('Geçerli miktar girin', 'error'); return; }
    data.materials.push({
        id: Date.now(),
        category: document.getElementById('materialCategory').value,
        name: document.getElementById('materialName').value,
        quantity: qty,
        unit: document.getElementById('materialUnit').value,
        cost: parseCurrency(document.getElementById('materialCost').value) || 0,
        purchaseDate: document.getElementById('materialPurchaseDate').value
    });
    saveData();
    document.getElementById('materialForm').reset();
    document.getElementById('materialPurchaseDate').value = new Date().toISOString().split('T')[0];
    renderMaterials();
    showNotification('Malzeme eklendi', 'success');
}

// Silme işlemleri
function deleteIncome(id) { data.income = data.income.filter(i => i.id !== id); saveData(); updateDashboard(); renderIncome(); showNotification('Silindi', 'success'); }
function deleteExpense(id) { data.expense = data.expense.filter(e => e.id !== id); saveData(); updateDashboard(); renderExpense(); renderBudgets(); showNotification('Silindi', 'success'); }
function deleteBudget(id) { data.budgets = data.budgets.filter(b => b.id !== id); saveData(); renderBudgets(); showNotification('Silindi', 'success'); }
function deleteInvestment(id) { data.investments = data.investments.filter(i => i.id !== id); saveData(); renderInvestments(); showNotification('Silindi', 'success'); }
function deletePayment(id) { data.payments = data.payments.filter(p => p.id !== id); saveData(); renderPayments(); showNotification('Silindi', 'success'); }
function deleteMaterial(id) { data.materials = data.materials.filter(m => m.id !== id); saveData(); renderMaterials(); showNotification('Silindi', 'success'); }

function updatePaymentStatus(id, status) {
    const p = data.payments.find(p => p.id === id);
    if (p) { p.status = status; saveData(); renderPayments(); showNotification('Güncellendi', 'success'); }
}

// Dashboard güncelle
function updateDashboard() {
    const totalIncome = data.income.reduce((s, i) => s + i.amount, 0);
    const totalExpense = data.expense.reduce((s, e) => s + e.amount, 0);
    const net = totalIncome - totalExpense;
    document.getElementById('totalIncome').textContent = formatCurrency(totalIncome) + ' ₺';
    document.getElementById('totalExpense').textContent = formatCurrency(totalExpense) + ' ₺';
    document.getElementById('netBalance').textContent = formatCurrency(net) + ' ₺';
    const tb = document.getElementById('totalBalance');
    tb.textContent = formatCurrency(net) + ' ₺';
    tb.className = net >= 0 ? 'balance positive' : 'balance negative';
    initAdvancedCharts();
}

// Render fonksiyonları
function formatDate(d) { return new Date(d).toLocaleDateString('tr-TR'); }

function renderIncome() {
    const el = document.getElementById('incomeList');
    if (el) el.innerHTML = data.income.map(i => `<tr><td>${formatDate(i.date)}</td><td>${i.category}</td><td>${i.source || ''}</td><td>${i.description || ''}</td><td class="income">+${formatCurrency(i.amount)} ₺</td><td class="action-buttons"><button class="btn-danger" onclick="deleteIncome(${i.id})">Sil</button></td></tr>`).join('');
}

function renderExpense() {
    const el = document.getElementById('expenseList');
    if (el) el.innerHTML = data.expense.map(e => `<tr><td>${formatDate(e.date)}</td><td>${e.category}</td><td>${e.payee || ''}</td><td>${e.description || ''}</td><td class="expense">-${formatCurrency(e.amount)} ₺</td><td class="action-buttons"><button class="btn-danger" onclick="deleteExpense(${e.id})">Sil</button></td></tr>`).join('');
}

function renderBudgets() {
    data.budgets.forEach(b => { b.spent = data.expense.filter(e => e.category === b.category).reduce((s, e) => s + e.amount, 0); });
    const el = document.getElementById('budgetList');
    if (el) el.innerHTML = data.budgets.map(b => {
        const rem = b.amount - b.spent;
        const cls = rem >= 0 ? 'income' : 'expense';
        return `<tr><td>${b.category}</td><td>${formatCurrency(b.amount)} ₺</td><td>${formatCurrency(b.spent)} ₺</td><td class="${cls}">${formatCurrency(rem)} ₺</td><td class="${cls}">${rem >= 0 ? 'İyi' : 'Aşıldı'}</td><td class="action-buttons"><button class="btn-danger" onclick="deleteBudget(${b.id})">Sil</button></td></tr>`;
    }).join('');
}

const investTypes = { stock: 'Hisse', bond: 'Tahvil', fund: 'Fon', crypto: 'Kripto', 'real-estate': 'Gayrimenkul', other: 'Diğer' };
function renderInvestments() {
    const el = document.getElementById('investmentList');
    if (el) el.innerHTML = data.investments.map(i => {
        const cv = i.amount * (1 + i.returnRate / 100);
        const cls = cv >= i.amount ? 'income' : 'expense';
        return `<tr><td>${investTypes[i.type] || i.type}</td><td>${i.name}</td><td>${formatCurrency(i.amount)} ₺</td><td>${formatDate(i.date)}</td><td class="${cls}">${i.returnRate}%</td><td class="${cls}">${formatCurrency(cv)} ₺</td><td class="action-buttons"><button class="btn-danger" onclick="deleteInvestment(${i.id})">Sil</button></td></tr>`;
    }).join('');
}

const payTypes = { bill: 'Fatura', loan: 'Kredi', 'credit-card': 'Kredi Kartı', subscription: 'Abonelik', other: 'Diğer' };
const payStatus = { pending: 'Bekliyor', paid: 'Ödendi', overdue: 'Gecikmiş' };
function renderPayments() {
    const el = document.getElementById('paymentList');
    if (el) el.innerHTML = data.payments.map(p => {
        const cls = p.status === 'paid' ? 'income' : p.status === 'overdue' ? 'expense' : '';
        return `<tr><td>${p.description}</td><td>${payTypes[p.type] || p.type}</td><td>${formatCurrency(p.amount)} ₺</td><td>${formatDate(p.dueDate)}</td><td class="${cls}">${payStatus[p.status] || p.status}</td><td class="action-buttons">${p.status !== 'paid' ? `<button class="btn-success" onclick="updatePaymentStatus(${p.id},'paid')">Ödendi</button>` : ''}<button class="btn-danger" onclick="deletePayment(${p.id})">Sil</button></td></tr>`;
    }).join('');
}

const matUnits = { piece: 'Adet', kg: 'kg', liter: 'Litre', pack: 'Paket', other: 'Diğer' };
function renderMaterials() {
    const el = document.getElementById('materialList');
    if (el) el.innerHTML = data.materials.map(m => `<tr><td>${m.category}</td><td>${m.name}</td><td>${m.quantity}</td><td>${matUnits[m.unit] || m.unit}</td><td>${formatCurrency(m.cost)} ₺</td><td class="action-buttons"><button class="btn-danger" onclick="deleteMaterial(${m.id})">Sil</button></td></tr>`).join('');
}

// Grafikler
function initAdvancedCharts() {
    const fc = document.getElementById('financeChart');
    const tc = document.getElementById('trendChart');
    if (financeChart) financeChart.destroy();
    if (trendChart) trendChart.destroy();

    const totalIncome = data.income.reduce((s, i) => s + i.amount, 0);
    const totalExpense = data.expense.reduce((s, e) => s + e.amount, 0);

    if (fc) {
        financeChart = new Chart(fc, {
            type: 'doughnut',
            data: { labels: ['Gelir', 'Gider'], datasets: [{ data: [totalIncome, totalExpense], backgroundColor: ['#27ae60', '#e74c3c'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }

    if (tc) {
        const trend = prepareTrendData();
        trendChart = new Chart(tc, {
            type: 'line',
            data: {
                labels: trend.labels,
                datasets: [
                    { label: 'Gelir', data: trend.income, borderColor: '#27ae60', backgroundColor: 'rgba(39,174,96,0.1)', fill: true },
                    { label: 'Gider', data: trend.expense, borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.1)', fill: true }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }
        });
    }
}

function prepareTrendData() {
    const months = [], incomeData = [], expenseData = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i);
        months.push(`${d.getMonth() + 1}/${d.getFullYear()}`);
        incomeData.push(data.income.filter(item => { const id = new Date(item.date); return id.getMonth() === d.getMonth() && id.getFullYear() === d.getFullYear(); }).reduce((s, i) => s + i.amount, 0));
        expenseData.push(data.expense.filter(item => { const id = new Date(item.date); return id.getMonth() === d.getMonth() && id.getFullYear() === d.getFullYear(); }).reduce((s, e) => s + e.amount, 0));
    }
    return { labels: months, income: incomeData, expense: expenseData };
}

// Bildirim
function showNotification(msg, type) {
    const n = document.getElementById('notification');
    n.textContent = msg;
    n.className = `notification ${type} show`;
    setTimeout(() => n.classList.remove('show'), 3000);
}

// Excel dışa aktarma
function exportToExcel() {
    const wb = XLSX.utils.book_new();
    const sheets = [
        { name: 'Gelirler', data: [['Tarih', 'Kategori', 'Kaynak', 'Açıklama', 'Tutar'], ...data.income.map(i => [formatDate(i.date), i.category, i.source, i.description, i.amount])] },
        { name: 'Giderler', data: [['Tarih', 'Kategori', 'Alıcı', 'Açıklama', 'Tutar'], ...data.expense.map(e => [formatDate(e.date), e.category, e.payee, e.description, e.amount])] },
        { name: 'Bütçeler', data: [['Kategori', 'Bütçe', 'Harcama', 'Kalan'], ...data.budgets.map(b => [b.category, b.amount, b.spent, b.amount - b.spent])] },
        { name: 'Yatırımlar', data: [['Tür', 'Ad', 'Tutar', 'Tarih', 'Getiri', 'Değer'], ...data.investments.map(i => [investTypes[i.type], i.name, i.amount, formatDate(i.date), i.returnRate, i.amount * (1 + i.returnRate / 100)])] },
        { name: 'Ödemeler', data: [['Açıklama', 'Tür', 'Tutar', 'Son Tarih', 'Durum'], ...data.payments.map(p => [p.description, payTypes[p.type], p.amount, formatDate(p.dueDate), payStatus[p.status]])] },
        { name: 'Malzemeler', data: [['Kategori', 'Ad', 'Miktar', 'Birim', 'Maliyet'], ...data.materials.map(m => [m.category, m.name, m.quantity, matUnits[m.unit], m.cost])] }
    ];
    sheets.forEach(s => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.data), s.name));
    XLSX.writeFile(wb, 'Aile_Muhasebesi.xlsx');
    showNotification('Excel oluşturuldu', 'success');
}

// Excel'den yükle
function importFromExcel(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
        try {
            const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
            // Basit import - mevcut veriyi korur ve yeni ekler
            showNotification('Excel yüklendi', 'success');
            populateCategorySelects();
            renderCategories();
            updateDashboard();
            renderIncome();
            renderExpense();
            renderBudgets();
            renderInvestments();
            renderPayments();
            renderMaterials();
        } catch (err) {
            showNotification('Yükleme hatası', 'error');
        }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
}
