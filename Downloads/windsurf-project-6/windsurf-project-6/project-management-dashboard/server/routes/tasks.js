const express = require('express');
const router = express.Router();
const Task = require('../models/task.model');
const {
  createIssueForTask,
  updateIssueForTask,
  closeIssueForTask,
} = require('../services/github');

// Get all tasks
router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status && status !== 'All' ? { status } : {};
    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create a new task
router.post('/', async (req, res) => {
  try {
    const { title, description, priority, dueDate, assignee } = req.body;
    
    if (!title || !dueDate || !assignee) {
      return res.status(400).json({ message: 'Title, due date, and assignee are required' });
    }

    const newTask = new Task({
      title,
      description: description || '',
      priority: priority || 'Medium',
      dueDate: new Date(dueDate),
      assignee,
      status: 'Pending'
    });

    let savedTask = await newTask.save();

    try {
      const gh = await createIssueForTask(savedTask.toObject());
      if (gh) {
        savedTask.githubIssueNumber = gh.number;
        savedTask.githubIssueUrl = gh.url;
        savedTask = await savedTask.save();
      }
    } catch (ghErr) {
      // Non-fatal: continue even if GitHub integration fails
      console.error('GitHub create issue failed:', ghErr?.message || ghErr);
    }

    res.status(201).json(savedTask);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update a task
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    if (updates.dueDate) {
      updates.dueDate = new Date(updates.dueDate);
    }
    
    const updatedTask = await Task.findByIdAndUpdate(
      id,
      { ...updates, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );
    
    if (!updatedTask) {
      return res.status(404).json({ message: 'Task not found' });
    }
    try {
      await updateIssueForTask(updatedTask.toObject());
    } catch (ghErr) {
      console.error('GitHub update issue failed:', ghErr?.message || ghErr);
    }

    res.json(updatedTask);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a task
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }
    await Task.findByIdAndDelete(id);
    try {
      await closeIssueForTask(task.toObject());
    } catch (ghErr) {
      console.error('GitHub close issue failed:', ghErr?.message || ghErr);
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
