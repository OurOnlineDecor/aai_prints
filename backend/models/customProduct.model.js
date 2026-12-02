const mongoose = require('mongoose');

/**
 * ─────────────────────────────────────────────────────────────
 * Aai Prints — Customization Product Model
 * For bespoke/customized items ordered directly via WhatsApp
 * ─────────────────────────────────────────────────────────────
 */
const customProductSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    images: {
      type: [String],
      required: [true, 'At least one product photo is required'],
      validate: {
        validator: function (val) {
          return Array.isArray(val) && val.length > 0 && val.some((s) => typeof s === 'string' && s.trim().length > 0);
        },
        message: 'At least one product photo is required',
      },
    },
    requirements: {
      type: String,
      required: [true, 'Product requirements instruction text is required'],
      trim: true,
    },
    categoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Customizable category reference is required'],
      index: true,
    },
    category: {
      type: String,
      trim: true,
      required: [true, 'Product category is required'],
      index: true,
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative'],
    },
    originalPrice: {
      type: Number,
      default: null,
      min: [0, 'Original price cannot be negative'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: '917014945523',
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Rely on Category documents with isCustomizable: true
customProductSchema.pre('validate', async function () {
  const Category = mongoose.model('Category');
  let catDoc = null;

  if (this.categoryRef) {
    catDoc = await Category.findOne({
      _id: this.categoryRef,
      isCustomizable: true,
      isActive: true,
    });
  } else if (this.category) {
    const clean = String(this.category).trim();
    const escaped = clean.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    catDoc = await Category.findOne({
      isCustomizable: true,
      isActive: true,
      $or: [
        { slug: clean.toLowerCase() },
        { name: { $regex: new RegExp(`^${escaped}$`, 'i') } },
      ],
    });
  }

  if (!catDoc) {
    this.invalidate(
      'categoryRef',
      'Product category must reference an active customizable category in the database.'
    );
  } else {
    this.categoryRef = catDoc._id;
    this.category = catDoc.name;
  }
});

module.exports = mongoose.model('CustomProduct', customProductSchema);
