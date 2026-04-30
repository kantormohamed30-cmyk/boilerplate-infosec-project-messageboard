'use strict';

const Thread = require('../models/Thread');
const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');

// POST - Add a reply to a thread
exports.createReply = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { text, delete_password, thread_id } = req.body;

    if (!text || !delete_password || !thread_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate thread_id format
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Thread not found' });
    }

    const thread = await Thread.findById(thread_id);

    if (!thread) {
      return res.json({ error: 'Thread not found' });
    }

    // Hash password before adding to thread
    const hashedPassword = await Thread.hashPassword(delete_password);

    const newReply = {
      _id: new mongoose.Types.ObjectId(),
      text,
      delete_password: hashedPassword,
      created_on: new Date(),
      reported: false
    };

    thread.replies.push(newReply);
    thread.bumped_on = new Date();
    
    await thread.save();

    res.json({
      _id: newReply._id,
      text: newReply.text,
      created_on: newReply.created_on
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error creating reply' });
  }
};

// GET - Get a thread with all replies
exports.getReplies = async (req, res) => {
  try {
    const { thread_id } = req.query;

    if (!thread_id) {
      return res.status(400).json({ error: 'Missing thread_id' });
    }

    // Validate thread_id format
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Thread not found' });
    }

    const thread = await Thread.findById(thread_id).select('-delete_password -reported');

    if (!thread) {
      return res.json({ error: 'Thread not found' });
    }

    // Map replies to exclude passwords and reported fields
    const threadWithFilteredReplies = {
      _id: thread._id,
      text: thread.text,
      created_on: thread.created_on,
      bumped_on: thread.bumped_on,
      replies: thread.replies.map(reply => ({
        _id: reply._id,
        text: reply.text,
        created_on: reply.created_on
      }))
    };

    res.json(threadWithFilteredReplies);
  } catch (err) {
    console.error(err);
    res.json({ error: 'Thread not found' });
  }
};

// DELETE - Delete a reply (soft delete)
exports.deleteReply = async (req, res) => {
  try {
    const { thread_id, reply_id, delete_password } = req.body;

    if (!thread_id || !reply_id || !delete_password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate IDs format
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/) || !reply_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Incorrect password' });
    }

    const thread = await Thread.findById(thread_id).select('+replies.delete_password');

    if (!thread) {
      return res.json({ error: 'Incorrect password' });
    }

    const reply = thread.replies.id(reply_id);

    if (!reply) {
      return res.json({ error: 'Incorrect password' });
    }

    // Compare password using bcryptjs directly
    const passwordMatch = await new Promise((resolve) => {
      try {
        resolve(bcrypt.compareSync(delete_password, reply.delete_password));
      } catch (err) {
        resolve(false);
      }
    });

    if (!passwordMatch) {
      return res.json({ error: 'Incorrect password' });
    }

    // Soft delete: replace text with [deleted]
    reply.text = '[deleted]';
    await thread.save();

    res.json({ success: 'Reply deleted' });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Incorrect password' });
  }
};

// PUT - Report a reply
exports.reportReply = async (req, res) => {
  try {
    const { thread_id, reply_id } = req.body;

    if (!thread_id || !reply_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate IDs format
    if (!thread_id.match(/^[0-9a-fA-F]{24}$/) || !reply_id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.json({ error: 'Reply not found' });
    }

    const thread = await Thread.findById(thread_id);

    if (!thread) {
      return res.json({ error: 'Reply not found' });
    }

    const reply = thread.replies.id(reply_id);

    if (!reply) {
      return res.json({ error: 'Reply not found' });
    }

    reply.reported = true;
    await thread.save();

    res.json({ success: 'Reply reported' });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Reply not found' });
  }
};
