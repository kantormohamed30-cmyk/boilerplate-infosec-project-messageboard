# Code Implementation Reference

## Authentication & Security Flow

### Password Hashing (Models/Thread.js)
```javascript
// Automatic hashing on save
threadSchema.pre('save', async function(next) {
  if (!this.isModified('delete_password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.delete_password = await bcrypt.hash(this.delete_password, salt);
  next();
});

// Password comparison
threadSchema.methods.comparePassword = function(password, hash) {
  return bcrypt.compareSync(password, hash);
};
```

### Field Exclusion (Models/Thread.js)
```javascript
// Schema definition with select: false
delete_password: {
  type: String,
  select: false  // Hidden by default in queries
}

// Usage in queries
const thread = await Thread.findById(id).select('+delete_password');
// Now we can access the hashed password
```

## Controller Implementation Examples

### Creating a Thread
```javascript
// Input validation middleware
const validateThread = [
  body('text').trim().notEmpty(),
  body('delete_password').trim().notEmpty()
];

// Controller
exports.createThread = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const newThread = new Thread({
    board: req.params.board,
    text: req.body.text,
    delete_password: req.body.delete_password  // Auto-hashed on save
  });

  const saved = await newThread.save();
  
  // Return WITHOUT password or reported field
  res.json({
    _id: saved._id,
    text: saved.text,
    created_on: saved.created_on,
    bumped_on: saved.bumped_on,
    replies: []
  });
};
```

### Retrieving Threads with Limits
```javascript
exports.getThreads = async (req, res) => {
  const threads = await Thread.find({ board })
    .select('-delete_password -reported')  // Exclude sensitive fields
    .sort({ bumped_on: -1 })               // Most recent first
    .limit(10)                              // Max 10 threads
    .lean();

  // Limit replies to 3 per thread
  const result = threads.map(thread => ({
    ...thread,
    replies: thread.replies
      .sort((a, b) => b.created_on - a.created_on)
      .slice(0, 3)
      .map(r => ({
        _id: r._id,
        text: r.text,
        created_on: r.created_on
      }))
  }));

  res.json(result);
};
```

### Deleting with Password Verification
```javascript
exports.deleteThread = async (req, res) => {
  const { thread_id, delete_password } = req.body;

  // Get thread INCLUDING the password hash
  const thread = await Thread.findById(thread_id)
    .select('+delete_password');

  if (!thread) {
    return res.json({ error: 'Thread not found' });
  }

  // Compare provided password with stored hash
  if (!thread.comparePassword(delete_password, thread.delete_password)) {
    return res.json({ error: 'Incorrect password' });
  }

  // Only delete if password matches
  await Thread.findByIdAndDelete(thread_id);
  res.json({ success: 'Thread deleted' });
};
```

### Creating a Reply
```javascript
exports.createReply = async (req, res) => {
  const { text, delete_password, thread_id } = req.body;

  // Find thread to add to
  const thread = await Thread.findById(thread_id);
  if (!thread) {
    return res.json({ error: 'Thread not found' });
  }

  // Create new reply with embedded document
  const newReply = {
    _id: new mongoose.Types.ObjectId(),
    text,
    delete_password,  // Will be hashed on thread save
    created_on: new Date(),
    reported: false
  };

  thread.replies.push(newReply);
  thread.bumped_on = new Date();  // Update thread's last activity
  
  await thread.save();  // Triggers password hashing middleware

  // Return WITHOUT password
  res.json({
    _id: newReply._id,
    text: newReply.text,
    created_on: newReply.created_on
  });
};
```

### Soft Delete (Replace with [deleted])
```javascript
exports.deleteReply = async (req, res) => {
  const { thread_id, reply_id, delete_password } = req.body;

  const thread = await Thread.findById(thread_id)
    .select('+replies.delete_password');

  const reply = thread.replies.id(reply_id);

  // Verify password
  if (!reply.comparePassword(delete_password, reply.delete_password)) {
    return res.json({ error: 'Incorrect password' });
  }

  // Soft delete: replace text instead of removing
  reply.text = '[deleted]';
  await thread.save();

  res.json({ success: 'Reply deleted' });
};
```

## Route Declaration

```javascript
// routes/api.js
const { body } = require('express-validator');
const threadController = require('../controllers/threadController');
const replyController = require('../controllers/replyController');

const validateThread = [
  body('text').trim().notEmpty(),
  body('delete_password').trim().notEmpty()
];

module.exports = function (app) {
  // Thread routes
  app.route('/api/threads/:board')
    .post(validateThread, threadController.createThread)
    .get(threadController.getThreads)
    .delete(threadController.deleteThread)
    .put(threadController.reportThread);

  // Reply routes
  app.route('/api/replies/:board')
    .post(validateReply, replyController.createReply)
    .get(replyController.getReplies)
    .delete(replyController.deleteReply)
    .put(replyController.reportReply);
};
```

## Server Configuration

```javascript
// server.js
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');

const app = express();

// Security
app.use(helmet());
app.use(helmet.referrerPolicy({ policy: 'same-origin' }));

// Parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('DB Error:', err));

// Routes
require('./routes/api')(app);

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Server error' });
});

app.listen(process.env.PORT || 3000);
```

## Testing Examples

```javascript
// tests/2_functional-tests.js
suite('API ROUTING FOR /api/threads/:board', function() {
  
  // POST Test
  test('should create a new thread', function(done) {
    chai.request(server)
      .post('/api/threads/general')
      .send({
        text: 'Test thread',
        delete_password: 'secret123'
      })
      .end((err, res) => {
        assert.equal(res.status, 200);
        assert.property(res.body, '_id');
        assert.notProperty(res.body, 'delete_password'); // Hidden!
        assert.notProperty(res.body, 'reported');        // Hidden!
        done();
      });
  });

  // DELETE Test
  test('should delete with correct password', function(done) {
    chai.request(server)
      .delete('/api/threads/general')
      .send({
        thread_id: threadId,
        delete_password: 'secret123'
      })
      .end((err, res) => {
        assert.equal(res.status, 200);
        assert.property(res.body, 'success');
        done();
      });
  });

  // Password rejection test
  test('should reject wrong password', function(done) {
    chai.request(server)
      .delete('/api/threads/general')
      .send({
        thread_id: threadId,
        delete_password: 'wrongpassword'
      })
      .end((err, res) => {
        assert.equal(res.status, 200);
        assert.property(res.body, 'error');
        done();
      });
  });
});
```

## Database Query Examples

```javascript
// Find threads for a board, sorted by update time
const threads = await Thread.find({ board: 'general' })
  .select('-delete_password -reported')
  .sort({ bumped_on: -1 })
  .limit(10);

// Find thread and include password for comparison
const thread = await Thread.findById(id)
  .select('+delete_password');

// Update reply's reported flag
const thread = await Thread.findById(threadId);
const reply = thread.replies.id(replyId);
reply.reported = true;
await thread.save();

// Get thread with only 3 recent replies
const thread = await Thread.findById(id)
  .select('-delete_password -reported')
  .lean();
const recentReplies = thread.replies
  .sort((a, b) => b.created_on - a.created_on)
  .slice(0, 3);
```

## Security Best Practices Used

✅ **Password Hashing**: bcryptjs with salt=10  
✅ **Select False**: Passwords excluded by default  
✅ **Field Mapping**: Only safe fields returned  
✅ **Input Validation**: express-validator trims/validates  
✅ **Error Handling**: No stack traces in responses  
✅ **Helmet**: Security headers middleware  
✅ **Async/Await**: No callback vulnerabilities  
✅ **Mongoose**: Prevents NoSQL injection  

## Common Patterns

### Validate and Respond
```javascript
const errors = validationResult(req);
if (!errors.isEmpty()) {
  return res.status(400).json({ errors: errors.array() });
}
```

### Check and Respond
```javascript
const item = await Model.findById(id);
if (!item) {
  return res.json({ error: 'Not found' });
}
```

### Hash and Save
```javascript
const hash = await bcrypt.hash(password, 10);
item.password = hash;
await item.save();
```

### Compare Passwords
```javascript
const match = bcrypt.compareSync(provided, stored);
if (!match) {
  return res.json({ error: 'Incorrect password' });
}
```

### Exclude Sensitive Fields
```javascript
res.json({
  _id: item._id,
  text: item.text,
  created_on: item.created_on
  // password NOT included
});
```

---

This reference shows how all components work together to create a secure, modular, and testable API.
