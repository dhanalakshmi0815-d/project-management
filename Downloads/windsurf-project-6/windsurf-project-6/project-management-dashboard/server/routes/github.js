const express = require('express');
const router = express.Router();
const { createIssue } = require('../services/github');

// POST /api/github/issues
// Body: { title: string, body?: string, labels?: string[] }
router.post('/issues', async (req, res) => {
  try {
    const { title, body, labels } = req.body || {};
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ message: 'title is required' });
    }
    const result = await createIssue({ title, body: body || '', labels: Array.isArray(labels) ? labels : [] });
    return res.status(201).json(result);
  } catch (e) {
    return res.status(500).json({ message: e.message || 'Failed to create GitHub Issue' });
  }
});

module.exports = router;
