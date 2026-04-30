const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const replySchema = new mongoose.Schema({
  _id: {
    type: mongoose.Schema.Types.ObjectId,
    auto: true
  },
  text: {
    type: String,
    required: true
  },
  created_on: {
    type: Date,
    default: Date.now
  },
  reported: {
    type: Boolean,
    default: false
  },
  delete_password: {
    type: String,
    required: true,
    select: false
  }
});

const threadSchema = new mongoose.Schema({
  board: {
    type: String,
    required: true,
    index: true
  },
  text: {
    type: String,
    required: true
  },
  created_on: {
    type: Date,
    default: Date.now
  },
  bumped_on: {
    type: Date,
    default: Date.now
  },
  reported: {
    type: Boolean,
    default: false
  },
  delete_password: {
    type: String,
    required: true,
    select: false
  },
  replies: [replySchema]
});

// Hash thread password before saving (only if modified)
threadSchema.pre('save', async function(next) {
  if (!this.isModified('delete_password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.delete_password = await bcrypt.hash(this.delete_password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Method to compare thread password
threadSchema.methods.comparePassword = function(password, hash) {
  return bcrypt.compareSync(password, hash);
};

// Static method for comparing any password (used for replies)
threadSchema.statics.comparePasswords = function(password, hash) {
  try {
    return bcrypt.compareSync(password, hash);
  } catch (err) {
    return false;
  }
};

// Static method to hash password (used by helper functions)
threadSchema.statics.hashPassword = async function(password) {
  try {
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(password, salt);
  } catch (err) {
    throw err;
  }
};

// Create index for board and bumped_on for sorting
threadSchema.index({ board: 1, bumped_on: -1 });

module.exports = mongoose.model('Thread', threadSchema);
