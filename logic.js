
// κλαση προϊοντων αποθηκευση σε τοπικο χωρο με κλειδι products

class Product {
  constructor({ name, price, stock, category, id }) {
    this.id = id ?? Date.now();
    this.name = name;
    this.price = Number(price);
    this.stock = Number(stock);
    this.category = category;
  }

  matches(term) {
    const t = term.trim().toLowerCase();
    if (!t) return true;
    return this.name.toLowerCase().includes(t);
  }
}

class ProductStore {
  #products = [];
  #storageKey = "products"; // Απαιτούμενο κλειδί από την εκφώνηση Θέματος Β

  constructor() {
    this.#load();
  }

  // Φορτώνει τα προϊόντα από το localStorage με ασφάλεια (try/catch)
  #load() {
    try {
      const raw = localStorage.getItem(this.#storageKey) ?? "[]";
      const parsed = JSON.parse(raw);
      this.#products = parsed.map((obj) => new Product(obj));
    } catch (err) {
      console.error("Σφάλμα ανάγνωσης products από localStorage:", err);
      this.#products = [];
    }
  }

  // Αποθηκεύει τον τρέχοντα πίνακα ως JSON string στο localStorage
  #save() {
    localStorage.setItem(this.#storageKey, JSON.stringify(this.#products));
  }

  getAll() {
    return [...this.#products];
  }

  findById(id) {
    return this.#products.find((p) => p.id === id);
  }

  add(data) {
    this.#products.push(new Product(data));
    this.#save();
  }

  update(id, data) {
    const product = this.findById(id);
    if (product) {
      Object.assign(product, data);
      this.#save();
    }
  }

  decreaseStock(id) {
    const product = this.findById(id);
    if (product && product.stock > 0) {
      product.stock -= 1;
      this.#save();
    }
  }

  remove(id) {
    this.#products = this.#products.filter((p) => p.id !== id);
    this.#save();
  }
}

// ============================================================================
// 2. ΑΝΑΦΟΡΕΣ DOM & ΚΑΤΑΣΤΑΣΗ ΕΦΑΡΜΟΓΗΣ (ΠΡΟΪΟΝΤΑ)
// ============================================================================
const store = new ProductStore();

const form = document.getElementById("productForm");
const submitBtn = document.getElementById("submitBtn");
const cancelBtn = document.getElementById("cancelBtn");
const tbody = document.getElementById("productsTbody");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const inventorySummary = document.getElementById("inventorySummary");
const sortableHeaders = document.querySelector("#productsTbody").closest("table").querySelectorAll("th[data-sort]");

let editingId = null;
let sortKey = "name";
let sortDir = 1; // 1 = αύξουσα, -1 = φθίνουσα

// ============================================================================
// 3. VALIDATION ΠΡΟΪΟΝΤΩΝ (Constraint Validation API + RegExp)
// ============================================================================

function validateField(input, errorEl, customCheck) {
  input.setCustomValidity(""); // Καθαρίζουμε προηγούμενο custom μήνυμα
  if (customCheck) {
    customCheck();
  }
  errorEl.textContent = input.validationMessage;
}

function checkAllProductFields() {
  const nameIn = form.elements.name;
  const priceIn = form.elements.price;
  const stockIn = form.elements.stock;
  const categoryIn = form.elements.category;

  validateField(nameIn, document.getElementById("nameError"), () => {
    if (!nameIn.value.trim()) {
      nameIn.setCustomValidity("Το όνομα του προϊόντος είναι υποχρεωτικό.");
    }
  });


  validateField(priceIn, document.getElementById("priceError"), () => {
    const val = Number(priceIn.value);
    if (!priceIn.value || Number.isNaN(val) || val <= 0) {
      priceIn.setCustomValidity("Η τιμή πρέπει να είναι θετικός αριθμός.");
    }
  });

  validateField(stockIn, document.getElementById("stockError"), () => {
    const val = Number(stockIn.value);
    if (stockIn.value === "" || Number.isNaN(val) || val < 0 || !Number.isInteger(val)) {
      stockIn.setCustomValidity("Το απόθεμα πρέπει να είναι ακέραιος >= 0.");
    }
  });

  validateField(categoryIn, document.getElementById("categoryError"), () => {
    if (!categoryIn.value) {
      categoryIn.setCustomValidity("Επιλέξτε κατηγορία.");
    }
  });
}

// Live validation όσο γράφει/αλλάζει ο χρήστης (αφού γίνει πρώτη προσπάθεια submit)
form.addEventListener("input", () => {
  if (form.classList.contains("was-validated")) {
    checkAllProductFields();
  }
});

form.addEventListener("change", () => {
  if (form.classList.contains("was-validated")) {
    checkAllProductFields();
  }
});

form.addEventListener("submit", (e) => {
  e.preventDefault(); // Αποτρέπουμε την επαναφόρτωση σελίδας
  form.classList.add("was-validated");
  checkAllProductFields();

  if (!form.checkValidity()) {
    form.querySelector(":invalid")?.focus();
    return;
  }

  const productData = {
    name: form.elements.name.value.trim(),
    price: Number(form.elements.price.value),
    stock: Number(form.elements.stock.value),
    category: form.elements.category.value
  };

  if (editingId === null) {
    store.add(productData);
  } else {
    store.update(editingId, productData);
  }

  resetFormMode();
  render();
});

function resetFormMode() {
  editingId = null;
  form.reset();
  form.classList.remove("was-validated");
  form.querySelectorAll(".error-msg").forEach((el) => {
    el.textContent = "";
  });
  submitBtn.textContent = "Αποθήκευση";
  cancelBtn.hidden = true;
}

cancelBtn.addEventListener("click", resetFormMode);

// ============================================================================
// 4. ΦΙΛΤΡΑΡΙΣΜΑ, ΤΑΞΙΝΟΜΗΣΗ & ΑΠΟΔΟΣΗ ΠΙΝΑΚΑ ΠΡΟΪΟΝΤΩΝ
// ============================================================================
function getVisibleProducts() {
  const selectedCategory = categoryFilter.value;
  const term = searchInput.value;

  return store
    .getAll()
    .filter((p) => selectedCategory === "all" || p.category === selectedCategory)
    .filter((p) => p.matches(term))
    .sort((a, b) => {
      let res = 0;
      if (typeof a[sortKey] === "number") {
        res = a[sortKey] - b[sortKey];
      } else {
        res = String(a[sortKey]).localeCompare(String(b[sortKey]), "el");
      }
      return res * sortDir;
    });
}

function formatPrice(value) {
  return value.toLocaleString("el-GR", {
    style: "currency",
    currency: "EUR"
  });
}

function render() {
  tbody.replaceChildren();
  updateSortArrows();

  const allProducts = store.getAll();
  const totalValue = allProducts.reduce((sum, p) => sum + p.price * p.stock, 0);
  inventorySummary.textContent = `Σύνολο: ${allProducts.length} προϊόντα | Αξία αποθέματος: ${formatPrice(totalValue)}`;

  const list = getVisibleProducts();

  if (list.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty-row";
    td.textContent = "Δεν βρέθηκαν προϊόντα";
    tr.append(td);
    tbody.append(tr);
    return;
  }

  for (const product of list) {
    const tr = document.createElement("tr");
    tr.dataset.id = product.id;

    const nameTd = document.createElement("td");
    nameTd.textContent = product.name;

    const catTd = document.createElement("td");
    catTd.textContent = product.category;

    const priceTd = document.createElement("td");
    priceTd.textContent = formatPrice(product.price);

    const stockTd = document.createElement("td");
    if (product.stock === 0) {
      stockTd.textContent = "Εξαντλημένο (0)";
      stockTd.className = "out-of-stock";
    } else {
      stockTd.textContent = `${product.stock} τεμ.`;
    }

    const actionsTd = document.createElement("td");
    actionsTd.innerHTML = `
      <button type="button" data-action="sell" ${product.stock === 0 ? "disabled" : ""}>-1 Πώληση</button>
      <button type="button" data-action="edit">Επεξεργασία</button>
      <button type="button" data-action="delete">Διαγραφή</button>
    `;

    tr.append(nameTd, catTd, priceTd, stockTd, actionsTd);
    tbody.append(tr);
  }
}

function updateSortArrows() {
  sortableHeaders.forEach((th) => {
    const arrow = th.querySelector(".arrow");
    if (th.dataset.sort === sortKey) {
      arrow.textContent = sortDir === 1 ? "▲" : "▼";
    } else {
      arrow.textContent = "";
    }
  });
}

// Event delegation για τα κουμπιά κάθε γραμμής προϊόντος
tbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const tr = btn.closest("tr");
  const id = Number(tr.dataset.id);
  const action = btn.dataset.action;

  if (action === "sell") {
    store.decreaseStock(id);
    render();
  } else if (action === "delete") {
    if (confirm("Να διαγραφεί το προϊόν;")) {
      if (editingId === id) resetFormMode();
      store.remove(id);
      render();
    }
  } else if (action === "edit") {
    const product = store.findById(id);
    if (!product) return;

    editingId = id;
    form.elements.name.value = product.name;
    form.elements.price.value = product.price;
    form.elements.stock.value = product.stock;
    form.elements.category.value = product.category;

    submitBtn.textContent = "Ενημέρωση";
    cancelBtn.hidden = false;
    form.elements.name.focus();
  }
});

sortableHeaders.forEach((th) => {
  th.addEventListener("click", () => {
    const key = th.dataset.sort;
    if (sortKey === key) {
      sortDir *= -1;
    } else {
      sortKey = key;
      sortDir = 1;
    }
    render();
  });
});

searchInput.addEventListener("input", render);
categoryFilter.addEventListener("change", render);

// ============================================================================
// 5. ΕΓΓΡΑΦΗ ΠΕΛΑΤΗ & LIVE VALIDATION (localStorage -> κλειδί "customers")
// ============================================================================
const CUSTOMERS_KEY = "customers";
const customerForm = document.getElementById("customerForm");
const regDateInput = document.getElementById("registerDate");
const usersTbody = document.getElementById("usersTbody");
const usersSummary = document.getElementById("usersSummary");
const userSearchInput = document.getElementById("userSearchInput");
const roleFilter = document.getElementById("roleFilter");

// Κεφαλαία ελληνικά χωρίς τόνους (επιτρέπεται κενό ή παύλα για σύνθετα)
const greekUpperRe = /^[Α-ΩΆΈΉΊΌΎΏ ]*(?:-[Α-ΩΆΈΉΊΌΎΏ ]*)*$/;
const hasAccentRe = /[ΆΈΉΊΌΎΏάέήίόύώΐΰ]/;
const hasLowerGreekRe = /[α-ω]/;
const hasLatinRe = /[A-Za-z]/;
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let customers = loadCustomers();

function loadCustomers() {
  try {
    return JSON.parse(localStorage.getItem(CUSTOMERS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveCustomers() {
  localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
}

// Επιστρέφει τη σημερινή τοπική ημερομηνία σε μορφή YYYY-MM-DD για <input type="date">
function getTodayDateValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setDefaultRegisterDate() {
  if (regDateInput) {
    regDateInput.value = getTodayDateValue();
  }
}

function validateGreekName(input, errorEl, labelText) {
  validateField(input, errorEl, () => {
    const val = input.value.trim();
    if (!val) {
      input.setCustomValidity(`Το πεδίο «${labelText}» είναι υποχρεωτικό.`);
    } else if (hasLatinRe.test(val)) {
      input.setCustomValidity("Δεν επιτρέπονται λατινικοί χαρακτήρες.");
    } else if (hasAccentRe.test(val)) {
      input.setCustomValidity("Δεν επιτρέπονται τόνοι.");
    } else if (hasLowerGreekRe.test(val) || !greekUpperRe.test(val)) {
      input.setCustomValidity("Απαιτούνται κεφαλαία ελληνικά χωρίς τόνους (επιτρέπεται κενό ή παύλα).");
    }
  });
}


function checkAllCustomerFields() {
  const firstIn = customerForm.elements.user_name; 
  const roleIn = customerForm.elements.role;
  const emailIn = customerForm.elements.email;
  const dateIn = customerForm.elements.registerDate;

  //ελεγχος μεταβλητων που εχουν τοποθετηθει στο customer feed
  validateGreekName(firstIn, document.getElementById("userNameError"), "Όνομα");

  validateField(emailIn, document.getElementById("emailError"), () => {
    const val = emailIn.value.trim().toLowerCase();
    if (!val) {
      emailIn.setCustomValidity("Το email είναι υποχρεωτικό.");
    } else if (!emailRe.test(val)) {
      emailIn.setCustomValidity("Εισάγετε έγκυρη διεύθυνση email.");
    } else if (customers.some((c) => c.email.toLowerCase() === val)) {
      emailIn.setCustomValidity("Αυτό το email χρησιμοποιείται ήδη.");
    }
  });

  validateField(roleIn, document.getElementById("roleError"), () => {
    if (!roleIn.value) {
      roleIn.setCustomValidity("Επιλέξτε ρόλο.");
    }
  });

  validateField(dateIn, document.getElementById("registerDateError"), () => {
    if (!dateIn.value) {
      dateIn.setCustomValidity("Η ημερομηνία εγγραφής είναι υποχρεωτική.");
    }
  });

}

function renderUsers() {
  if (!usersTbody) return;
  usersTbody.replaceChildren();

  const q = (userSearchInput?.value ?? "").trim().toLowerCase();
  const r = roleFilter?.value ?? "all";

  if (usersSummary) {
    usersSummary.textContent = `Σύνολο: ${customers.length} πελάτες`;
  }

  const filtered = customers.filter((c) => {
    const roleMatch = r === "all" || c.role === r;
    const textMatch =
      !q ||
      c.firstName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q);
    return roleMatch && textMatch;
  });

  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty-row";
    td.textContent = "Δεν βρέθηκαν πελάτες";
    tr.append(td);
    usersTbody.append(tr);
    return;
  }

  for (const user of filtered) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${user.firstName}</td>
      <td>${user.role}</td>
      <td>${user.email}</td>
      <td>${user.registerDate}</td>
      <td><button type="button" data-action="delete" data-delete-email="${user.email}">Διαγραφή</button></td>
    `;
    usersTbody.append(tr);
  }
}

if (customerForm) {

  customerForm.addEventListener("input", () => {
    if (customerForm.classList.contains("was-validated")) {
      checkAllCustomerFields();
    }
  });

  customerForm.addEventListener("change", () => {
    if (customerForm.classList.contains("was-validated")) {
      checkAllCustomerFields();
    }
  });

  customerForm.addEventListener("reset", () => {
    customerForm.classList.remove("was-validated");
    customerForm.querySelectorAll(".error-msg").forEach((el) => {
      el.textContent = "";
    });
    setTimeout(setDefaultRegisterDate, 0); // restore the date to the current date 
  });

  customerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    customerForm.classList.add("was-validated");
    checkAllCustomerFields();

    if (!customerForm.checkValidity()) {
      customerForm.querySelector(":invalid")?.focus();
      return;
    }

    customers.push({
      firstName: customerForm.elements.user_name.value.trim(),
      email: customerForm.elements.email.value.trim(),
      role: customerForm.elements.role.value,
      registerDate: customerForm.elements.registerDate.value
    });

    saveCustomers();
    renderUsers();
    customerForm.reset();
    alert("Η εγγραφή πελάτη ολοκληρώθηκε.");
  });
}

usersTbody?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-delete-email]");
  if (!btn) return;
  const emailToDelete = btn.dataset.deleteEmail;
  if (confirm(`Να διαγραφεί ο πελάτης με email ${emailToDelete};`)) {
    customers = customers.filter((c) => c.email !== emailToDelete);
    saveCustomers();
    renderUsers();
  }
});

userSearchInput?.addEventListener("input", renderUsers);
roleFilter?.addEventListener("change", renderUsers);

// ============================================================================
// 6. ΑΡΧΙΚΟΠΟΙΗΣΗ ΕΦΑΡΜΟΓΗΣ
// ============================================================================
setDefaultRegisterDate();
render();
renderUsers();