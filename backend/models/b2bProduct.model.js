const mongoose = require('mongoose');

const tierPricingSchema = new mongoose.Schema(
  {
    minQty: {
      type: Number,
      required: [true, 'Minimum quantity for tier is required'],
      min: [1, 'Minimum quantity must be at least 1']
    },
    maxQty: {
      type: Number,
      default: null
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price for tier is required'],
      min: [0, 'Unit price cannot be negative']
    }
  },
  { _id: false }
);

const packOptionSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      trim: true,
      default: ''
    },
    label: {
      type: String,
      trim: true,
      required: [true, 'Package label is required']
    },
    packQuantity: {
      type: Number,
      required: [true, 'Package item quantity (amount) is required'],
      min: [1, 'Package quantity must be at least 1']
    },
    packPrice: {
      type: Number,
      required: [true, 'Package price is required'],
      min: [0, 'Package price cannot be negative']
    },
    deliveryCharge: {
      type: Number,
      required: [true, 'Delivery charge for this package is required'],
      min: [0, 'Delivery charge cannot be negative'],
      default: 0
    },
    stock: {
      type: Number,
      default: 100,
      min: [0, 'Stock cannot be negative']
    },
    inStock: {
      type: Boolean,
      default: true
    }
  },
  {
    _id: true,
    timestamps: true
  }
);

packOptionSchema.pre('save', function () {
  if (!this.label && this.packQuantity) {
    this.label = `Pack of ${this.packQuantity}`;
  }
  this.inStock = this.stock > 0;
});

const b2bProductSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'B2B Product name is required'],
      trim: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      index: true
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true
    },
    category: {
      type: String,
      required: [true, 'B2B Category is required'],
      enum: [
        'Corporate Gifting',
        'Hotel & Temple Decor',
        'Bulk Wall Art',
        'Reseller Packs',
        'Custom Brass Crafts',
        'Car Decor Master Packs',
        'Festive Combos',
        'Corrugated Box',
        'Fresh Wrap',
        'Fridge Magnet',
        'MDF Board'
      ],
      default: 'Corporate Gifting',
      index: true
    },
    // Variant-style predetermined wholesale pack options (amount + package price + delivery charge)
    packOptions: {
      type: [packOptionSchema],
      default: []
    },
    // Legacy/summary pricing fields kept synced from packOptions[0] for sorting & compatibility
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
      default: 0
    },
    basePrice: {
      type: Number,
      default: 0
    },
    moq: {
      type: Number,
      min: [1, 'MOQ must be at least 1'],
      default: 10
    },
    samplePrice: {
      type: Number,
      default: null
    },
    tierPricing: {
      type: [tierPricingSchema],
      default: []
    },
    casePack: {
      type: String,
      default: 'Standard Pack',
      trim: true
    },
    leadTime: {
      type: String,
      default: 'Dispatches within 2 Business Days',
      trim: true
    },
    customBrandingAvailable: {
      type: Boolean,
      default: false
    },
    specifications: {
      type: Map,
      of: String,
      default: {}
    },
    images: {
      type: [String],
      required: [true, 'At least one product photo is required'],
      validate: {
        validator: function (v) {
          return (
            Array.isArray(v) &&
            v.length > 0 &&
            v.some((img) => typeof img === 'string' && img.trim().length > 0)
          );
        },
        message: 'At least one product photo is required'
      }
    },
    inStock: {
      type: Boolean,
      default: true
    },
    stock: {
      type: Number,
      default: 500,
      min: [0, 'Stock cannot be negative']
    },
    hsnCode: {
      type: String,
      default: '4420',
      trim: true
    },
    gstRate: {
      type: Number,
      default: 12,
      min: 0,
      max: 28
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

b2bProductSchema.virtual('image').get(function () {
  return this.images && this.images.length > 0 ? this.images[0] : '';
});

b2bProductSchema.virtual('startingPackPrice').get(function () {
  if (this.packOptions && this.packOptions.length > 0) {
    return Math.min(...this.packOptions.map((p) => Number(p.packPrice) || 0));
  }
  return Number(this.price) || 0;
});

b2bProductSchema.virtual('startingDeliveryCharge').get(function () {
  if (this.packOptions && this.packOptions.length > 0) {
    return Number(this.packOptions[0].deliveryCharge) || 0;
  }
  return 0;
});

b2bProductSchema.virtual('startingPrice').get(function () {
  if (this.packOptions && this.packOptions.length > 0) {
    return Math.min(...this.packOptions.map((p) => Number(p.packPrice) || 0));
  }
  if (this.tierPricing && this.tierPricing.length > 0) {
    return Math.min(...this.tierPricing.map((t) => t.unitPrice));
  }
  return Number(this.price) || 0;
});

b2bProductSchema.virtual('moqPrice').get(function () {
  if (this.packOptions && this.packOptions.length > 0) {
    return this.packOptions[0].packPrice;
  }
  if (this.tierPricing && this.tierPricing.length > 0) {
    return this.tierPricing[0].unitPrice;
  }
  return Number(this.price) || 0;
});

b2bProductSchema.index({ category: 1, isActive: 1, isDeleted: 1 });
b2bProductSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('B2BProduct', b2bProductSchema);
