'use strict';

const express = require('express');
const { body, query, param } = require('express-validator');
const threadController = require('../controllers/threadController');
const replyController = require('../controllers/replyController');

// Input validation middleware
const validateThread = [
  body('text').trim().notEmpty().withMessage('Text is required'),
  body('delete_password').trim().notEmpty().withMessage('Password is required')
];

const validateReply = [
  body('text').trim().notEmpty().withMessage('Text is required'),
  body('delete_password').trim().notEmpty().withMessage('Password is required'),
  body('thread_id').trim().notEmpty().withMessage('Thread ID is required')
];

module.exports = function (app) {
  app
    .route('/api/threads/:board')
    .post(validateThread, threadController.createThread)
    .get(threadController.getThreads)
    .delete(threadController.deleteThread)
    .put(threadController.reportThread);

  app
    .route('/api/replies/:board')
    .post(validateReply, replyController.createReply)
    .get(replyController.getReplies)
    .delete(replyController.deleteReply)
    .put(replyController.reportReply);
};
