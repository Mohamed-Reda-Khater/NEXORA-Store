'use strict';

/**
 * Loads the shop catalogue (categories and products) into the database in
 * MONGODB_URI. It writes nothing else: no users, no orders, no reviews.
 *
 *   npm run catalogue            add or update the catalogue
 *   npm run catalogue -- --fresh wipe categories and products first
 *
 * The shop starts with no accounts. Create the first admin with
 * `npm run admin:create` (see README).
 */
const mongoose = require('mongoose');

const { connectDB, disconnectDB } = require('../src/config/db');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const AR_COPY = require('../src/data/catalogue.ar.json');

const CATEGORIES = [
  { name: "Audio", description: "Headphones, speakers and the things that play music." },
  { name: "Tech", description: "Keyboards, cameras and desk gear that earns its space." },
  { name: "Carry", description: "Bags and cases built to be used, not protected." },
  { name: "Home", description: "Objects for the desk, the shelf and the kitchen." },
  { name: "Everyday", description: "Watches, glasses and the things you reach for daily." },
];

const PRODUCTS = [
  {
    "slug": "aria-over-ear-headphones",
    "name": "Aria Over-Ear Headphones",
    "brand": "Auralis",
    "category": "Audio",
    "price": 8900,
    "compareAtPrice": 10500,
    "stock": 12,
    "description": "Closed-back headphones with 40 mm drivers, memory-foam earcups and 38 hours of playback. Bluetooth 5.3 with multipoint, USB-C charging and a 3.5 mm cable for wired listening.",
    "image": "/uploads/products/aria-over-ear-headphones.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/3945667/"
  },
  {
    "slug": "pulse-wireless-earbuds",
    "name": "Pulse Wireless Earbuds",
    "brand": "Auralis",
    "category": "Audio",
    "price": 3450,
    "compareAtPrice": 4500,
    "stock": 24,
    "description": "Compact earbuds with active noise cancelling, transparency mode and a pocketable case that adds three extra charges. Six hours per charge, IPX4, touch controls on the stem.",
    "image": "/uploads/products/pulse-wireless-earbuds.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/33307532/"
  },
  {
    "slug": "drift-bluetooth-speaker",
    "name": "Drift Portable Speaker",
    "brand": "Auralis",
    "category": "Audio",
    "price": 2900,
    "compareAtPrice": 3750,
    "stock": 18,
    "description": "A 20 W speaker with a passive bass radiator and a woven carry loop. Twenty hours of playback, IPX7 waterproofing, and stereo pairing with a second Drift.",
    "image": "/uploads/products/drift-bluetooth-speaker.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/39809998/"
  },
  {
    "slug": "wave-studio-microphone",
    "name": "Wave Studio Microphone",
    "brand": "Auralis",
    "category": "Audio",
    "price": 5200,
    "compareAtPrice": null,
    "stock": 9,
    "description": "Cardioid condenser microphone on a weighted desk stand, with a built-in headphone monitor and gain dial. USB-C plug and play, 24-bit / 96 kHz.",
    "image": "/uploads/products/wave-studio-microphone.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/4319926/"
  },
  {
    "slug": "tone-turntable",
    "name": "Tone Belt-Drive Turntable",
    "brand": "Auralis",
    "category": "Audio",
    "price": 12500,
    "compareAtPrice": null,
    "stock": 5,
    "description": "Belt-drive turntable with a damped plinth, carbon tonearm and pre-fitted moving-magnet cartridge. Switchable phono preamp so it plugs straight into powered speakers.",
    "image": "/uploads/products/tone-turntable.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/7098013/"
  },
  {
    "slug": "shift-mechanical-keyboard",
    "name": "Shift 75% Mechanical Keyboard",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 4300,
    "compareAtPrice": 5600,
    "stock": 14,
    "description": "A 75% layout in an aluminium case with gasket mounting, hot-swappable switches and PBT keycaps. Wired USB-C and 2.4 GHz wireless, with a machined volume knob.",
    "image": "/uploads/products/shift-mechanical-keyboard.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/35655044/"
  },
  {
    "slug": "glide-wireless-mouse",
    "name": "Glide Wireless Mouse",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 1950,
    "compareAtPrice": 2550,
    "stock": 30,
    "description": "Ambidextrous 26,000 DPI sensor in a 62 g shell, with silent switches and a 70-day battery on one charge. Slips into a laptop sleeve, tracks on glass.",
    "image": "/uploads/products/glide-wireless-mouse.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/34396238/"
  },
  {
    "slug": "lens-mirrorless-camera",
    "name": "Lens M50 Mirrorless Camera",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 34900,
    "compareAtPrice": null,
    "stock": 4,
    "description": "24 MP APS-C sensor with a tilting touchscreen, 4K video and in-body stabilisation. Ships with the 15-45 mm zoom, a spare battery and a woven strap.",
    "image": "/uploads/products/lens-mirrorless-camera.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/32130078/"
  },
  {
    "slug": "core-power-bank",
    "name": "Core 20K Power Bank",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 1450,
    "compareAtPrice": null,
    "stock": 40,
    "description": "20,000 mAh with 65 W USB-C output, enough to charge a laptop and a phone at the same time. Digital readout, pass-through charging, cabin-safe.",
    "image": "/uploads/products/core-power-bank.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/34338614/"
  },
  {
    "slug": "dock-usb-c-hub",
    "name": "Dock 7-in-1 USB-C Hub",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 2250,
    "compareAtPrice": null,
    "stock": 22,
    "description": "Seven ports in a machined aluminium body: HDMI at 4K 60, two USB-A, USB-C power delivery, SD and microSD readers. Bus-powered, no adapter needed.",
    "image": "/uploads/products/dock-usb-c-hub.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/20076003/"
  },
  {
    "slug": "loop-smartwatch",
    "name": "Loop Smartwatch",
    "brand": "Kinetik",
    "category": "Tech",
    "price": 6700,
    "compareAtPrice": 8700,
    "stock": 11,
    "description": "A 1.4 inch always-on display in a 42 mm case, with heart rate, sleep and GPS tracking. Ten days of battery, 5 ATM water resistance, quick-release bands.",
    "image": "/uploads/products/loop-smartwatch.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/437037/"
  },
  {
    "slug": "trail-backpack",
    "name": "Trail 24L Backpack",
    "brand": "Northbound",
    "category": "Carry",
    "price": 3900,
    "compareAtPrice": null,
    "stock": 16,
    "description": "Water-resistant 24 L pack with a padded 16 inch laptop sleeve, a side-access camera pocket and a roll-top closure. Recycled 900D shell, load-bearing hip belt.",
    "image": "/uploads/products/trail-backpack.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/37923466/"
  },
  {
    "slug": "weekender-duffel",
    "name": "Weekender Leather Duffel",
    "brand": "Northbound",
    "category": "Carry",
    "price": 9800,
    "compareAtPrice": null,
    "stock": 6,
    "description": "Full-grain leather duffel with a 45 L body, brass hardware and a canvas-lined interior with a shoe compartment. Fits a cabin locker, ages well.",
    "image": "/uploads/products/weekender-duffel.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/1058959/"
  },
  {
    "slug": "cabin-suitcase",
    "name": "Cabin Hard-Shell Suitcase",
    "brand": "Northbound",
    "category": "Carry",
    "price": 7400,
    "compareAtPrice": null,
    "stock": 8,
    "description": "Polycarbonate cabin case with a TSA lock, silent 360 degree wheels and a compression-pressed interior. Cabin-legal on regional carriers, 38 L.",
    "image": "/uploads/products/cabin-suitcase.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/5490186/"
  },
  {
    "slug": "sling-crossbody",
    "name": "Sling Crossbody 6L",
    "brand": "Northbound",
    "category": "Carry",
    "price": 1850,
    "compareAtPrice": null,
    "stock": 25,
    "description": "Six litres across the chest or over the shoulder, with a magnetic quick-release buckle and a padded phone pocket. Ripstop nylon, water-repellent zip.",
    "image": "/uploads/products/sling-crossbody.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/22432986/"
  },
  {
    "slug": "field-wallet",
    "name": "Field Leather Wallet",
    "brand": "Northbound",
    "category": "Carry",
    "price": 1250,
    "compareAtPrice": null,
    "stock": 35,
    "description": "Vegetable-tanned leather card holder for six cards plus folded notes, stitched with waxed thread. Slim enough for a front pocket, and it darkens with use.",
    "image": "/uploads/products/field-wallet.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/33277784/"
  },
  {
    "slug": "halo-desk-lamp",
    "name": "Halo Desk Lamp",
    "brand": "Terracotta",
    "category": "Home",
    "price": 3600,
    "compareAtPrice": 4700,
    "stock": 13,
    "description": "An adjustable arm lamp with a 9 W warm-white LED panel, three brightness steps and a weighted base. Reach of 45 cm, no glare on a screen.",
    "image": "/uploads/products/halo-desk-lamp.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/7193653/"
  },
  {
    "slug": "clay-ceramic-mug",
    "name": "Clay Ceramic Mug",
    "brand": "Terracotta",
    "category": "Home",
    "price": 480,
    "compareAtPrice": null,
    "stock": 60,
    "description": "Stoneware mug thrown in a matte sand glaze, 350 ml, dishwasher and microwave safe. The rim is left slightly uneven, so each one differs.",
    "image": "/uploads/products/clay-ceramic-mug.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/8512217/"
  },
  {
    "slug": "flask-insulated-bottle",
    "name": "Flask Insulated Bottle",
    "brand": "Terracotta",
    "category": "Home",
    "price": 890,
    "compareAtPrice": null,
    "stock": 45,
    "description": "Double-walled stainless steel, 750 ml, keeps drinks cold for 24 hours or hot for 12. Leak-proof lid with a carry loop, fits a bike cage.",
    "image": "/uploads/products/flask-insulated-bottle.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/7879984/"
  },
  {
    "slug": "brew-pour-over-set",
    "name": "Brew Pour-Over Set",
    "brand": "Terracotta",
    "category": "Home",
    "price": 1650,
    "compareAtPrice": null,
    "stock": 20,
    "description": "A glass dripper, a 600 ml server and a stainless filter, sized for two cups. The server doubles as a decanter and is safe on the hob.",
    "image": "/uploads/products/brew-pour-over-set.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/29498508/"
  },
  {
    "slug": "ember-candle",
    "name": "Ember Scented Candle",
    "brand": "Terracotta",
    "category": "Home",
    "price": 720,
    "compareAtPrice": null,
    "stock": 28,
    "description": "Cedar, black pepper and amber in a reusable stoneware vessel, 220 g and around 45 hours of burn. Cotton wick, no paraffin.",
    "image": "/uploads/products/ember-candle.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/18688245/"
  },
  {
    "slug": "terra-planter",
    "name": "Terra Ceramic Planter",
    "brand": "Terracotta",
    "category": "Home",
    "price": 640,
    "compareAtPrice": null,
    "stock": 26,
    "description": "A 14 cm planter with a drainage hole and a matching saucer, glazed inside and left raw outside so it breathes. Suits a cactus or a small fern.",
    "image": "/uploads/products/terra-planter.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/97260/"
  },
  {
    "slug": "fold-sunglasses",
    "name": "Fold Sunglasses",
    "brand": "Fieldnote",
    "category": "Everyday",
    "price": 2100,
    "compareAtPrice": null,
    "stock": 0,
    "description": "Acetate frames with polarised CR-39 lenses, category 3, UV400. Spring hinges and a folding case that fits a jacket pocket.",
    "image": "/uploads/products/fold-sunglasses.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/6253858/"
  },
  {
    "slug": "meridian-watch",
    "name": "Meridian Automatic Watch",
    "brand": "Fieldnote",
    "category": "Everyday",
    "price": 11900,
    "compareAtPrice": null,
    "stock": 7,
    "description": "A 38 mm automatic with a sapphire crystal, a display caseback and 100 m water resistance. Brushed steel case on a quick-release leather strap.",
    "image": "/uploads/products/meridian-watch.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/8327557/"
  },
  {
    "slug": "runner-sneakers",
    "name": "Runner Low Sneakers",
    "brand": "Fieldnote",
    "category": "Everyday",
    "price": 4750,
    "compareAtPrice": null,
    "stock": 15,
    "description": "A low-profile runner in knit mesh over a cushioned foam midsole, with a rubber outsole that grips wet pavement. Runs true to size, 265 g.",
    "image": "/uploads/products/runner-sneakers.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/1461048/"
  },
  {
    "slug": "everyday-tote",
    "name": "Everyday Canvas Tote",
    "brand": "Fieldnote",
    "category": "Everyday",
    "price": 1350,
    "compareAtPrice": null,
    "stock": 23,
    "description": "Heavy 16 oz cotton canvas with a reinforced base, an inside zip pocket and handles long enough to sit on a shoulder. Holds a 15 inch laptop and a market run.",
    "image": "/uploads/products/everyday-tote.jpg",
    "photoCredit": "Pexels, Pexels License",
    "photoSource": "https://www.pexels.com/photo/1214212/"
  },
];

const REVIEWS = [
  { slug: "aria-over-ear-headphones", rating: 5, title: "Wore them for a whole flight", comment: "Battery lasted the return trip and the case is small enough for a backpack." },
  { slug: "aria-over-ear-headphones", rating: 4, title: "Great, slightly tight", comment: "Sound is excellent. I have a wide head and the clamp took a week to relax." },
  { slug: "shift-mechanical-keyboard", rating: 5, title: "Typing feels expensive", comment: "The gasket mount makes a huge difference. Wireless has been rock solid for two months." },
  { slug: "glide-wireless-mouse", rating: 5, title: "Silent and accurate", comment: "Tracks on my glass desk and the clicks are quiet enough for a shared office." },
  { slug: "core-power-bank", rating: 4, title: "Charges my laptop", comment: "65 W is real, it holds my 13 inch at full speed. Heavier than I expected." },
  { slug: "trail-backpack", rating: 5, title: "Does everything", comment: "Laptop, camera and a change of clothes for an overnight. The side pocket is the best part." },
  { slug: "clay-ceramic-mug", rating: 5, title: "Bought three more", comment: "The matte glaze does not slip and the rim is comfortable to drink from." },
  { slug: "brew-pour-over-set", rating: 4, title: "Lovely, needs a scale", comment: "Makes a clean cup. You will want a scale to get the ratio right." },
  { slug: "halo-desk-lamp", rating: 5, title: "No screen glare", comment: "Adjustable enough to light the desk without hitting the monitor." },
  { slug: "runner-sneakers", rating: 4, title: "Light and grippy", comment: "Great on wet pavement. Half a size up if you wear thick socks." },
];

const CUSTOMERS = [
  { name: 'Sara Hassan', email: 'sara@example.com', city: 'Cairo', street: '12 El Nasr Street', state: 'Cairo Governorate', postal: '11511', phone: '+20 100 000 0001' },
  { name: 'Youssef Adel', email: 'youssef@example.com', city: 'Alexandria', street: '7 El Geish Road', state: 'Alexandria Governorate', postal: '21599', phone: '+20 100 000 0002' },
  { name: 'Mariam Adel', email: 'mariam@example.com', city: 'Giza', street: '3 Pyramids Road', state: 'Giza Governorate', postal: '12556', phone: '+20 100 000 0003' },
  { name: 'Karim Fathy', email: 'karim@example.com', city: 'Mansoura', street: '18 El Gomhoreya Street', state: 'Dakahlia Governorate', postal: '35511', phone: '+20 100 000 0004' },
];



function seededRandom(seedValue) {
  let value = seedValue;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Writes the catalogue into the already-connected database. */
async function writeCatalogue({ fresh = false } = {}) {
  if (fresh) {
    await Promise.all([Product.deleteMany({}), Category.deleteMany({})]);
    console.log('[catalogue] cleared categories and products');
  }

  const categoryIds = new Map();
  for (const data of CATEGORIES) {
    const category = await Category.findOneAndUpdate(
      { slug: slugify(data.name) },
      {
        $set: {
          ...data,
          slug: slugify(data.name),
          isActive: true,
          nameAr: (AR_COPY.categories[data.name] || {}).nameAr || '',
          descriptionAr: (AR_COPY.categories[data.name] || {}).descriptionAr || '',
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    categoryIds.set(data.name, category._id);
  }
  console.log('[catalogue] ' + CATEGORIES.length + ' categories ready');

  for (const item of PRODUCTS) {
    await Product.findOneAndUpdate(
      { slug: item.slug },
      {
        $set: {
          name: item.name,
          nameAr: (AR_COPY.products[item.slug] || {}).nameAr || '',
          slug: item.slug,
          description: item.description,
          descriptionAr: (AR_COPY.products[item.slug] || {}).descriptionAr || '',
          brand: item.brand,
          category: categoryIds.get(item.category),
          price: item.price,
          compareAtPrice: item.compareAtPrice || null,
          images: [item.image],
          photoCredit: item.photoCredit,
          photoSource: item.photoSource,
          stock: item.stock,
          sku: 'NR-' + item.slug.slice(0, 14).toUpperCase(),
          isActive: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  console.log('[catalogue] ' + PRODUCTS.length + ' products ready');

  const [products, categories] = await Promise.all([
    Product.countDocuments(),
    Category.countDocuments(),
  ]);
  console.log('[catalogue] done: ' + categories + ' categories, ' + products + ' products');
  return { categories, products };
}

async function load({ fresh = false } = {}) {
  await connectDB();
  console.log('[catalogue] connected');
  const counts = await writeCatalogue({ fresh });
  await disconnectDB();
  return counts;
}

module.exports = { load, writeCatalogue };

if (require.main === module) {
  const fresh = process.argv.includes('--fresh');
  load({ fresh }).catch(async (error) => {
    console.error('[catalogue] failed:', error.message);
    await disconnectDB().catch(() => undefined);
    process.exit(1);
  });
}
