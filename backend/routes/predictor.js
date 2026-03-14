const express = require('express');
const router = express.Router();
const { db } = require('../db/firebase');

// Helper: calculate prediction
function predictStockout(currentStock, deliveries, bufferPercent = 15) {
  if (!deliveries || deliveries.length === 0) return null;

  // Get daily sales from delivery history
  const salesByDay = {};
  deliveries.forEach(d => {
    const date = d.createdAt.toDate
      ? d.createdAt.toDate().toDateString()
      : new Date(d.createdAt).toDateString();
    salesByDay[date] = (salesByDay[date] || 0) + d.quantity;
  });

  const dailySales = Object.values(salesByDay);
  const avgDailySales = dailySales.reduce((a, b) => a + b, 0) / dailySales.length;

  if (avgDailySales === 0) return null;

  const daysUntilStockout = currentStock / avgDailySales;
  const bufferedDays = daysUntilStockout * (1 - bufferPercent / 100);

  const restockDate = new Date();
  restockDate.setDate(restockDate.getDate() + Math.floor(bufferedDays));

  return {
    avgDailySales: avgDailySales.toFixed(2),
    daysUntilStockout: Math.floor(daysUntilStockout),
    bufferedDaysLeft: Math.floor(bufferedDays),
    predictedRestockDate: restockDate.toDateString(),
  };
}

// GET prediction for a product
router.get('/:productId', async (req, res) => {
  try {
    // Get product
    const productDoc = await db.collection('products')
      .doc(req.params.productId).get();
    if (!productDoc.exists) 
      return res.status(404).json({ error: 'Product not found' });

    const product = { id: productDoc.id, ...productDoc.data() };

    // Get delivery history for this product
    const snapshot = await db.collection('movements')
      .where('productId', '==', req.params.productId)
      .where('type', '==', 'delivery')
      .orderBy('createdAt', 'desc')
      .get();

    const deliveries = snapshot.docs.map(doc => doc.data());
    const prediction = predictStockout(product.currentStock, deliveries);

    if (!prediction) {
      return res.json({
        product: product.name,
        currentStock: product.currentStock,
        message: 'Not enough sales history to predict yet'
      });
    }

    // Build response based on supply type
    const response = {
      product: product.name,
      sku: product.sku,
      currentStock: product.currentStock,
      supplyType: product.supplyType,
      prediction: {
        avgDailySales: prediction.avgDailySales,
        daysUntilStockout: prediction.daysUntilStockout,
        safeRestockBy: prediction.predictedRestockDate,
        bufferedDaysLeft: prediction.bufferedDaysLeft,
      }
    };

    // Add restock info based on supply type
    if (product.supplyType === 'sourced') {
      response.restockOrder = {
        status: 'pending_approval',
        productId: product.id,
        productName: product.name,
        quantityNeeded: Math.ceil(prediction.avgDailySales * 30), // 30 day restock
        vendorName: product.vendorName || 'Not set',
        vendorEmail: product.vendorEmail || 'Not set',
        suggestedOrderDate: prediction.predictedRestockDate,
      };
    } else if (product.supplyType === 'manufactured') {
      response.productionAlert = {
        message: `Start production before ${prediction.predictedRestockDate}`,
        daysToStartProduction: Math.floor(prediction.bufferedDaysLeft * 0.7),
        estimatedStockoutDate: prediction.predictedRestockDate,
      };
    }

    res.json(response);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;