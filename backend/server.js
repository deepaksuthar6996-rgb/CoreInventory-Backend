const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/movements', require('./routes/movement'));
app.use('/api/predictor', require('./routes/predictor'));

// Health check
app.get('/', (req, res) => res.json({ status: 'CoreInventory API running ✅' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
