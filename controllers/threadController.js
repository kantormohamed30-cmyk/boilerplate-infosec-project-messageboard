'use strict';

const Thread = require('../models/Thread');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');

// POST - Create a new thread
exports.createThread = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { text, delete_password } = req.body;
    const board = req.params.board;

    // Hash password before creating
    const hashedPassword = await Thread.hashPassword(delete_password);

    const newThread = new Thread({
      board,
      text,
      delete_password: hashedPassword
    });

    const savedThread = await newThread.save();
    res.json({
      _id: savedThread._id,
      text: savedThread.text,
      created_on: savedThread.created_on,
      bumped_on: savedThread.bumped_on,
      replies: []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error creating thread' });
  }
};

// GET - Get all threads for a board (10 most recent with 3 replies each)
exports.getThreads = async (req, res) => {
  try {
    const board = req.params.board;

    const threads = await Thread.find({ board })
      .sort({ bumped_on: -1 })
      .limit(10)
      .select('-delete_password -reported')
      .exec();

    // Map threads to show only 3 most recent replies, excluding sensitive fields
    const threadsWithLimitedReplies = threads.map(thread => {
      return {
        _id: thread._id,
        text: thread.text,
        created_on: thread.created_on,
        bumped_on: thread.bumped_on,
        replies: thread.replies
          .sort((a, b) => new Date(b.created_on) - new Date(a.created_on))
          .slice(0, 3)
          .map(reply => ({
            _id: reply._id,
            text: reply.text,
            created_on: reply.created_on
          }))
      };
    });

    res.json(threadsWithLimitedReplies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching threads' });
  }
};

// DELETE - Delete a thread
exports.deleteThread = async (req, res) => {
  try {
    const { thread_id, delete_password } = req.body;

    if (!thread_id || !delete_password) {
      return res.status(400).json({ error: 'Missing thread_id or delete_password' });
    }

    // Validate thread_id is valid MongoDB ObjectId
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Incorrect password' });
    }

    const thread = await Thread.findById(thread_id).select('+delete_password');

    if (!thread) {
      return res.json({ error: 'Incorrect password' });
    }

    // Compare password using bcryptjs
    const passwordMatch = await new Promise((resolve) => {
      try {
        resolve(bcrypt.compareSync(delete_password, thread.delete_password));
      } catch (err) {
        resolve(false);
      }
    });

    if (!passwordMatch) {
      return res.json({ error: 'Incorrect password' });
    }

    await Thread.findByIdAndDelete(thread_id);
    res.json({ success: 'Thread deleted' });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Incorrect password' });
  }
};

// PUT - Report a thread
exports.reportThread = async (req, res) => {
  try {
    const { thread_id } = req.body;

    if (!thread_id) {
      return res.status(400).json({ error: 'Missing thread_id' });
    }

    // Validate thread_id
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Thread not found' });
    }

    const thread = await Thread.findByIdAndUpdate(
      thread_id,
      { reported: true },
      { new: true }
    );

    if (!thread) {
      return res.json({ error: 'Thread not found' });
    }

    res.json({ success: 'Thread reported' });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Thread not found' });
  }
};
