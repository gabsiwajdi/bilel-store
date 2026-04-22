const fs = require('fs');
const path = require('path');
const content = `:root {
  font-family: Inter, system-ui, sans-serif;
  color: #102a43;
  background: #eff6ff;
  line-height: 1.5;
}

* {
  box-sizing: border-box;
}

html,
body {
  min-height: 100%;
}

body {
  margin: 0;
  min-height: 100vh;
  background: radial-gradient(circle at top left, rgba(59, 130, 246, 0.18), transparent 28%),
    radial-gradient(circle at bottom right, rgba(96, 165, 250, 0.16), transparent 30%),
    #f8fbff;
}

button,
select,
input {
  font: inherit;
}

input,
select {
  width: 100%;
  min-height: 3rem;
  border: 1px solid rgba(148, 163, 184, 0.4);
  border-radius: 1rem;
  padding: 0.95rem 1rem;
  background: rgba(255, 255, 255, 0.92);
  color: #102a43;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

input:focus,
select:focus {
  outline: none;
  border-color: #60a5fa;
  box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
}

input::placeholder {
  color: #94a3b8;
}

.page-shell {
  width: min(1200px, calc(100% - 2rem));
  margin: 0 auto;
  padding: 1.5rem 0 3rem;
}

.header {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1rem;
  align-items: center;
  padding: 1.25rem 1.75rem;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 1.5rem;
  box-shadow: 0 24px 80px rgba(15, 23, 42, 0.08);
}

.brand {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.brand-name {
  font-weight: 800;
  font-size: 1.35rem;
  letter-spacing: -0.02em;
}

.brand-tag {
  color: #475569;
  font-size: 0.95rem;
}

.header-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  justify-content: flex-end;
  color: #475569;
  font-size: 0.95rem;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(320px, 1fr);
  gap: 1.75rem;
  margin-top: 1.75rem;
}

.hero p,
.hero strong {
  margin: 0;
}

.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.24em;
  color: #2563eb;
  font-weight: 800;
  margin-bottom: 1rem;
  font-size: 0.85rem;
}

.hero h1 {
  margin: 0 0 1rem;
  font-size: clamp(2.3rem, 4vw, 3.8rem);
  line-height: 1.02;
  color: #0f172a;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  margin-top: 1.5rem;
}

.hero-panel {
  padding: 1.75rem;
  background: linear-gradient(180deg, #ffffff 0%, #eff6ff 100%);
  border: 1px solid rgba(59, 130, 246, 0.16);
  border-radius: 1.75rem;
  box-shadow: 0 24px 80px rgba(59, 130, 246, 0.09);
}

.hero-panel strong {
  display: block;
  margin-bottom: 0.85rem;
  font-size: 1rem;
  color: #1e293b;
}

.import-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.hint {
  margin-top: 1rem;
  color: #475569;
  font-size: 0.95rem;
}

.filters {
  display: grid;
  gap: 1rem;
  margin: 2rem 0 1rem;
}

.filter-bar {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.filter-control {
  display: grid;
  gap: 0.5rem;
}

.filter-control label {
  color: #334155;
  font-size: 0.85rem;
  font-weight: 700;
}

.filter-summary {
  display: flex;
  justify-content: flex-end;
  color: #0f172a;
  font-weight: 700;
  font-size: 0.95rem;
}

.products {
  display: grid;
  gap: 1.5rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.product-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.75rem;
  border-radius: 1.75rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, #f8fbff 100%);
  box-shadow: 0 30px 90px rgba(15, 23, 42, 0.08);
  border: 1px solid rgba(59, 130, 246, 0.12);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.product-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 32px 110px rgba(15, 23, 42, 0.14);
}

.product-card-image-wrapper {
  width: 100%;
  min-height: 220px;
  border-radius: 1.5rem;
  overflow: hidden;
  background: linear-gradient(180deg, #dbeafe 0%, #eff6ff 100%);
}

.product-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.card-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.product-id {
  color: #475569;
  font-size: 0.95rem;
}

.product-tagline {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0;
}

.product-tagline span,
.product-field {
  display: inline-flex;
  padding: 0.4rem 0.85rem;
  border-radius: 9999px;
  background: rgba(59, 130, 246, 0.12);
  color: #1d4ed8;
  font-size: 0.85rem;
  font-weight: 700;
}

.card-meta-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.product-badge {
  display: inline-flex;
  padding: 0.5rem 1rem;
  border-radius: 9999px;
  background: #eff6ff;
  color: #1e3a8a;
  font-size: 0.85rem;
  font-weight: 700;
}

.product-card h2 {
  margin: 0;
  font-size: 1.35rem;
  letter-spacing: -0.03em;
  color: #0f172a;
}

.product-brand,
.product-subtitle {
  margin: 0;
  color: #475569;
  font-size: 0.95rem;
}

.product-brand {
  font-weight: 600;
}

.product-description {
  color: #334155;
  margin: 0;
  min-height: 4.75rem;
}

.product-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.button {
  border: none;
  border-radius: 9999px;
  padding: 0.95rem 1.3rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.button:hover {
  box-shadow: 0 16px 40px rgba(59, 130, 246, 0.2);
  transform: translateY(-1px);
}

.primary {
  color: #ffffff;
  background: linear-gradient(135deg, #2563eb, #60a5fa);
}

.secondary {
  color: #2563eb;
  background: #eff6ff;
}

.outline {
  color: #1f2937;
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: rgba(255, 255, 255, 0.9);
}

.empty-state,
.empty-message {
  padding: 2rem;
  text-align: center;
  color: #475569;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 1.25rem;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.cart {
  margin-top: 2rem;
  padding: 1.75rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, #eff6ff 100%);
  border-radius: 1.75rem;
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.08);
}

.cart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.cart-list {
  display: grid;
  gap: 1rem;
}

.cart-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.96);
  border-radius: 1.25rem;
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.cart-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.small {
  min-width: 2.2rem;
  min-height: 2.2rem;
  border-radius: 0.85rem;
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: #ffffff;
}

.remove {
  color: #dc2626;
  background: transparent;
  border: 1px solid rgba(248, 113, 113, 0.4);
}

.cart-total {
  display: flex;
  justify-content: space-between;
  padding: 1rem;
  background: rgba(59, 130, 246, 0.12);
  border-radius: 1rem;
  font-weight: 700;
}

.order-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1rem;
}

.social-links {
  display: flex;
  gap: 1rem;
  margin-top: 1rem;
}

.social-links a {
  color: #2563eb;
  text-decoration: none;
  font-weight: 700;
}

.footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 2rem;
  padding: 1.25rem 1.75rem;
  background: #0f172a;
  color: #f8fafc;
  border-radius: 1.25rem;
}

@media (max-width: 960px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .products {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .page-shell {
    width: min(100%, calc(100% - 2rem));
  }

  .header,
  .hero-panel,
  .cart,
  .product-card {
    border-radius: 1.2rem;
  }

  .products {
    grid-template-columns: 1fr;
  }

  .filter-bar {
    grid-template-columns: 1fr;
  }

  .filter-group select {
    min-width: 100%;
  }
}
`;
fs.writeFileSync(path.join(process.cwd(), 'src/app/app.scss'), content, 'utf8');
