// State
let state = {
    view: 'view-inventory',
    inventory: [],
    officeSupplies: [],
    orders: [],
    editingId: null
};

let currentImageBase64 = null;

// Default Data (Hebrew)
const defaultData = {
    inventory: [
        {
            id: 1,
            category: "math",
            title: "מתמטיקה לכיתה ה'",
            grade: "ה'",
            section: "א'",
            new: { price: 50.00, stock: 10, location: "A1" },
            used: { price: 25.00, stock: 5, location: "B1" }
        },
        {
            id: 2,
            category: "history",
            title: "היסטוריה עולמית",
            grade: "ח'",
            section: "",
            new: { price: 60.00, stock: 0, location: "" },
            used: { price: 30.00, stock: 3, location: "C2" }
        },
    ],
    officeSupplies: [
        { id: 201, title: "עטים כחולים (חבילה)", price: 12.00, stock: 50, location: "M1" },
        { id: 202, title: "מחברת שורות", price: 3.50, stock: 100, location: "M2" }
    ],
    orders: [
        { id: 101, customer: "דני יעקבי", total: 50.00, status: "ממתין", items: ["מתמטיקה לכיתה ה' (חדש)"] },
    ]
};

// Image Compression Utility
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    compressImage(file, 500, 0.7).then(base64 => {
        currentImageBase64 = base64;
        updateImagePreview(base64);
    }).catch(err => {
        console.error("Image compression failed", err);
        alert("שגיאה בטעינת התמונה");
    });
}

function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height *= maxWidth / width;
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = (error) => reject(error);
        };
        reader.onerror = (error) => reject(error);
    });
}

function updateImagePreview(base64) {
    const preview = document.getElementById('book-image-preview');
    const placeholder = document.getElementById('image-placeholder');
    const removeBtn = document.getElementById('remove-image-btn');

    if (base64) {
        preview.src = base64;
        preview.classList.remove('hidden');
        placeholder.classList.add('hidden');
        removeBtn.classList.remove('hidden');
    } else {
        preview.src = '';
        preview.classList.add('hidden');
        placeholder.classList.remove('hidden');
        removeBtn.classList.add('hidden');
    }
}

// Storage Key
const STORAGE_KEY = 'gs_manager_app_data_v1';

// Load Data
function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            const parsed = JSON.parse(stored);
            state.inventory = parsed.inventory || [];
            state.officeSupplies = parsed.officeSupplies || [];
            state.orders = parsed.orders || [];
        } catch (e) {
            console.error("Data load failed", e);
            state.inventory = [];
            state.officeSupplies = [];
        }
    } else {
        // First load defaults
        state.inventory = defaultData.inventory;
        state.officeSupplies = defaultData.officeSupplies;
        state.orders = defaultData.orders;
        saveData();
    }
}

// Save Data
function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        inventory: state.inventory,
        officeSupplies: state.officeSupplies,
        orders: state.orders
    }));
}

// DOM Elements
const app = document.getElementById('app');
const pageTitle = document.getElementById('page-title');
const navItems = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.view');
const inventoryList = document.getElementById('inventory-list');
const ordersList = document.getElementById('orders-list');
const addBtn = document.getElementById('add-btn');
const modalOverlay = document.getElementById('modal-overlay');
const closeModalBtn = document.getElementById('close-modal');
const bookForm = document.getElementById('book-form');
const searchInput = document.getElementById('search-input');
const saveAddAnotherBtn = document.getElementById('save-add-another-btn');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
    loadData();
    renderInventory();
    renderOrders();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    // Navigation
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.dataset.target;
            switchView(targetId);
        });
    });

    // Modal
    addBtn.addEventListener('click', () => {
        openModal();
    });

    closeModalBtn.addEventListener('click', () => {
        closeModal();
    });

    modalOverlay.addEventListener('click', (e) => {
        // Disabled closing on overlay click to prevent accidental data loss
        // if (e.target === modalOverlay) closeModal();
    });

    // Form Submit
    bookForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveBook();
    });

    // Save & Add Another
    saveAddAnotherBtn.addEventListener('click', (e) => {
        e.preventDefault();
        saveBook(true);
    });

    // Search
    searchInput.addEventListener('input', (e) => {
        renderInventory(e.target.value);
    });

    // Autocomplete Setup
    setupAutocomplete();
    updateCategoryDatalist(); // Load saved categories


    // Clear validation errors on input
    ['book-category', 'book-title', 'book-grade', 'plate-letter', 'plate-number', 'book-barcode', 'book-danacode', 'price-new', 'price-used', 'stock-new', 'stock-used'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', () => {
                el.classList.remove('input-error');
                // Remove the error message if next sibling
                const next = el.nextElementSibling;
                if (next && next.classList.contains('input-error-msg')) {
                    next.remove();
                }
            });
        }
    });

    // Barcode: Numeric Only (No dashes, no letters)
    const barcodeInput = document.getElementById('book-barcode');
    if (barcodeInput) {
        barcodeInput.addEventListener('input', (e) => {
            e.target.value = e.target.value.replace(/\D/g, ''); // Remove non-digits
        });
    }

    // Danacode Auto-Format (DDD-DDDD)
    const danacodeInput = document.getElementById('book-danacode');
    if (danacodeInput) {
        danacodeInput.addEventListener('input', (e) => {
            let val = e.target.value.replace(/\D/g, ''); // Remove non-digits
            if (val.length > 3) {
                val = val.slice(0, 3) + '-' + val.slice(3, 7);
            }
            e.target.value = val;
        });
    }


    // setupDataSync(); // Removed data sync for simple version unless requested

    // Image Upload Handlers
    const imgPreview = document.getElementById('image-preview-container');
    const imgInput = document.getElementById('book-image-input');
    const removeImgBtn = document.getElementById('remove-image-btn');

    if (imgPreview && imgInput) {
        imgPreview.addEventListener('click', () => imgInput.click());
        imgInput.addEventListener('change', handleImageUpload);
    }

    if (removeImgBtn) {
        removeImgBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent triggering preview click
            currentImageBase64 = null;
            updateImagePreview(null);
            imgInput.value = ''; // Reset input
        });
    }

    // Setup UOS Checkbox Logic
    setupUOSLogic('uos-new', 'stock-new');
    setupUOSLogic('uos-used', 'stock-used');

    // Setup Barcode Scanner
    setupScanner();

    // Setup Settings/Data Modal
    setupSettingsModal();
}

function setupSettingsModal() {
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = settingsModal ? settingsModal.querySelector('.close-modal-btn') : null;
    const exportBtn = document.getElementById('export-btn');
    const importBtnTrigger = document.getElementById('import-btn-trigger');
    const importFile = document.getElementById('import-file');

    if (settingsBtn && settingsModal) {
        settingsBtn.addEventListener('click', () => {
            settingsModal.classList.remove('hidden');
        });

        if (closeSettingsBtn) {
            closeSettingsBtn.addEventListener('click', () => {
                settingsModal.classList.add('hidden');
                document.getElementById('import-status').textContent = '';
            });
        }

        // Click outside to close
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) {
                settingsModal.classList.add('hidden');
                document.getElementById('import-status').textContent = '';
            }
        });
    }

    if (exportBtn) {
        exportBtn.addEventListener('click', exportData);
    }

    if (importBtnTrigger && importFile) {
        importBtnTrigger.addEventListener('click', () => importFile.click());
        importFile.addEventListener('change', importData);
    }
}

function exportData() {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 5).replace(':', '-');

    const a = document.createElement('a');
    a.href = url;
    a.download = `bookstore_backup_${dateStr}_${timeStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const statusEl = document.getElementById('import-status');
    statusEl.textContent = 'קורא קובץ...';

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            // Basic validation
            if (!data.inventory && !data.officeSupplies) {
                throw new Error("קובץ לא תקין: חסרים נתונים");
            }

            // Update State
            state = { ...state, ...data };
            saveData();

            // Refresh UI
            loadData(); // Re-process state if needed
            renderInventory(); // Refresh view

            statusEl.textContent = 'הנתונים נטענו בהצלחה! הריענון יתבצע בעוד רגע...';
            statusEl.style.color = 'var(--primary)';

            setTimeout(() => {
                location.reload(); // Reload to ensure everything is fresh
            }, 1000);

        } catch (err) {
            console.error("Import failed", err);
            statusEl.textContent = 'שגיאה בטעינת הקובץ: ' + err.message;
            statusEl.style.color = 'var(--danger)';
        }
    };
    reader.readAsText(file);
}

// Scanned Barcode Logic
let html5QrcodeScanner = null;

function setupScanner() {
    const scanBtn = document.getElementById('scan-barcode-btn');
    const closeScanBtn = document.getElementById('close-scanner');
    const scannerModal = document.getElementById('scanner-modal');

    if (scanBtn) {
        scanBtn.addEventListener('click', () => {
            scannerModal.classList.remove('hidden');
            startScanner();
        });
    }

    if (closeScanBtn) {
        closeScanBtn.addEventListener('click', () => {
            stopScanner();
            scannerModal.classList.add('hidden');
        });
    }

    // Close on click outside
    window.addEventListener('click', (e) => {
        if (e.target === scannerModal) {
            stopScanner();
            scannerModal.classList.add('hidden');
        }
    });
}

function startScanner() {
    if (html5QrcodeScanner) {
        // Already running
        return;
    }

    const onScanSuccess = (decodedText, decodedResult) => {
        console.log(`Scan result: ${decodedText}`, decodedResult);
        document.getElementById('book-barcode').value = decodedText;

        // Play a beep sound if desired, or just vibration
        if (navigator.vibrate) navigator.vibrate(200);

        stopScanner();
        document.getElementById('scanner-modal').classList.add('hidden');
    };

    const onScanFailure = (error) => {
        // handle scan failure, usually better to ignore and keep scanning.
        // console.warn(`Code scan error = ${error}`);
    };

    html5QrcodeScanner = new Html5Qrcode("reader");
    const config = { fps: 10, qrbox: { width: 250, height: 250 } };

    // Prefer back camera
    html5QrcodeScanner.start({ facingMode: "environment" }, config, onScanSuccess, onScanFailure)
        .catch(err => {
            console.error("Error starting scanner", err);
            alert("לא ניתן להפעיל מצלמה: " + err);
        });
}

function stopScanner() {
    if (html5QrcodeScanner) {
        html5QrcodeScanner.stop().then(() => {
            html5QrcodeScanner.clear();
            html5QrcodeScanner = null;
        }).catch(err => {
            console.error("Failed to stop scanner", err);
        });
    }
}

function setupUOSLogic(checkboxId, stockInputId) {
    const cb = document.getElementById(checkboxId);
    const input = document.getElementById(stockInputId);

    // If checked -> Set 0 (but don't disable, so they can type)
    cb.addEventListener('change', () => {
        if (cb.checked) {
            input.value = 0;
            input.classList.remove('input-error');
        } else {
            if (input.value == 0) input.value = '';
            input.focus();
        }
    });

    // If they type a number > 0 -> Uncheck UOS
    input.addEventListener('input', () => {
        if (input.value > 0) {
            cb.checked = false;
        }
    });
}

function setupAutocomplete() {
    const titleInput = document.getElementById('book-title');
    const suggestionsBox = document.getElementById('title-suggestions');
    const categorySelect = document.getElementById('book-category');

    titleInput.addEventListener('input', () => {
        const query = titleInput.value.trim().toLowerCase();
        const category = categorySelect.value; // Note: input type now, but value access is same

        if (query.length < 1) {
            suggestionsBox.classList.add('hidden');
            return;
        }

        // Find unique titles from local state, including category for display
        const matches = [];
        const seenTitles = new Set();
        state.inventory.forEach(b => {
            if ((!category || b.category === category) && b.title.toLowerCase().startsWith(query)) {
                if (!seenTitles.has(b.title)) {
                    matches.push({ title: b.title, category: b.category });
                    seenTitles.add(b.title);
                }
            }
        });

        // Limit suggestions
        const suggestions = matches.slice(0, 5);

        renderSuggestions(suggestions);
    });

    // Hide suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!titleInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
            suggestionsBox.classList.add('hidden');
        }
    });

    // Select suggestion
    window.selectSuggestion = (title) => {
        titleInput.value = title;
        suggestionsBox.classList.add('hidden');
        titleInput.classList.remove('input-error'); // Clear error on selection
    };

    function renderSuggestions(list) {
        if (list.length === 0) {
            suggestionsBox.classList.add('hidden');
            return;
        }

        suggestionsBox.innerHTML = list.map(item => `
            <div class="suggestion-item" onclick="selectSuggestion('${item.title.replace(/'/g, "\\'")}')">
                <div style="font-weight:600">${item.title}</div>
                <div style="font-size:0.8rem; color:#666">${getCategoryName(item.category)}</div>
            </div>
        `).join('');

        suggestionsBox.classList.remove('hidden');
    }

    // Helper to get display name for category (if needed, otherwise just return category)
    function getCategoryName(category) {
        // Example mapping, adjust as needed
        const catMap = {
            'math': 'מתמטיקה',
            'english': 'אנגלית',
            'science': 'מדעים',
            'history': 'היסטוריה',
            'literature': 'ספרות',
            'bible': 'תנ"ך'
        };
        return catMap[category] || category;
    }
}




function updateCategoryDatalist() {
    const datalist = document.getElementById('category-list');
    if (!datalist) return;

    // Get current defaults from DOM to preserve order/existence
    const defaultOptions = Array.from(datalist.options).map(o => o.value);

    // Get used categories from inventory
    const usedCategories = [...new Set(state.inventory.map(b => b.category))];

    // Merge: Add used categories that aren't in defaults
    usedCategories.forEach(cat => {
        if (cat && !defaultOptions.includes(cat)) {
            const opt = document.createElement('option');
            opt.value = cat;
            datalist.appendChild(opt);
        }
    });
}

// Loading Screen Logic
window.addEventListener('load', () => {
    // Simulate check or initialization time
    setTimeout(() => {
        const loader = document.getElementById('app-loader');
        const app = document.getElementById('app');

        if (loader && app) {
            loader.classList.add('hidden');
            app.style.visibility = 'visible';

            // Remove loader from DOM after transition
            setTimeout(() => {
                loader.remove();
            }, 500);
        }
    }, 2000); // 2 seconds animation
});

// View Switching
function switchView(viewId) {
    state.view = viewId;
    navItems.forEach(item => {
        if (item.dataset.target === viewId) item.classList.add('active');
        else item.classList.remove('active');
    });
    views.forEach(view => {
        if (view.id === viewId) view.classList.add('active');
        else view.classList.remove('active');
    });

    if (viewId === 'view-inventory') {
        pageTitle.textContent = 'ספרי לימוד';
        addBtn.style.display = 'flex';
        // Ensure book form is default
        addBtn.onclick = () => openModal();
    } else if (viewId === 'view-supplies') {
        pageTitle.textContent = 'ציוד משרדי';
        addBtn.style.display = 'flex';
        addBtn.onclick = () => alert("Not implemented yet! This will be the Add Supply modal.");
        renderSupplies();
    } else {
        pageTitle.textContent = 'הזמנות';
        addBtn.style.display = 'none';
    }
}

function renderSupplies(filterText = '') {
    const list = document.getElementById('supplies-list');
    if (!state.officeSupplies || state.officeSupplies.length === 0) {
        list.innerHTML = '<div class="empty-state"><p>אין ציוד משרדי להצגה</p></div>';
        return;
    }

    list.innerHTML = '';
    state.officeSupplies.forEach(item => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.borderTopColor = '#607D8B'; // Blue Grey for supplies

        card.style.borderTopColor = '#607D8B'; // Blue Grey for supplies

        card.innerHTML = `
            <div style="display:flex; gap:10px; align-items:flex-start;">
                ${item.image ? `<img src="${item.image}" style="width:50px; height:50px; object-fit:cover; border-radius:4px;">` : ''}
                <div class="card-content">
                    <div class="card-title">${item.title}</div>
                    <div class="card-subtitle">
                        <span>₪${item.price.toFixed(2)}</span>
                        <span>• מלאי: ${item.stock}</span>
                    </div>
                    <div style="font-size:0.8rem; color:#666; margin-top:0.25rem;">מיקום: ${item.location || '-'}</div>
                </div>
            </div>
        `;
        list.appendChild(card);
    });
}

// Logic
function openModal(book = null) {
    modalOverlay.classList.remove('hidden');
    if (book) {
        document.getElementById('modal-title').textContent = 'ערוך ספר';

        // Map legacy keys to Hebrew for display
        const catMap = {
            'math': 'מתמטיקה',
            'english': 'אנגלית',
            'science': 'מדעים',
            'history': 'היסטוריה',
            'literature': 'ספרות',
            'bible': 'תנ"ך'
        };
        document.getElementById('book-category').value = catMap[book.category] || book.category;

        document.getElementById('book-title').value = book.title;
        document.getElementById('book-barcode').value = book.barcode || "";
        document.getElementById('book-danacode').value = book.danacode || "";
        document.getElementById('book-grade').value = book.grade;
        document.getElementById('book-section').value = book.section || "";

        // New Location Split
        const locNew = parseLocation(book.new.location);
        document.getElementById('loc-new-letter').value = locNew.letter;
        document.getElementById('loc-new-number').value = locNew.number;

        // Used Location Split
        const locUsed = parseLocation(book.used.location);
        document.getElementById('loc-used-letter').value = locUsed.letter;
        document.getElementById('loc-used-number').value = locUsed.number;

        document.getElementById('price-new').value = book.new.price || '';
        document.getElementById('stock-new').value = book.new.stock > 0 ? book.new.stock : '';
        const isUosNew = (book.new.stock === 0 && book.new.price > 0);
        document.getElementById('uos-new').checked = isUosNew;
        // document.getElementById('stock-new').disabled = isUosNew; // REMOVED

        document.getElementById('price-used').value = book.used.price || '';
        document.getElementById('stock-used').value = book.used.stock > 0 ? book.used.stock : '';
        const isUosUsed = (book.used.stock === 0 && book.used.price > 0);
        document.getElementById('uos-used').checked = isUosUsed;
        // document.getElementById('stock-used').disabled = isUosUsed; // REMOVED

        // document.getElementById('stock-used').disabled = isUosUsed; // REMOVED

        state.editingId = book.id;

        // Image Logic
        currentImageBase64 = book.image || null;
        updateImagePreview(currentImageBase64);
    } else {
        document.getElementById('modal-title').textContent = 'הוסף ספר';
        bookForm.reset();
        document.getElementById('stock-new').disabled = false;
        document.getElementById('stock-used').disabled = false;
        state.editingId = null;

        // Reset Image
        currentImageBase64 = null;
        updateImagePreview(null);
    }
}

// Helper to split "A1" or "A-1" into {letter, number}
function parseLocation(locStr) {
    if (!locStr) return { letter: '', number: '' };
    // Try "Letter-Number" first
    if (locStr.includes('-')) {
        const parts = locStr.split('-');
        return { letter: parts[0], number: parts[1] };
    }
    // Fallback regex for "A1"
    const match = locStr.match(/^([A-Z])(\d+)$/);
    if (match) {
        return { letter: match[1], number: match[2] };
    }
    return { letter: locStr, number: '' }; // Fallback
}

function closeModal() {
    modalOverlay.classList.add('hidden');
    bookForm.reset();
    state.editingId = null;
}

function validateForm() {
    clearAllErrors();
    const ids = ['book-category', 'book-title', 'book-grade'];
    let isValid = true;
    let firstError = null;

    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el.value || el.value.trim() === '') {
            showError(el, "שדה זה הינו חובה");
            isValid = false;
            if (!firstError) firstError = el;
        }
    });

    // Barcode Validation
    const barcodeEl = document.getElementById('book-barcode');
    const barcodeVal = barcodeEl.value.trim();
    if (barcodeVal !== "") {
        if (!/^\d{12}$/.test(barcodeVal)) {
            showError(barcodeEl, "הברקוד חייב להכיל 12 ספרות בדיוק");
            isValid = false;
            if (!firstError) firstError = barcodeEl;
        }
    }

    // Danacode Validation
    const danacodeEl = document.getElementById('book-danacode');
    const danacodeVal = danacodeEl.value.trim();
    if (danacodeVal !== "") {
        if (!/^\d{3}-\d{4}$/.test(danacodeVal)) {
            showError(danacodeEl, "פורמט שגוי (דוגמה: 123-4567)");
            isValid = false;
            if (!firstError) firstError = danacodeEl;
        }
    }

    // --- NEW BOOK LOGIC ---
    const priceNew = parseFloat(document.getElementById('price-new').value) || 0;
    const stockNewVal = document.getElementById('stock-new').value;
    const stockNew = parseInt(stockNewVal) || 0;
    const uosNew = document.getElementById('uos-new').checked;

    // Split Fields
    const locNewL = document.getElementById('loc-new-letter');
    const locNewN = document.getElementById('loc-new-number');

    // If Price entered or Stock entered or UOS checked -> Validate this section
    if (priceNew > 0 || stockNewVal !== '' || uosNew) {
        if (priceNew <= 0) {
            showError(document.getElementById('price-new'), "חובה להזין מחיר");
            isValid = false;
        }

        if (!uosNew) {
            if (stockNewVal === '' || stockNew < 0) {
                showError(document.getElementById('stock-new'), "חובה להזין כמות");
                isValid = false;
            } else if (stockNew > 0) {
                // REQUIRED: Location if Stock > 0
                if (!locNewL.value || !locNewN.value) {
                    // Determine which is missing or both
                    if (!locNewL.value) showError(locNewL, "חסרה אות");
                    if (!locNewN.value) showError(locNewN, "חסר מספר");
                    isValid = false;
                    if (!firstError) firstError = (!locNewL.value ? locNewL : locNewN);
                }
            }
        }
    }

    // --- USED BOOK LOGIC ---
    const priceUsed = parseFloat(document.getElementById('price-used').value) || 0;
    const stockUsedVal = document.getElementById('stock-used').value;
    const stockUsed = parseInt(stockUsedVal) || 0;
    const uosUsed = document.getElementById('uos-used').checked;

    // Split Fields
    const locUsedL = document.getElementById('loc-used-letter');
    const locUsedN = document.getElementById('loc-used-number');

    if (priceUsed > 0 || stockUsedVal !== '' || uosUsed) {
        if (priceUsed <= 0) {
            showError(document.getElementById('price-used'), "חובה להזין מחיר");
            isValid = false;
        }

        if (!uosUsed) {
            if (stockUsedVal === '' || stockUsed < 0) {
                showError(document.getElementById('stock-used'), "חובה להזין כמות");
                isValid = false;
            } else if (stockUsed > 0) {
                // REQUIRED: Location if Stock > 0
                if (!locUsedL.value || !locUsedN.value) {
                    if (!locUsedL.value) showError(locUsedL, "חסרה אות");
                    if (!locUsedN.value) showError(locUsedN, "חסר מספר");
                    isValid = false;
                    if (!firstError) firstError = (!locUsedL.value ? locUsedL : locUsedN);
                }
            }
        }
    }

    // Ensure at least one section is touched
    const newActive = (priceNew > 0 || stockNewVal !== '' || uosNew);
    const usedActive = (priceUsed > 0 || stockUsedVal !== '' || uosUsed);

    if (!newActive && !usedActive) {
        showError(document.getElementById('price-new'), "יש למלא פרטים לפחות לסוג אחד (חדש או משומש)");
        isValid = false;
    }

    if (!isValid && firstError) {
        firstError.focus();
    }
    return isValid;
}

function showError(inputElement, message) {
    inputElement.classList.add('input-error');

    // Check if message already exists
    let msgEl = inputElement.nextElementSibling;
    // For split inputs, we might want to place message after the parent group or just on the failing input?
    // Current CSS puts .input-error-msg after inputElement.
    // If input is inside .split-input-group, message will be inside the group (flex).
    // Let's ensure it doesn't break layout too much.

    if (!msgEl || !msgEl.classList.contains('input-error-msg')) {
        msgEl = document.createElement('span');
        msgEl.className = 'input-error-msg';
        inputElement.parentNode.insertBefore(msgEl, inputElement.nextSibling);
    }
    msgEl.textContent = message;
}

function clearAllErrors() {
    document.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
    document.querySelectorAll('.input-error-msg').forEach(el => el.remove());
}

function saveBook(keepOpen = false) {
    if (!validateForm()) return;

    // Combine locations
    const locNewL = document.getElementById('loc-new-letter').value;
    const locNewN = document.getElementById('loc-new-number').value;
    const locNewStr = (locNewL && locNewN) ? `${locNewL}-${locNewN}` : ''; // Format: A-1

    const locUsedL = document.getElementById('loc-used-letter').value;
    const locUsedN = document.getElementById('loc-used-number').value;
    const locUsedStr = (locUsedL && locUsedN) ? `${locUsedL}-${locUsedN}` : '';

    const bookData = {
        image: currentImageBase64,
        category: document.getElementById('book-category').value,
        title: document.getElementById('book-title').value,
        barcode: document.getElementById('book-barcode').value,
        danacode: document.getElementById('book-danacode').value,
        grade: document.getElementById('book-grade').value,
        section: document.getElementById('book-section').value,
        new: {
            price: parseFloat(document.getElementById('price-new').value) || 0,
            stock: ((document.getElementById('stock-new').value === '') ? 0 : parseInt(document.getElementById('stock-new').value)),
            location: locNewStr
        },
        used: {
            price: parseFloat(document.getElementById('price-used').value) || 0,
            stock: ((document.getElementById('stock-used').value === '') ? 0 : parseInt(document.getElementById('stock-used').value)),
            location: locUsedStr
        }
    };

    if (state.editingId) {
        // Edit existing
        const index = state.inventory.findIndex(b => b.id === state.editingId);
        if (index !== -1) {
            state.inventory[index] = { ...state.inventory[index], ...bookData };
        }
    } else {
        // Add new
        const newBook = {
            id: Date.now(),
            ...bookData
        };
        state.inventory.unshift(newBook);
    }

    saveData();
    renderInventory(searchInput.value);

    if (keepOpen) {
        state.editingId = null;
        document.getElementById('stock-new').value = '';
        document.getElementById('stock-new').disabled = false;
        document.getElementById('uos-new').checked = false;
        document.getElementById('stock-used').value = '';
        document.getElementById('stock-used').disabled = false;
        document.getElementById('uos-used').checked = false;

        const originalText = saveAddAnotherBtn.textContent;
        saveAddAnotherBtn.textContent = 'נשמר! הוסף עוד...';
        setTimeout(() => saveAddAnotherBtn.textContent = originalText, 1500);
        document.getElementById('modal-title').textContent = 'הוסף עותק נוסף';
    } else {
        closeModal();
    }
}

function renderInventory(filterText = '') {
    inventoryList.innerHTML = '';

    // Calculate Stats
    const totalBooks = state.inventory.reduce((sum, book) => sum + book.new.stock + book.used.stock, 0);
    const totalVal = state.inventory.reduce((sum, book) => sum + (book.new.price * book.new.stock) + (book.used.price * book.used.stock), 0);

    const totalBooksEl = document.getElementById('total-books');
    const totalValueEl = document.getElementById('total-value');
    if (totalBooksEl) totalBooksEl.textContent = totalBooks;
    if (totalValueEl) totalValueEl.textContent = '₪' + totalVal.toFixed(2);

    const filtered = state.inventory.filter(book => {
        const query = filterText.toLowerCase();
        return (
            book.title.toLowerCase().includes(query) ||
            (book.category && book.category.toLowerCase().includes(query)) ||
            (book.grade && book.grade.includes(query)) ||
            (book.barcode && book.barcode.includes(query)) ||
            (book.danacode && book.danacode.includes(query)) ||
            (book.section && book.section.toString().includes(query)) ||
            // Search by new/used location
            (book.new.location && book.new.location.toLowerCase().includes(query)) ||
            (book.used.location && book.used.location.toLowerCase().includes(query)) ||
            // Search by "Out of stock" (Hebrew 'חסר' or matching 0 stock)
            (query.includes('חסר') && (book.new.stock <= 0 || book.used.stock <= 0))
        );
    });

    filtered.forEach(book => {
        const card = document.createElement('div');
        card.className = 'card';
        card.onclick = () => openModal(book);

        // Category Color Mapping
        const catColors = {
            'math': '#3B82F6', // Blue
            'מתמטיקה': '#3B82F6',
            'english': '#EF4444', // Red
            'אנגלית': '#EF4444',
            'science': '#10B981', // Green
            'מדעים': '#10B981',
            'history': '#F59E0B', // Orange
            'היסטוריה': '#F59E0B',
            'literature': '#8B5CF6', // Purple
            'ספרות': '#8B5CF6',
            'bible': '#6366F1', // Indigo
            'תנ"ך': '#6366F1',
            'gemara': '#EC4899', // Pink
            'גמרא': '#EC4899'
        };
        const borderColor = catColors[book.category] || catColors[book.category?.toLowerCase()] || '#9CA3AF'; // Default Gray
        card.style.borderTopColor = borderColor;

        const newStockClass = book.new.stock > 0 ? 'has-stock' : 'no-stock';
        const usedStockClass = book.used.stock > 0 ? 'has-stock' : 'no-stock';

        // Gray out entire card if NO stock at all
        if (book.new.stock <= 0 && book.used.stock <= 0) {
            card.classList.add('out-of-stock');
        }

        const sectionDisplay = book.section ? ` - חלק ${book.section}` : '';

        let plateDisplay = '';
        if (book.plate && (book.plate.letter || book.plate.number)) {
            plateDisplay = `<div style="margin-top:0.25rem; font-size:0.8rem; color:${borderColor}; font-weight:600;">מקום: ${book.plate.letter}${book.plate.number}</div>`;
        }

        card.innerHTML = `
            <div style="display:flex; gap:0.75rem; align-items:flex-start;">
                ${book.image ? `<img src="${book.image}" style="width:70px; height:90px; object-fit:cover; border-radius:6px; border:1px solid #eee;">` : ''}
                <div class="card-content" style="flex:1;">
                    <div class="card-title">${book.title}</div>
                    <div class="card-subtitle">
                        <span>${getCategoryName(book.category)}</span>
                        <span>• כיתה ${book.grade}${sectionDisplay}</span>
                    </div>
                    ${book.barcode ? `<div style="font-size:0.8rem; color:var(--text-secondary);">ברקוד: ${book.barcode}</div>` : ''}
                    ${book.danacode ? `<div style="font-size:0.8rem; color:var(--text-secondary);">דאנאקוד: ${book.danacode}</div>` : ''}
                    ${plateDisplay}
                    
                    <div class="stock-pills">
                        <div class="stock-pill-wrapper">
                            <div class="stock-pill ${newStockClass}">
                                <span class="pill-label">חדש</span>
                                <span class="pill-info">${book.new.stock} במלאי • ₪${book.new.price}</span>
                            </div>
                            <div class="stock-location ${book.new.stock <= 0 ? 'out-stock' : ''}">
                                ${book.new.stock > 0 ? (book.new.location || 'אין מיקום') : 'חסר במלאי'}
                            </div>
                        </div>
                        
                        <div class="stock-pill-wrapper">
                            <div class="stock-pill ${usedStockClass}">
                                <span class="pill-label">משומש</span>
                                <span class="pill-info">${book.used.stock} במלאי • ₪${book.used.price}</span>
                            </div>
                            <div class="stock-location ${book.used.stock <= 0 ? 'out-stock' : ''}">
                                 ${book.used.stock > 0 ? (book.used.location || 'אין מיקום') : 'חסר במלאי'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <button class="delete-btn" aria-label="מחק ספר">
                <i data-lucide="trash-2"></i>
            </button>
        `;

        const delBtn = card.querySelector('.delete-btn');
        if (delBtn) {
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`האם אתה בטוח שברצונך למחוק את הספר "${book.title}"?`)) {
                    deleteBook(book.id);
                }
            });
        }
        inventoryList.appendChild(card);
    });
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function deleteBook(id) {
    state.inventory = state.inventory.filter(b => b.id !== id);
    saveData();
    renderInventory(searchInput.value);
}

function getCategoryName(catKey) {
    const map = {
        'math': 'מתמטיקה',
        'english': 'אנגלית',
        'science': 'מדעים',
        'history': 'היסטוריה',
        'literature': 'ספרות',
        'bible': 'תנ"ך'
    };
    return map[catKey] || catKey || 'כללי';
}

function renderOrders() {
    ordersList.innerHTML = '';
}
