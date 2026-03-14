const express = require('express');
const router = express.Router();
const { db } = require('../db/firebase');

// Create movement (receipt or delivery)
router.post('/add', async (req, res) => {
  const { type, productId, quantity, from, to, notes } = req.body;
  try {
    // Get current product
    const productRef = db.collection('products').doc(productId);
    const productDoc = await productRef.get();
    if (!productDoc.exists) return res.status(404).json({ error: 'Product not found' });

    const currentStock = productDoc.data().currentStock;
    let newStock = currentStock;

    // Update stock based on type
    if (type === 'receipt') newStock = currentStock + quantity;
    if (type === 'delivery') newStock = currentStock - quantity;
    if (type === 'adjustment') newStock = quantity; // direct set

    if (newStock < 0) return res.status(400).json({ error: 'Insufficient stock' });

    // Update product stock
    await productRef.update({ currentStock: newStock });

    // Log movement
    const movement = {
      type, productId, quantity,
      from: from || 'external',
      to: to || 'warehouse',
      notes: notes || '',
      stockBefore: currentStock,
      stockAfter: newStock,
      status: 'done',
      createdAt: new Date()
    };
    const ref = await db.collection('movements').add(movement);
    res.json({ success: true, id: ref.id, ...movement });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all movements
router.get('/', async (req, res) => {
  try {
    const snapshot = await db.collection('movements')
      .orderBy('createdAt', 'desc').get();
    const movements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(movements);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get movements by product
router.get('/product/:productId', async (req, res) => {
  try {
    const snapshot = await db.collection('movements')
      .where('productId', '==', req.params.productId)
      .where('type', '==', 'delivery')
      .orderBy('createdAt', 'desc').get();
    const movements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(movements);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;