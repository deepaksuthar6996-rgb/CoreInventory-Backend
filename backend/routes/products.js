const express = require('express');
const router = express.Router();
const { db } = require('../db/firebase');
const protect = require('../middleware/authMiddleware');

// Add product - protected
router.post('/add', protect, async (req, res) => {
  const { name, sku, category, unit, initialStock, supplyType } = req.body;
  try {
    const product = {
      name, sku, category, unit,
      currentStock: initialStock || 0,
      supplyType: supplyType || 'sourced', // 'sourced' or 'manufactured'
      createdAt: new Date()
    };
    const ref = await db.collection('products').add(product);
    res.json({ success: true, id: ref.id, ...product });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all products
router.get('/', async (req, res) => {
  try {
    const snapshot = await db.collection('products').get();
    const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(products);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const doc = await db.collection('products').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Product not found' });
    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update product
router.put('/:id', async (req, res) => {
  try {
    await db.collection('products').doc(req.params.id).update(req.body);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
