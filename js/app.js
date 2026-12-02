const API_ENDPOINT = "/api/gateway";
let products = [];
let cart = JSON.parse(localStorage.getItem("jade_cart") || "[]");

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  initCommonUI();

  if (document.getElementById("product-grid")) loadProducts();
  if (document.getElementById("reviews-grid")) loadReviews();
  if (document.getElementById("admin-orders-body")) loadAdminDashboard();
});

function initCommonUI() {
  const cartBtn = document.getElementById("open-cart");
  const closeCart = document.getElementById("close-cart");
  if (cartBtn) cartBtn.onclick = () => document.getElementById("cart-drawer").classList.add("open");
  if (closeCart) closeCart.onclick = () => document.getElementById("cart-drawer").classList.remove("open");

  const checkoutBtn = document.getElementById("checkout-btn");
  const closeCheckout = document.getElementById("close-checkout");
  if (checkoutBtn) {
    checkoutBtn.onclick = () => {
      if (cart.length === 0) return alert("Your shopping bag is empty.");
      document.getElementById("cart-drawer").classList.remove("open");
      document.getElementById("checkout-total").textContent = "₱" + getCartTotal().toLocaleString();
      document.getElementById("checkout-modal").classList.add("open");
    };
  }
  if (closeCheckout) closeCheckout.onclick = () => document.getElementById("checkout-modal").classList.remove("open");

  const checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) checkoutForm.onsubmit = submitOrder;

  const reviewForm = document.getElementById("review-form");
  if (reviewForm) reviewForm.onsubmit = submitReview;

  const contactForm = document.getElementById("contact-form");
  if (contactForm) contactForm.onsubmit = submitContact;

  const aiToggle = document.getElementById("ai-toggle");
  const aiClose = document.getElementById("ai-close");
  const aiSend = document.getElementById("ai-send");
  if (aiToggle) aiToggle.onclick = () => document.getElementById("ai-window").classList.toggle("open");
  if (aiClose) aiClose.onclick = () => document.getElementById("ai-window").classList.remove("open");
  if (aiSend) aiSend.onclick = sendAiMessage;
}

async function loadProducts() {
  const grid = document.getElementById("product-grid");
  grid.innerHTML = "<p>Loading curated collection...</p>";
  try {
    const res = await fetch(`${API_ENDPOINT}?action=getProducts`);
    const data = await res.json();
    products = data.products || [];
    renderProducts(products);
    setupCategoryFilters();
  } catch (err) {
    grid.innerHTML = "<p>Unable to load catalog. Verify Vercel & Google Apps Script connection.</p>";
  }
}

function renderProducts(list) {
  const grid = document.getElementById("product-grid");
  if (!grid) return;
  const isFeaturedOnly = grid.dataset.featured === "true";
  const displayList = isFeaturedOnly ? list.slice(0, 4) : list;

  grid.innerHTML = displayList.map(p => `
    <article class="card">
      <img src="${p.image}" alt="${p.name}" loading="lazy">
      <div class="card-body">
        <span class="badge">${p.category}</span>
        <h3>${p.name}</h3>
        <p style="font-size:0.88rem;color:#666;">${p.desc}</p>
        <div class="price">₱${Number(p.price).toLocaleString()}</div>
        <small style="color:#888;margin-bottom:0.8rem;">Stock: ${p.stock}</small>
        <div class="card-actions">
          <button class="btn" style="width:100%;" onclick="addToCart('${p.id}')" ${p.stock < 1 ? "disabled" : ""}>
            ${p.stock < 1 ? "Sold Out" : "Add to Bag"}
          </button>
        </div>
      </div>
    </article>
  `).join("");
}

function setupCategoryFilters() {
  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const cat = btn.dataset.category;
      renderProducts(cat === "All" ? products : products.filter(p => p.category === cat));
    };
  });
}

function addToCart(id) {
  const prod = products.find(p => p.id === id);
  if (!prod) return;
  const existing = cart.find(c => c.id === id);
  if (existing) existing.qty += 1;
  else cart.push({ id: prod.id, name: prod.name, price: prod.price, qty: 1 });
  saveCart();
  document.getElementById("cart-drawer").classList.add("open");
}

function removeFromCart(id) {
  cart = cart.filter(c => c.id !== id);
  saveCart();
}

function getCartTotal() {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function saveCart() {
  localStorage.setItem("jade_cart", JSON.stringify(cart));
  updateCartBadge();
  renderCartDrawer();
}

function updateCartBadge() {
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  document.querySelectorAll(".cart-count").forEach(el => (el.textContent = count));
  renderCartDrawer();
}

function renderCartDrawer() {
  const container = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");
  if (!container) return;
  container.innerHTML = cart.length === 0
    ? "<p>Your bag is empty.</p>"
    : cart.map(item => `
      <div class="cart-item">
        <div>
          <strong>${item.name}</strong><br>
          <small>₱${item.price.toLocaleString()} × ${item.qty}</small>
        </div>
        <button onclick="removeFromCart('${item.id}')" style="background:none;border:none;color:red;cursor:pointer;">Remove</button>
      </div>
    `).join("");
  if (totalEl) totalEl.textContent = "₱" + getCartTotal().toLocaleString();
}

async function submitOrder(e) {
  e.preventDefault();
  const ref = document.getElementById("gcash-ref").value.trim();
  if (!/^\d{13}$/.test(ref)) {
    return alert("Please enter a valid 13-digit GCash Reference Number.");
  }

  const payload = {
    action: "createOrder",
    customerName: document.getElementById("cust-name").value,
    email: document.getElementById("cust-email").value,
    phone: document.getElementById("cust-phone").value,
    address: document.getElementById("cust-address").value,
    gcashRef: ref,
    items: cart,
    total: getCartTotal()
  };

  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;
  btn.textContent = "Recording Order...";

  try {
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.status === "success") {
      alert(`Order Placed! Order ID: ${data.order.orderId}\nWe will verify GCash Ref #${ref} shortly.`);
      cart = [];
      saveCart();
      document.getElementById("checkout-modal").classList.remove("open");
      e.target.reset();
      if (document.getElementById("product-grid")) loadProducts();
    }
  } catch (err) {
    alert("Error submitting order. Please try again.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Confirm GCash Order";
  }
}

async function loadReviews() {
  const grid = document.getElementById("reviews-grid");
  try {
    const res = await fetch(`${API_ENDPOINT}?action=getReviews`);
    const data = await res.json();
    const reviews = data.reviews || [];
    grid.innerHTML = reviews.map(r => `
      <div class="review-card">
        <div class="stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>
        <p style="margin:0.5rem 0;">"${r.comment}"</p>
        <strong>- ${r.name}</strong> <small style="color:#888;">(${r.date})</small>
      </div>
    `).join("");
  } catch (e) { console.error(e); }
}

async function submitReview(e) {
  e.preventDefault();
  const payload = {
    action: "addReview",
    name: document.getElementById("rev-name").value,
    rating: document.getElementById("rev-rating").value,
    comment: document.getElementById("rev-comment").value
  };
  await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  e.target.reset();
  loadReviews();
  alert("Thank you for your review!");
}

async function submitContact(e) {
  e.preventDefault();
  const payload = {
    action: "contactMessage",
    name: document.getElementById("contact-name").value,
    email: document.getElementById("contact-email").value,
    message: document.getElementById("contact-msg").value
  };
  await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  e.target.reset();
  alert("Message sent! Jade Pagnanawon's support team will reply soon.");
}

async function sendAiMessage() {
  const input = document.getElementById("ai-text");
  const box = document.getElementById("ai-messages");
  const text = input.value.trim();
  if (!text) return;

  box.innerHTML += `<div class="msg-user">${text}</div>`;
  input.value = "";
  box.scrollTop = box.scrollHeight;

  const res = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "aiChat", message: text })
  });
  const data = await res.json();
  box.innerHTML += `<div class="msg-bot">${data.reply}</div>`;
  box.scrollTop = box.scrollHeight;
}

async function loadAdminDashboard() {
  const res = await fetch(`${API_ENDPOINT}?action=getAll`);
  const json = await res.json();
  const orders = json.data?.orders || [];
  const tbody = document.getElementById("admin-orders-body");

  tbody.innerHTML = orders.map(o => `
    <tr>
      <td><strong>${o.orderId}</strong><br><small>${o.createdAt.split("T")[0]}</small></td>
      <td>${o.customerName}<br><small>${o.phone} | ${o.address}</small></td>
      <td>${o.items.map(i => `${i.name} (x${i.qty})`).join(", ")}</td>
      <td>₱${Number(o.total).toLocaleString()}</td>
      <td><code>${o.gcashRef}</code></td>
      <td>
        <select onchange="updateOrderStatus('${o.orderId}', this.value)">
          <option ${o.status === "Pending GCash Verification" ? "selected" : ""}>Pending GCash Verification</option>
          <option ${o.status === "Paid & Preparing" ? "selected" : ""}>Paid & Preparing</option>
          <option ${o.status === "Shipped" ? "selected" : ""}>Shipped</option>
          <option ${o.status === "Completed" ? "selected" : ""}>Completed</option>
        </select>
      </td>
    </tr>
  `).join("");

  const addProdForm = document.getElementById("add-product-form");
  if (addProdForm) {
    addProdForm.onsubmit = async (e) => {
      e.preventDefault();
      await fetch(API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "addProduct",
          name: document.getElementById("p-name").value,
          category: document.getElementById("p-cat").value,
          price: document.getElementById("p-price").value,
          stock: document.getElementById("p-stock").value,
          image: document.getElementById("p-img").value,
          desc: document.getElementById("p-desc").value
        })
      });
      alert("Product added to Google Drive database!");
      e.target.reset();
    };
  }
}

async function updateOrderStatus(orderId, status) {
  await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "updateOrderStatus", orderId, status })
  });
  alert(`Order ${orderId} updated to: ${status}`);
}
