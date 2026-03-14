const express = require('express');
const router = express.Router();
const { admin, db } = require('../db/firebase');

// Register
router.post('/register', async (req, res) => {
  const { email, password, name } = req.body;
  try {
    const user = await admin.auth().createUser({ email, password, displayName: name });
    await db.collection('users').doc(user.uid).set({
      name, email, role: 'manager', createdAt: new Date()
    });
    res.json({ success: true, uid: user.uid });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get user profile
router.get('/user/:uid', async (req, res) => {
  try {
    const doc = await db.collection('users').doc(req.params.uid).get();
    if (!doc.exists) return res.status(404).json({ error: 'User not found' });
    res.json(doc.data());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
