const XLSX = require('xlsx');

const data = [
  {
    id: 1,
    nom: 'Galaxy A54 5G',
    type: 'Smartphone',
    categorie: 'Smartphone',
    'sous-categorie': 'Android',
    marque: 'Samsung',
    descrption: 'Écran Super AMOLED, triple caméra, batterie longue durée.',
    'prix vente': 1199,
    image: 'https://via.placeholder.com/520x320.png?text=Galaxy+A54+5G'
  },
  {
    id: 2,
    nom: 'iPhone 15',
    type: 'Smartphone',
    categorie: 'Smartphone',
    'sous-categorie': 'iOS',
    marque: 'Apple',
    descrption: '128 Go, Dynamic Island, appareil photo Pro.',
    'prix vente': 2799,
    image: 'https://via.placeholder.com/520x320.png?text=iPhone+15'
  },
  {
    id: 3,
    nom: 'Redmi Note 13 Pro',
    type: 'Smartphone',
    categorie: 'Smartphone',
    'sous-categorie': 'Android',
    marque: 'Xiaomi',
    descrption: 'Grand écran, autonomie longue durée.',
    'prix vente': 899,
    image: 'https://via.placeholder.com/520x320.png?text=Redmi+Note+13+Pro'
  },
  {
    id: 4,
    nom: 'Chargeur USB-C 65W',
    type: 'Accessoire',
    categorie: 'Accessoire',
    'sous-categorie': 'Chargeur',
    marque: 'Anker',
    descrption: 'Chargeur rapide pour téléphone et tablette.',
    'prix vente': 159,
    image: 'https://via.placeholder.com/520x320.png?text=Chargeur+USB-C+65W'
  },
  {
    id: 5,
    nom: 'Reno 12',
    type: 'Smartphone',
    categorie: 'Smartphone',
    'sous-categorie': 'Android',
    marque: 'Oppo',
    descrption: 'Appareil photo haute résolution et design élégant.',
    'prix vente': 1049,
    image: 'https://via.placeholder.com/520x320.png?text=Reno+12'
  }
];

const workbook = XLSX.utils.book_new();
const worksheet = XLSX.utils.json_to_sheet(data, {
  header: ['id', 'nom', 'type', 'categorie', 'sous-categorie', 'marque', 'descrption', 'prix vente', 'image']
});
XLSX.utils.book_append_sheet(workbook, worksheet, 'Produits');
XLSX.writeFile(workbook, 'assets/data3.xlsx');
console.log('Created assets/data3.xlsx');
