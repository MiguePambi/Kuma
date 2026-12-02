/**
 * Catálogo oficial y configuración de personalización de Kuma • Dulce & Natural
 */
window.KUMA_DATA = {
  sweetBases: [
    'Nutella',
    'Cajeta',
    'Lechera',
    'Mermelada de fresa'
  ],

  includedFruits: [
    'Fresa natural',
    'Plátano'
  ],

  extraIngredients: [
    { id: 'extra-helado', name: 'Bola de helado extra', price: 10 },
    { id: 'extra-fresa', name: 'Fresa natural', price: 10 },
    { id: 'extra-platano', name: 'Plátano', price: 10 },
    { id: 'extra-nuez', name: 'Nuez troceada', price: 10 },
    { id: 'extra-philadelphia', name: 'Queso crema Philadelphia', price: 10 },
    { id: 'extra-chispas', name: 'Chispas de chocolate / Oreo', price: 10 }
  ],

  products: [
    {
      id: 'crepa-sencilla',
      name: 'Crepa Sencilla',
      category: 'Crepas',
      price: 70,
      image: 'assets/crepa.jpg',
      description:
        'Crepa artesanal recién hecha con base dulce a elegir (Nutella, cajeta, lechera o mermelada de fresa) y 1 fruta incluida.',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: null
    },
    {
      id: 'crepa-helado',
      name: 'Crepa con Helado',
      category: 'Crepas',
      price: 80,
      image: 'assets/crepa.jpg',
      description:
        'Crepa artesanal con base dulce a elegir, 1 fruta y una bola de helado de vainilla.',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: null
    },
    {
      id: 'waffle-sencillo',
      name: 'Waffle Sencillo',
      category: 'Waffles',
      price: 70,
      image: 'assets/waffle.jpg',
      description:
        'Waffle dorado y esponjoso con base dulce a elegir y 1 fruta incluida.',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: null
    },
    {
      id: 'waffle-helado',
      name: 'Waffle con Helado',
      category: 'Waffles',
      price: 80,
      image: 'assets/waffle.jpg',
      description:
        'Waffle recién horneado con bola de helado de vainilla y base dulce a elegir.',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: null
    },
    {
      id: 'chocomio',
      name: 'Chocomio',
      category: 'Chocomio',
      price: 50,
      image: 'assets/chocomio.jpg',
      description:
        'Bebida fría y espumosa de cacao artesanal preparada con auténtico Chocolate Mayordomo de Oaxaca, servida en vaso con hielo y abundante espuma.',
      hasSweetBase: false,
      hasFruit: false,
      comboOptions: null
    },
    {
      id: 'combo-clasico',
      name: 'Combo Kuma Clásico',
      category: 'Combos Kuma',
      price: 110,
      image: 'assets/crepa.jpg',
      description:
        '1 Crepa sencilla o Waffle sencillo a elección + 1 Chocomio frío (ahorro de $10 MXN).',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: ['Crepa sencilla', 'Waffle sencillo']
    },
    {
      id: 'combo-especial',
      name: 'Combo Kuma Especial',
      category: 'Combos Kuma',
      price: 120,
      image: 'assets/waffle.jpg',
      description:
        '1 Crepa con helado o Waffle con helado a elección + 1 Chocomio frío (ahorro de $10 MXN).',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: ['Crepa con helado', 'Waffle con helado']
    }
  ]
};
