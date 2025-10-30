require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const taskRoutes = require('./routes/tasks');
const githubRoutes = require('./routes/github');
const { initGithubIntegration } = require('./services/github');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/project-management', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const db = mongoose.connection;
db.on('error', console.error.bind(console, 'MongoDB connection error:'));
db.once('open', () => {
  console.log('Connected to MongoDB');
});

// Initialize GitHub integration (labels, config)
initGithubIntegration().catch((e) => {
  console.warn('[GitHub] init failed:', e?.message || e);
});

// Routes
app.use('/api/tasks', taskRoutes);
app.use('/api/github', githubRoutes);

// Basic route for testing
app.get('/', (req, res) => {
  res.send('Project Management API is running');
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
