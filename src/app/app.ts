import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import * as XLSX from 'xlsx';
import emailjs from '@emailjs/browser';

interface Product {
  id: number;
  name: string;
  type: string;
  category: string;
  subcategory: string;
  brand: string;
  etat: string;
  description: string;
  price: number;
  imageUrl: string;
  images?: string[];
  enPromo: boolean; // colonne "EN PROMO" : oui / non
  ordreHasard: number; // tirage fait au chargement
  promoImage?: string; // PNG sans fond pour le slider
}

interface CartItem extends Product {
  quantity: number;
}

const defaultProducts: Product[] = [];
const EMAILJS_PUBLIC_KEY = 'RTBWoD9sbwPCD5uky';
const EMAILJS_SERVICE_ID = 'service_nwmuuxg';
const EMAILJS_TEMPLATE_ID = 'template_fha1hmp';
const SHOP_EMAIL = 'wajdigabsi003@gmail.com';
const PRODUCTS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1dXgA_XnsOsSxMbgiE7YaptZILFLBTarYfEX3LUnJ5hY/edit?usp=drive_link';

// Valeurs utilisées si l'onglet "config" du Google Sheet est absent ou vide
const DEFAULT_CONFIG = {
  telephone: '21694276592',
  whatsapp: '21694276592',
  frais_livraison: 8,
  email: SHOP_EMAIL,
  adresse: 'Aouina-Ariana,Tunisie'
};

const NO_IMAGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#eef1f5"/><text x="200" y="208" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#64748b">Photo indisponible</text></svg>'
  );

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css', './app.css']
})
export class App implements OnInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private sliderIntervalId: ReturnType<typeof setInterval> | null = null;
  private readonly pageSize = 6;
  private readonly smartphoneKeywords = [
    'smartphone',
    'telephone',
    'telephone portable',
    'mobile',
    'iphone',
    'android'
  ];
  private readonly accessoryKeywords = [
    'accessoire',
    'accessories',
    'coque',
    'chargeur',
    'cable',
    'ecouteur',
    'ecouteurs',
    'airpods',
    'buds',
    'casque',
    'montre',
    'watch',
    'support',
    'power bank'
  ];

  protected readonly config = signal(DEFAULT_CONFIG);
  protected readonly noImage = NO_IMAGE;
  protected readonly products = signal<Product[]>(defaultProducts);
  protected readonly cart = signal<CartItem[]>([]);
  protected readonly page = signal<'home' | 'product' | 'cart' | 'confirmation'>('home');
  private readonly productId = signal<number | null>(null);
  private readonly pickedImage = signal('');
  protected readonly productsLoaded = signal(false);
  protected readonly orderError = signal('');
  protected readonly sending = signal(false);
  private homeScroll = 0;
  private depth = 0;
  protected readonly selectedProduct = computed(
    () => this.products().find((p) => p.id === this.productId()) ?? null
  );
  private readonly brokenImages = signal<string[]>([]);
  protected readonly gallery = computed(() => {
    const product = this.selectedProduct();
    return product ? this.productImages(product).filter((img) => !this.brokenImages().includes(img)) : [];
  });
  protected readonly similarProducts = computed(() => {
    const current = this.selectedProduct();
    if (!current) return [];
    return this.products()
      .filter((p) => p.id !== current.id && p.category === current.category)
      .slice(0, 4);
  });
  protected emailInvalid() {
    return !!this.customerEmail().trim() && !this.isEmailValid(this.customerEmail());
  }
  protected encodeText(value: string) {
    return encodeURIComponent(value);
  }
  // Smartphone d'abord, puis les autres categories par ordre alphabetique
  private compareCategories(a: string, b: string) {
    const rank = (name: string) => (name.toLowerCase().startsWith('smartphone') ? 0 : 1);
    return rank(a) - rank(b) || a.localeCompare(b, 'fr', { sensitivity: 'base' });
  }
  protected hideImage(url: string) {
    this.brokenImages.update((list) => [...list, url]);
  }
  protected readonly selectedImage = computed(() => {
    const images = this.gallery();
    return images.includes(this.pickedImage()) ? this.pickedImage() : images[0] || NO_IMAGE;
  });
  protected readonly customerName = signal('');
  protected readonly customerAddress = signal('');
  protected readonly customerPhone = signal('');
  protected readonly customerEmail = signal('');
  protected readonly filterId = signal('');
  protected readonly filterName = signal('');
  protected readonly filterType = signal('');
  protected readonly filterCategory = signal('');
  protected readonly filterSubcategory = signal('');
  protected readonly filterBrand = signal('');
  protected readonly filterEtat = signal('');
  protected readonly filterDescription = signal('');
  protected readonly filterPriceMin = signal('');
  protected readonly filterPriceMax = signal('');
  protected readonly categoryPages = signal<Record<string, number>>({});
  protected readonly sliderIndexes = signal<Record<number, number>>({});
  protected readonly heroSectionIndexes = signal<Record<string, number>>({});

  protected readonly availableCategories = computed(() =>
    this.uniqueValuesFromProducts(this.productsForFacet('category'), 'category')
      .sort((a, b) => this.compareCategories(a, b))
  );
  protected readonly categoryCards = computed(() =>
    this.availableCategories().map((category) => {
      const products = this.productsForFacetValue('category', category);
      const preview = products.find((product) => product.imageUrl)?.imageUrl || '';

      return {
        name: category,
        count: products.length,
        preview
      };
    })
  );
  protected readonly filteredProductsByCategory = computed(() => {
    const grouped = new Map<string, Product[]>();

    for (const product of this.filteredProducts()) {
      const key = product.category || 'Autres';
      const current = grouped.get(key) || [];
      current.push(product);
      grouped.set(key, current);
    }

    return Array.from(grouped.entries())
      .map(([category, products]) => {
        const totalPages = Math.max(1, Math.ceil(products.length / this.pageSize));
        const currentPage = Math.min(this.categoryPage(category), totalPages);
        const start = (currentPage - 1) * this.pageSize;

        return {
          category,
          totalItems: products.length,
          totalPages,
          currentPage,
          products: products.slice(start, start + this.pageSize)
        };
      })
      .sort((a, b) => this.compareCategories(a.category, b.category));
  });
  protected readonly featuredProducts = computed(() => {
    const source = this.filteredProducts().length ? this.filteredProducts() : this.products();
    return source
      .filter((product) => ((product.images && product.images.length) || product.imageUrl))
      .slice(0, 2);
  });
  // Slider : les articles "EN PROMO = oui", sinon 5 articles au hasard
  protected readonly heroSlides = computed(() => {
    const source = this.filteredProducts().length ? this.filteredProducts() : this.products();
    const withImage = source.filter((product) => this.productImages(product).length > 0);
    const promo = withImage.filter((product) => product.enPromo);
    return promo.length
      ? promo
      : [...withImage].sort((a, b) => a.ordreHasard - b.ordreHasard).slice(0, 5);
  });
  protected readonly availableSubcategories = computed(() =>
    this.uniqueValuesFromProducts(this.productsForFacet('subcategory'), 'subcategory')
  );
  protected readonly availableBrands = computed(() =>
    this.uniqueValuesFromProducts(this.productsForFacet('brand'), 'brand')
  );
  protected readonly availableStates = computed(() =>
    this.uniqueValuesFromProducts(this.productsForFacet('etat'), 'etat')
  );
  protected readonly totalProducts = computed(() => this.products().length);
  protected readonly priceMin = computed(() => {
    const values = this.products().map((product) => product.price);
    return values.length ? Math.min(...values) : 0;
  });
  protected readonly priceMax = computed(() => {
    const values = this.products().map((product) => product.price);
    return values.length ? Math.max(...values) : 0;
  });

  protected readonly filteredProducts = computed(() => {
    const normalize = (value: string) => value.toLowerCase();
    const compareContains = (field: string, filter: string) =>
      !filter || normalize(field).includes(normalize(filter));
    const compareExact = (field: string, filter: string) =>
      !filter || normalize(field) === normalize(filter);

    return this.products().filter((product) => {
      const minPrice = Number(this.filterPriceMin());
      const maxPrice = Number(this.filterPriceMax());

      return (
        compareContains(product.name, this.filterName()) &&
        compareContains(product.type, this.filterType()) &&
        compareExact(product.category, this.filterCategory()) &&
        compareExact(product.subcategory, this.filterSubcategory()) &&
        compareExact(product.brand, this.filterBrand()) &&
        compareExact(product.etat, this.filterEtat()) &&
        compareContains(product.description, this.filterDescription()) &&
        (!this.filterPriceMin() || product.price >= minPrice) &&
        (!this.filterPriceMax() || product.price <= maxPrice)
      );
    });
  });

  protected readonly cartCount = computed(() =>
    this.cart().reduce((total, item) => total + item.quantity, 0)
  );

  protected readonly cartTotal = computed(() =>
    this.cart().reduce((total, item) => total + item.price * item.quantity, 0) + this.config().frais_livraison
  );

  protected readonly cartSubtotal = computed(() =>
    this.cart().reduce((total, item) => total + item.price * item.quantity, 0)
  );

  protected readonly isOrderContactValid = computed(() =>
    this.customerName().trim().length > 1 &&
    this.customerAddress().trim().length > 3 &&
    this.customerCity().trim().length > 1 &&
    this.isPhoneValid(this.customerPhone()) &&
    this.isEmailValid(this.customerEmail())
  );

  protected readonly instagramLink = signal('https://instagram.com/votre_boutique');
  protected toggleNav = false;

  openEmail(event: Event) {
    event.preventDefault();

    if (!this.isBrowser) {
      return;
    }

    window.open(`mailto:${this.config().email}`, '_self');
    this.closeNavbar();
  }

  openProduct(product: Product) {
    this.navigate(`#/produit/${product.id}`);
  }

  changeImage(img: string) {
    this.pickedImage.set(img);
  }

  private navigate(hash: string) {
    this.closeNavbar();
    if (this.isBrowser && window.location.hash !== hash) {
      window.location.hash = hash;
    }
  }

  protected goBack() {
    if (!this.isBrowser) return;
    if (this.depth > 0) {
      window.history.back();
    } else {
      window.location.replace('#/');
    }
  }

  // Chaque page a son adresse : le bouton Retour du telephone fonctionne
  @HostListener('window:hashchange')
  protected onHashChange() {
    if (window.history.state?.depth === undefined) {
      window.history.replaceState({ depth: this.depth + 1 }, '');
    }
    this.depth = window.history.state.depth;
    this.readRoute();
  }

  private readRoute() {
    if (this.page() === 'home') this.homeScroll = window.scrollY;
    const [, name, id] = window.location.hash.split('/');
    this.page.set(
      name === 'produit' ? 'product' : name === 'panier' ? 'cart' : name === 'confirmation' ? 'confirmation' : 'home'
    );
    this.productId.set(name === 'produit' ? Number(id) : null);
    this.pickedImage.set('');
    this.orderError.set('');
    const top = this.page() === 'home' ? this.homeScroll : 0;
    setTimeout(() => window.scrollTo(0, top));
  }

  clearCart() {
    this.cart.set([]);
    this.customerName.set('');
    this.customerAddress.set('');
    this.customerPhone.set('');
    this.customerEmail.set('');
    this.customerCity.set('');
  }

  protected toggleNavbar() {
    this.toggleNav = !this.toggleNav;
  }

  protected closeNavbar() {
    this.toggleNav = false;
  }

  protected resetFilters() {
    this.filterCategory.set('');
    this.filterSubcategory.set('');
    this.filterBrand.set('');
    this.filterEtat.set('');
    this.filterPriceMin.set('');
    this.filterPriceMax.set('');
  }

  protected goHome(event: Event) {
  event.preventDefault(); // évite le rechargement de la page

  this.resetFilters();          // catégorie, sous-catégorie, marque, état, prix
  this.filterName.set('');      // texte recherché
  this.filterId.set('');
  this.filterType.set('');
  this.filterDescription.set('');
  this.categoryPages.set({});   // retour à la page 1 de chaque catégorie
  this.closeNavbar();           // ferme le panneau de recherche
  this.homeScroll = 0;
  this.navigate('#/');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

  protected selectCategory(category: string) {
    if (this.filterCategory() === category) {
      this.resetFilters();
      return;
    }

    this.onCategoryChange(category);
    this.setCategoryPage(category, 1);
  }

  protected onCategoryChange(value: string) {
    this.filterCategory.set(value);
    // Reset dependent filters
    this.filterSubcategory.set('');
    this.filterBrand.set('');
    this.filterEtat.set('');
    if (value) {
      this.setCategoryPage(value, 1);
    }
  }

  protected onSubcategoryChange(value: string) {
    this.filterSubcategory.set(value);
    // Reset dependent filters
    this.filterBrand.set('');
    this.filterEtat.set('');
  }

  protected onBrandChange(value: string) {
    this.filterBrand.set(value);
    // Reset dependent filters
    this.filterEtat.set('');
  }

  protected onEtatChange(value: string) {
    this.filterEtat.set(value);
  }

  protected addToCart(product: Product) {
    const existing = this.cart().find((item) => item.id === product.id);
    if (existing) {
      existing.quantity += 1;
      this.cart.update((items) => [...items]);
      this.openCart();
      return;
    }

    this.cart.update((items) => [...items, { ...product, quantity: 1 }]);
    this.openCart();
  }

  protected removeFromCart(itemId: number) {
    this.cart.update((items) => items.filter((item) => item.id !== itemId));
  }

  protected changeQuantity(itemId: number, delta: number) {
    this.cart.update((items) =>
      items
        .map((item) =>
          item.id === itemId
            ? { ...item, quantity: Math.max(1, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  protected openCart(event?: Event) {
    event?.preventDefault();
    event?.stopPropagation();
    this.navigate('#/panier');
  }

  protected buildOrderText() {
    if (!this.cart().length) {
      return 'Je souhaite passer une commande pour des produits. Merci de me contacter.';
    }

    const lines = this.cart().map(
      (item) =>
        `${item.quantity}x ${item.name || item.brand} (${item.type || item.subcategory}) - ${item.price} TND`
    );

    return `Bonjour,%0AJ'aimerais commander :%0A${lines.join('%0A')}%0A%0ANom : ${this.customerName().trim()}%0AAdresse : ${this.customerAddress().trim()}%0ATelephone : ${this.customerPhone().trim()}%0AEmail : ${this.customerEmail().trim()}%0A%0ATotal : ${this.cartTotal()} TND`;
  }

  // Photos du slider dont le fond clair a été retiré (adresse d'origine -> PNG)
  protected readonly cutouts = signal<Record<string, string>>({});
  private readonly processedImages = new Set<string>();

  constructor() {
    if (this.isBrowser) {
      // Le panier survit au rechargement de la page
      try {
        this.cart.set(JSON.parse(localStorage.getItem('panier') || '[]'));
      } catch {}
      window.history.scrollRestoration = 'manual';
      this.readRoute();
      effect(() => {
        const items = JSON.stringify(this.cart());
        try {
          localStorage.setItem('panier', items);
        } catch {}
      });
    }

    effect(() => {
      if (!this.isBrowser) {
        return;
      }

      for (const product of this.heroSlides()) {
        const url = product.promoImage || product.imageUrl;
        if (url && !this.processedImages.has(url)) {
          this.processedImages.add(url);
          void this.removeLightBackground(url);
        }
      }
    });
  }

  private loadImage(src: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  private async removeLightBackground(url: string) {
    try {
      // Si le site d'origine bloque la lecture de l'image, on passe par le relais weserv.nl
      const img = await this.loadImage(url).catch(() =>
        this.loadImage(`https://images.weserv.nl/?url=${encodeURIComponent(url)}`)
      );
      const scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.round(img.naturalWidth * scale);
      const height = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        return;
      }

      context.drawImage(img, 0, 0, width, height);
      const image = context.getImageData(0, 0, width, height);
      const data = image.data;
      // Gris ou blanc neutre, au moins aussi clair que "min"
      const isNeutral = (p: number, min: number) => {
        const [r, g, b, alpha] = data.subarray(p * 4, p * 4 + 4);
        return alpha > 0 && Math.min(r, g, b) >= min && Math.max(r, g, b) - Math.min(r, g, b) <= 16;
      };

      const border: number[] = [];
      for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
      for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
      const share = (test: (p: number) => boolean) => border.filter(test).length / border.length;

      // Faux fond transparent : un damier blanc et gris dessiné dans l'image
      const white = share((p) => isNeutral(p, 245));
      const grey = share((p) => isNeutral(p, 185) && !isNeutral(p, 238));
      const threshold = white > 0.25 && grey > 0.25 ? 185 : 238;
      const isLight = (p: number) => isNeutral(p, threshold);

      // On ne traite que les photos dont le tour est presque entièrement clair
      if (share(isLight) < 0.9) {
        return;
      }

      // Efface le blanc relié aux bords, sans toucher au blanc à l'intérieur du produit
      const stack = border;
      while (stack.length) {
        const p = stack.pop()!;
        if (!isLight(p)) continue;
        data[p * 4 + 3] = 0;
        const x = p % width;
        if (x > 0) stack.push(p - 1);
        if (x < width - 1) stack.push(p + 1);
        if (p >= width) stack.push(p - width);
        if (p < width * (height - 1)) stack.push(p + width);
      }

      context.putImageData(image, 0, 0);
      const result = canvas.toDataURL('image/png');
      this.cutouts.update((all) => ({ ...all, [url]: result }));
    } catch (error) {
      console.warn('Fond non retire pour cette image :', url, error);
    }
  }

  public async ngOnInit() {
    if (this.isBrowser) {
      emailjs.init(EMAILJS_PUBLIC_KEY);
    }

    void this.loadConfig();
    await this.loadProductsFromSheet();
    this.productsLoaded.set(true);
    this.startSliderAutoplay();
  }

  public ngOnDestroy() {
    if (this.sliderIntervalId) {
      clearInterval(this.sliderIntervalId);
      this.sliderIntervalId = null;
    }
  }

  private async loadConfig() {
    try {
      const id = PRODUCTS_SHEET_URL.match(/\/d\/([^/]+)/)?.[1];
      const response = await fetch(
        `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=config&headers=1`,
        { cache: 'no-store' }
      );
      if (!response.ok) {
        return;
      }

      const workbook = XLSX.read(await response.text(), { type: 'string', raw: true });
      const [row = {}] = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[workbook.SheetNames[0]],
        { defval: '' }
      );
      const text = (key: string) => String(row[key] ?? '').trim();
      const phone = (key: 'telephone' | 'whatsapp') => {
        const digits = text(key).replace(/\D/g, '');
        if (!digits) {
          return DEFAULT_CONFIG[key];
        }
        return digits.length === 8 ? `216${digits}` : digits;
      };
      const fee = text('frais_livraison') ? Number(text('frais_livraison').replace(',', '.')) : NaN;

      this.config.set({
        telephone: phone('telephone'),
        whatsapp: phone('whatsapp'),
        frais_livraison: Number.isFinite(fee) ? fee : DEFAULT_CONFIG.frais_livraison,
        email: text('email') || DEFAULT_CONFIG.email,
        adresse: text('adresse') || DEFAULT_CONFIG.adresse
      });
    } catch (error) {
      console.error('Configuration non chargee, valeurs par defaut utilisees:', error);
    }
  }

  protected displayPhone() {
    return this.config().telephone.replace(/^216/, '').replace(/^(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3');
  }

  protected useNoImage(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img.src !== NO_IMAGE) {
      img.src = NO_IMAGE;
    }
  }

  protected async loadProductsFromSheet() {
    try {
      const response = await fetch(this.buildGoogleSheetCsvUrl(PRODUCTS_SHEET_URL));
      if (!response.ok) {
        throw new Error(`Impossible de charger le CSV Google Sheet: ${response.status} ${response.statusText}`);
      }

      const csvText = await response.text();
      const workbook = XLSX.read(csvText, { type: 'string' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: Array<Record<string, unknown>> = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      const loadedProducts = rows.map((row, index) => {
        const idValue = row['id'] ?? row['ID'] ?? row['Id'];
        const id = Number(idValue) || index + 1000;

        const name = String(row['nom'] ?? row['Nom'] ?? row['name'] ?? row['Name'] ?? 'Produit');
        const type = String(row['type'] ?? row['Type'] ?? 'Telephone');
        const category = String(row['categorie'] ?? row['Categorie'] ?? row['Catégorie'] ?? 'Produit');
        const subcategory = String(
          row['sous-categorie'] ?? row['sous categorie'] ?? row['sous'] ?? row['Sous'] ?? 'Mobile'
        );
        const brand = String(row['marque'] ?? row['Marque'] ?? row['brand'] ?? 'Marque');
        const description = String(
          row['descrption'] ?? row['description'] ?? row['Description'] ?? 'Description non fournie'
        );

        const priceValue =
          row['prix vente'] ??
          row['prix_vente'] ??
          row['Prix vente'] ??
          row['Prix de vente'] ??
          row['price'] ??
          row['Prix'] ??
          row['prix'] ??
          0;

        const price = Number(priceValue) || 0;

        const etat = String(
          row['etat'] ??
            row['Etat'] ??
            row['État'] ??
            row['Etat produit'] ??
            row['condition'] ??
            row['Condition'] ??
            'Neuf'
        );

        const img0 = this.normalizeImageUrl(String(row['image'] ?? ''));
        const img1 = this.normalizeImageUrl(String(row['image1'] ?? ''));
        const img2 = this.normalizeImageUrl(String(row['image2'] ?? ''));
        const img3 = this.normalizeImageUrl(String(row['image3'] ?? ''));
        const img4 = this.normalizeImageUrl(String(row['image4'] ?? ''));

        const images = [...new Set([img0, img1, img2, img3, img4].filter((img) => img && img.trim() !== ''))].slice(0, 5);

        return {
          id,
          name,
          type,
          category,
          subcategory,
          brand,
          etat: etat || 'Neuf',
          description,
          price,
          enPromo: String(row['EN PROMO'] ?? row['en promo'] ?? '').trim().toLowerCase() === 'oui',
          ordreHasard: Math.random(),
          imageUrl: images[0] || '',
          images,
          promoImage: this.normalizeImageUrl(String(row['image_slider'] ?? ''))
        } as Product;
      });

      if (loadedProducts.length) {
        this.products.set(loadedProducts);
      } else {
        console.error('Aucune ligne produit trouvee dans Google Sheet.');
      }
    } catch (error) {
      console.error('Erreur lors du chargement des produits depuis Google Sheet:', error);
    }
  }

  private buildGoogleSheetCsvUrl(url: string) {
    try {
      const parsedUrl = new URL(url);
      const match = parsedUrl.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
      const spreadsheetId = match?.[1];

      if (!spreadsheetId) {
        return url;
      }

      const gid = parsedUrl.searchParams.get('gid') || '0';
      return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`;
    } catch {
      return url;
    }
  }

  protected uniqueValues(field: keyof Product) {
    return Array.from(
      new Set(this.products().map((product) => String(product[field] || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  }

  protected uniqueValuesFromProducts(products: Product[], field: keyof Product) {
    return Array.from(
      new Set(products.map((product) => String(product[field] || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  }

  protected uniqueValuesFiltered(field: keyof Product, filterField: keyof Product, filterValue: string) {
    return Array.from(
      new Set(
        this.products()
          .filter((product) => String(product[filterField] || '').trim() === filterValue)
          .map((product) => String(product[field] || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  }

  protected countByField(field: keyof Product, value: string) {
    return this.products().filter((product) => String(product[field] || '').trim() === value).length;
  }

  protected productsByCategory(category: string) {
    return this.products().filter((product) => String(product.category || '').trim() === category);
  }

  protected productsForFacet(excludedField: keyof Product) {
    return this.products().filter((product) => this.matchesFilters(product, excludedField));
  }

  protected productsForFacetValue(field: keyof Product, value: string) {
    return this.productsForFacet(field).filter(
      (product) => String(product[field] || '').trim() === value
    );
  }

  protected categoryPage(category: string) {
    return this.categoryPages()[category] || 1;
  }

  protected setCategoryPage(category: string, page: number) {
    this.categoryPages.update((pages) => ({
      ...pages,
      [category]: Math.max(1, page)
    }));
  }

  protected nextCategoryPage(category: string, totalPages: number) {
    this.setCategoryPage(category, Math.min(totalPages, this.categoryPage(category) + 1));
  }

  protected prevCategoryPage(category: string) {
    this.setCategoryPage(category, Math.max(1, this.categoryPage(category) - 1));
  }

  protected sliderImage(product: Product) {
    const images = this.productImages(product);
    return images[this.sliderIndex(product) % images.length] || product.imageUrl;
  }

  protected sliderIndex(product: Product) {
    return this.sliderIndexes()[product.id] || 0;
  }

  protected heroSectionIndex(sectionKey: string) {
    return this.heroSectionIndexes()[sectionKey] || 0;
  }

  protected heroSectionProduct(sectionKey: string, products: Product[]) {
    if (!products.length) {
      return null;
    }

    return products[this.heroSectionIndex(sectionKey) % products.length];
  }

  protected nextHeroSectionProduct(sectionKey: string, products: Product[], event?: Event) {
    event?.stopPropagation();
    if (products.length <= 1) {
      return;
    }

    this.heroSectionIndexes.update((indexes) => ({
      ...indexes,
      [sectionKey]: (this.heroSectionIndex(sectionKey) + 1) % products.length
    }));
  }

  protected prevHeroSectionProduct(sectionKey: string, products: Product[], event?: Event) {
    event?.stopPropagation();
    if (products.length <= 1) {
      return;
    }

    this.heroSectionIndexes.update((indexes) => ({
      ...indexes,
      [sectionKey]: (this.heroSectionIndex(sectionKey) - 1 + products.length) % products.length
    }));
  }

  protected goToHeroSectionProduct(sectionKey: string, index: number, event?: Event) {
    event?.stopPropagation();
    this.heroSectionIndexes.update((indexes) => ({
      ...indexes,
      [sectionKey]: index
    }));
  }

  protected nextSliderImage(product: Product, event?: Event) {
    event?.stopPropagation();
    const images = this.productImages(product);
    if (images.length <= 1) {
      return;
    }

    this.sliderIndexes.update((indexes) => ({
      ...indexes,
      [product.id]: (this.sliderIndex(product) + 1) % images.length
    }));
  }

  protected prevSliderImage(product: Product, event?: Event) {
    event?.stopPropagation();
    const images = this.productImages(product);
    if (images.length <= 1) {
      return;
    }

    this.sliderIndexes.update((indexes) => ({
      ...indexes,
      [product.id]: (this.sliderIndex(product) - 1 + images.length) % images.length
    }));
  }

  protected goToSliderImage(product: Product, index: number, event?: Event) {
    event?.stopPropagation();
    this.sliderIndexes.update((indexes) => ({
      ...indexes,
      [product.id]: index
    }));
  }

  protected formatFilterOption(field: keyof Product, value: string) {
    return `${value} (${this.countByField(field, value)})`;
  }

  protected trackByProduct(index: number, product: Product) {
    return product.id;
  }

  protected trackByText(index: number, item: string) {
    return item;
  }

  protected trackByCategoryCard(
    index: number,
    item: {
      name: string;
    }
  ) {
    return item.name;
  }

  protected trackByCategoryGroup(
    index: number,
    item: {
      category: string;
    }
  ) {
    return item.category;
  }

  protected trackByHeroSection(
    index: number,
    item: {
      key: string;
    }
  ) {
    return item.key;
  }

  protected updateCustomerPhone(value: string) {
    this.customerPhone.set(value);
  }

  protected updateCustomerEmail(value: string) {
    this.customerEmail.set(value);
  }

  protected submitWhatsappOrder() {
    if (!this.canSubmitOrder() || !this.isBrowser) {
      return;
    }

    window.open(this.whatsappLink(), '_blank', 'noopener,noreferrer');
  }

  protected submitEmailOrder() {
    if (!this.canSubmitOrder() || !this.isBrowser) {
      return;
    }

    window.location.href = this.emailLink();
  }

  protected canSubmitOrder() {
    if (!this.cart().length) {
      return false;
    }

    if (this.isOrderContactValid()) {
      return true;
    }

    this.orderError.set('Merci de saisir votre nom, adresse, ville de livraison, telephone et un email valide.');

    return false;
  }

  private isPhoneValid(value: string) {
    return value.trim().replace(/\s+/g, '').length >= 8;
  }

  private isEmailValid(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  private matchesFilters(product: Product, excludedField?: keyof Product) {
    const normalize = (value: string) => value.toLowerCase();
    const compareContains = (field: string, filter: string) =>
      !filter || normalize(field).includes(normalize(filter));
    const compareExact = (field: string, filter: string) =>
      !filter || normalize(field) === normalize(filter);

    const minPrice = Number(this.filterPriceMin());
    const maxPrice = Number(this.filterPriceMax());

    return (
      (excludedField === 'name' || compareContains(product.name, this.filterName())) &&
      (excludedField === 'type' || compareContains(product.type, this.filterType())) &&
      (excludedField === 'category' || compareExact(product.category, this.filterCategory())) &&
      (excludedField === 'subcategory' ||
        compareExact(product.subcategory, this.filterSubcategory())) &&
      (excludedField === 'brand' || compareExact(product.brand, this.filterBrand())) &&
      (excludedField === 'etat' || compareExact(product.etat, this.filterEtat())) &&
      (excludedField === 'description' ||
        compareContains(product.description, this.filterDescription())) &&
      (!this.filterPriceMin() || product.price >= minPrice) &&
      (!this.filterPriceMax() || product.price <= maxPrice)
    );
  }

  private startSliderAutoplay() {
    if (!this.isBrowser) {
      return;
    }

    if (this.sliderIntervalId) {
      clearInterval(this.sliderIntervalId);
    }

    this.sliderIntervalId = setInterval(() => {
      for (const product of this.featuredProducts()) {
        this.nextSliderImage(product);
      }

      this.nextHeroSectionProduct('main', this.heroSlides());
    }, 4000);
  }

  private productImages(product: Product) {
    const images = (product.images || []).filter((img) => img && img.trim() !== '');
    if (images.length) {
      return images;
    }

    return product.imageUrl ? [product.imageUrl] : [];
  }

  private normalizeImageUrl(url: string) {
    const value = String(url || '').trim();
    if (!value) {
      return '';
    }

    // If it's already a full URL (http/https), check for Drive conversion
    if (value.startsWith('http://') || value.startsWith('https://')) {
      try {
        const parsed = new URL(value);
        const hostname = parsed.hostname.toLowerCase();

        if (hostname.endsWith('drive.google.com')) {
          if (parsed.pathname.startsWith('/file/d/')) {
            const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
            if (match?.[1]) {
              const converted = `https://drive.google.com/uc?export=view&id=${match[1]}`;
              console.log('Converted Drive URL:', value, '->', converted);
              return converted;
            }
          }

          if (parsed.pathname === '/open' || parsed.pathname === '/uc') {
            const id = parsed.searchParams.get('id');
            if (id) {
              const converted = `https://drive.google.com/uc?export=view&id=${id}`;
              console.log('Converted Drive URL:', value, '->', converted);
              return converted;
            }
          }
        }
      } catch {
        // Keep the original value if URL parsing fails.
      }

      return value;
    }

    // If it's a relative path or just filename, assume it's in assets/src
    const localPath = value.replace(/^\/+/, '');
    if (localPath.startsWith('assets/src/')) {
      return `/${localPath}`;
    }

    if (localPath.startsWith('assets/')) {
      return `/assets/src/${localPath.slice('assets/'.length)}`;
    }

    const encodedValue = encodeURIComponent(localPath).replace(/%20/g, '%20');
    return `/assets/src/${encodedValue}`;
  }

  private isSmartphoneProduct(product: Product) {
    return this.matchesKeyword(product, this.smartphoneKeywords) || !this.isAccessoryProduct(product);
  }

  private isAccessoryProduct(product: Product) {
    return this.matchesKeyword(product, this.accessoryKeywords);
  }

  private matchesKeyword(product: Product, keywords: string[]) {
    const haystack = `${product.category} ${product.subcategory} ${product.type} ${product.name}`.toLowerCase();
    return keywords.some((keyword) => haystack.includes(keyword));
  }

  generateOrderMessage(): string {
    let msg = 'Nouvelle commande - Bilel WordStore\n\nProduits :\n';

    this.cart().forEach((item) => {
      msg += `- ${item.brand} ${item.subcategory} x${item.quantity}\n`;
    });

    msg += `\nNom : ${this.customerName().trim() || 'Non fourni'}\nAdresse : ${this.customerAddress().trim() || 'Non fournie'}\nTelephone : ${this.customerPhone().trim() || 'Non fourni'}\nEmail : ${this.customerEmail().trim() || 'Non fourni'}\n`;
    msg += `\nTotal : ${this.cartTotal()} TND\n\nMerci de confirmer la commande`;

    return encodeURIComponent(msg);
  }

  whatsappLink(): string {
    const phone = this.config().whatsapp;
    return `https://wa.me/${phone}?text=${this.generateOrderMessage()}`;
  }

  facebookLink(): string {
    const msg = this.generateOrderMessage();
    return `https://m.me/votre_page?ref=${msg}`;
  }

  emailLink(): string {
    const items = this.cart();
    const body = items.map((item) => `- ${item.brand} ${item.subcategory} x${item.quantity}`).join('\n');
    const total = this.cartTotal();
    const subject = 'Commande Bilel WordStore';
    const message = `Bonjour,\n\nJe souhaite commander :\n\n${body}\n\nNom : ${this.customerName().trim() || 'Non fourni'}\nAdresse : ${this.customerAddress().trim() || 'Non fournie'}\nTelephone : ${this.customerPhone().trim() || 'Non fourni'}\nEmail : ${this.customerEmail().trim() || 'Non fourni'}\n\nTotal: ${total} TND\n\nMerci.`;

    return `mailto:${this.config().email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  }

  protected async sendOrderEmail() {
    if (!this.isBrowser || this.sending()) {
      return;
    }

    if (!this.canSubmitOrder()) {
      return;
    }

    const items = this.cart();
    const orderDetails = items
      .map((item) => `${item.quantity}x ${item.name} (${item.brand}) - ${item.price} TND`)
      .join('\n');

    const hasValidPhone = this.isPhoneValid(this.customerPhone());
    const hasValidEmail = this.isEmailValid(this.customerEmail());
    const customerName = this.customerName().trim() || 'Client';
    const customerAddress = `${this.customerAddress().trim()}, ${this.customerCity().trim()}`;
    const customerPhone = hasValidPhone ? this.customerPhone().trim() : 'Non fourni';
    const customerEmail = hasValidEmail ? this.customerEmail().trim() : 'Non fourni';
    const orderMessage = `Nouvelle commande depuis le site\n\nProduits:\n${orderDetails || 'Panier vide'}\n\nNom: ${customerName}\nAdresse: ${customerAddress}\nTelephone: ${customerPhone}\nEmail: ${customerEmail}\nTotal: ${this.cartTotal()} TND`;

    const templateParams = {
      to_email: this.config().email,
      customer_name: customerName,
      customer_address: customerAddress,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      order_details: orderDetails,
      order_total: this.cartTotal(),
      from_email: customerEmail,
      reply_to: customerEmail,
      address: customerAddress,
      phone: customerPhone,
      subject: 'Nouvelle commande Bilel WordStore',
      message: orderMessage,
      from_name: customerName,
      name: customerName,
      email: customerEmail,
      title: 'Nouvelle commande Bilel WordStore',
      panier: orderDetails,
      total: `${this.cartTotal()} TND`
    };

    this.sending.set(true);
    this.orderError.set('');
    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
      this.clearCart();
      window.location.replace('#/confirmation');
    } catch (error) {
      console.error('Erreur lors de l envoi de l email:', error);
      this.orderError.set('La commande n a pas pu etre envoyee. Reessayez ou commandez par WhatsApp.');
    } finally {
      this.sending.set(false);
    }
  }
  protected readonly showOrderChoice = signal(false);
  protected readonly customerCity = signal('');

protected whatsappOrderLink(): string {
  const phone = this.config().whatsapp;
  const dt = (value: number) => `${value.toLocaleString('fr-FR').replace(/\s/g, ' ')} DT`;
  const email = this.customerEmail().trim();

  const message = [
    'Bonjour, je souhaite passer une commande.',
    '',
    'Informations client :',
    '',
    `* Nom : ${this.customerName().trim()}`,
    `* Téléphone : ${this.customerPhone().trim() || 'Non fourni'}`,
    `* Ville : ${this.customerCity().trim() || 'Non fournie'}`,
    `* Adresse : ${this.customerAddress().trim()}`,
    ...(email ? [`* Email : ${email}`] : []),
    '',
    'Produits :',
    '',
    ...this.cart().map(
      (item) => `* ${item.name} × ${item.quantity} : ${dt(item.price * item.quantity)}`
    ),
    '',
    `Sous-total : ${dt(this.cartSubtotal())}`,
    `Livraison : ${dt(this.config().frais_livraison)}`,
    `Total : ${dt(this.cartTotal())}`,
    '',
    'Merci de confirmer ma commande.'
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
}
