/**
 * Catálogo oficial y configuración de personalización de Kuma • Dulce & Natural
 */
window.KUMA_DATA = {
  /**
   * Configuración opcional de EmailJS para enviar códigos de verificación reales
   * desde GitHub Pages sin backend (https://www.emailjs.com/).
   * Si se dejan vacíos, la página opera en modo de verificación de prueba local.
   */
  emailVerification: {
    emailjsPublicKey: '',
    emailjsServiceId: '',
    emailjsTemplateId: ''
  },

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
    { id: 'extra-chispas', name: 'Chispas de chocolate / Oreo', price: 10 },
    { id: 'extra-mms', name: "M&M's", price: 10 }
  ],

  products: [
    {
      id: 'crepa-sencilla',
      name: 'Crepa Sencilla',
      category: 'Crepas',
      price: 70,
      image: 'assets/crepa helado.jpg',
      description:
        'Crepa artesanal recién hecha con base dulce a elegir (Nutella, cajeta, lechera o mermelada de fresa) y 1 fruta incluida.',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: null
    },
    {
      id: 'waffle-sencillo',
      name: 'Waffle Sencillo',
      category: 'Waffles',
      price: 70,
      image: 'assets/waffle helado.jpg',
      description:
        'Waffle dorado y esponjoso con base dulce a elegir y 1 fruta incluida.',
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
      price: 100,
      image: 'assets/Combo kuma clásico.jpg',
      description:
        '1 Crepa sencilla o Waffle sencillo a elección + 1 Chocomio frío (ahorro de $20 MXN).',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: ['Crepa sencilla', 'Waffle sencillo']
    },
    {
      id: 'combo-especial',
      name: 'Combo Kuma Especial',
      category: 'Combos Kuma',
      price: 110,
      image: 'assets/Combo kuma especial.jpg',
      description:
        '1 Crepa con helado o Waffle con helado a elección + 1 Chocomio frío (ahorro de $20 MXN).',
      hasSweetBase: true,
      hasFruit: true,
      comboOptions: ['Crepa con helado', 'Waffle con helado']
    }
  ]
};
