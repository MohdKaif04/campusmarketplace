const mongoose = require('mongoose');

const ItemSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    campus: { type: String, required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sellerUsername: { type: String, required: true },
    images: [{ type: String }], // Array to store image paths
    createdAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['available', 'sold'], default: 'available' }
});

module.exports = mongoose.model('Item', ItemSchema);