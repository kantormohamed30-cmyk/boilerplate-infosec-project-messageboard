# Anonymous Message Board - Implementation Guide

## Project Overview

This is a complete implementation of the FreeCodeCamp Anonymous Message Board project with a clean, modular, and secure architecture.

## Architecture

### Directory Structure
```
├── server.js                 # Express server with security middleware
├── routes/
│   └── api.js               # API routes and validation
├── models/
│   └── Thread.js            # Mongoose schemas for Thread and Reply
├── controllers/
│   ├── threadController.js  # Thread operations (create, read, delete, report)
│   └── replyController.js   # Reply operations (create, read, delete, report)
├── tests/
│   └── 2_functional-tests.js # Comprehensive test suite
└── package.json             # Dependencies
```

## Features Implemented

### THREADS API
- **POST /api/threads/:board** - Create a new thread
  - Fields: `text`, `delete_password`
  - Returns created thread with password hashed
  
- **GET /api/threads/:board** - Get 10 most recent threads with 3 replies each
  - Sorted by `bumped_on` (most recent first)
  - Replies limited to 3 most recent per thread
  - Sensitive fields (passwords, reported flag) hidden
  
- **DELETE /api/threads/:board** - Delete thread with password verification
  - Fields: `thread_id`, `delete_password`
  - Password must match to delete
  
- **PUT /api/threads/:board** - Report a thread
  - Fields: `thread_id`
  - Sets `reported` flag to true

### REPLIES API
- **POST /api/replies/:board** - Add reply to thread
  - Fields: `thread_id`, `text`, `delete_password`
  - Updates thread's `bumped_on` timestamp
  
- **GET /api/replies/:board** - Get thread with all replies
  - Query parameter: `thread_id`
  - Returns complete thread with all its replies
  
- **DELETE /api/replies/:board** - Delete reply
  - Fields: `thread_id`, `reply_id`, `delete_password`
  - Replaces reply text with "[deleted]" instead of removing
  
- **PUT /api/replies/:board** - Report a reply
  - Fields: `thread_id`, `reply_id`
  - Sets reply's `reported` flag to true

## Security Features

1. **Password Hashing**
   - Uses bcryptjs for secure password hashing
   - Passwords are hashed before saving to database
   - Passwords never returned in API responses
   - Uses `.select(false)` in schema to exclude from queries by default

2. **Sensitive Field Protection**
   - `delete_password` field excluded from all responses
   - `reported` field excluded from all GET responses
   - Uses Mongoose `.select('-field')` for explicit exclusion

3. **Input Validation**
   - Uses express-validator for input validation
   - Trims all input fields
   - Validates required fields
   - Returns 400 error for missing required fields

4. **Security Headers**
   - Helmet.js for security headers
   - Content Security Policy, X-Frame-Options, etc.

5. **Database Security**
   - MongoDB injection prevention through Mongoose
   - Indexed queries for performance
   - ObjectId validation for thread/reply IDs

## Data Models

### Thread Schema
```javascript
{
  board: String (indexed),
  text: String,
  created_on: Date,
  bumped_on: Date,
  reported: Boolean,
  delete_password: String (hashed, hidden),
  replies: [ReplySchema]
}
```

### Reply Schema
```javascript
{
  _id: ObjectId,
  text: String,
  created_on: Date,
  reported: Boolean,
  delete_password: String (hashed, hidden)
}
```

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

This installs:
- `express` - Web framework
- `mongoose` - MongoDB driver
- `bcryptjs` - Password hashing
- `express-validator` - Input validation
- `helmet` - Security headers
- `cors` - Cross-origin requests
- `body-parser` - Request parsing
- `mocha` & `chai` - Testing

### 2. Configure Environment

Create a `.env` file in the root directory:
```
PORT=3000
MONGO_URI=mongodb://localhost:27017/messageboard
NODE_ENV=development
```

Or use MongoDB Atlas:
```
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/messageboard
```

### 3. Start MongoDB

**Local MongoDB:**
```bash
mongod
```

**Using MongoDB Atlas:** Update MONGO_URI in `.env`

### 4. Run the Server
```bash
npm start
```

The server will start on port 3000 (or PORT env variable).

### 5. Run Tests
```bash
npm test
```

This runs the comprehensive test suite with Mocha + Chai.

## API Usage Examples

### Create Thread
```bash
curl -X POST http://localhost:3000/api/threads/general \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello World", "delete_password": "secret123"}'
```

### Get Threads
```bash
curl http://localhost:3000/api/threads/general
```

### Create Reply
```bash
curl -X POST http://localhost:3000/api/replies/general \
  -H "Content-Type: application/json" \
  -d '{"thread_id": "THREAD_ID", "text": "Great point!", "delete_password": "secret123"}'
```

### Get Replies
```bash
curl "http://localhost:3000/api/replies/general?thread_id=THREAD_ID"
```

### Delete Thread
```bash
curl -X DELETE http://localhost:3000/api/threads/general \
  -H "Content-Type: application/json" \
  -d '{"thread_id": "THREAD_ID", "delete_password": "secret123"}'
```

### Delete Reply
```bash
curl -X DELETE http://localhost:3000/api/replies/general \
  -H "Content-Type: application/json" \
  -d '{"thread_id": "THREAD_ID", "reply_id": "REPLY_ID", "delete_password": "secret123"}'
```

### Report Thread
```bash
curl -X PUT http://localhost:3000/api/threads/general \
  -H "Content-Type: application/json" \
  -d '{"thread_id": "THREAD_ID"}'
```

### Report Reply
```bash
curl -X PUT http://localhost:3000/api/replies/general \
  -H "Content-Type: application/json" \
  -d '{"thread_id": "THREAD_ID", "reply_id": "REPLY_ID"}'
```

## Test Coverage

The test suite (`tests/2_functional-tests.js`) covers:

### Thread Tests
- ✅ Create thread with valid fields
- ✅ Handle missing text field
- ✅ Handle missing delete_password field
- ✅ Get threads list sorted by bumped_on
- ✅ Verify threads limited to 10 most recent
- ✅ Verify replies limited to 3 per thread
- ✅ Delete thread with correct password
- ✅ Reject delete with incorrect password
- ✅ Handle non-existent thread deletion
- ✅ Report thread
- ✅ Validate all required fields

### Reply Tests
- ✅ Create reply to thread
- ✅ Handle missing required fields
- ✅ Get thread with all replies
- ✅ Delete reply (text replaced with "[deleted]")
- ✅ Reject delete with incorrect password
- ✅ Handle non-existent reply deletion
- ✅ Report reply
- ✅ Verify replies and passwords hidden in responses

Run tests with: `npm test`

## Clean Code Practices

1. **Modular Architecture**
   - Controllers handle business logic
   - Routes define endpoints
   - Models define data structure
   - Clear separation of concerns

2. **Error Handling**
   - Try-catch blocks in all async functions
   - Informative error messages
   - Proper HTTP status codes

3. **Naming Conventions**
   - Descriptive function names
   - PascalCase for classes
   - camelCase for functions/variables
   - Clear method names

4. **Async/Await**
   - Modern async syntax
   - Proper error handling
   - No callback hell

5. **Comments and Documentation**
   - Clear inline comments where needed
   - Function purposes documented
   - Test descriptions are descriptive

## Troubleshooting

### MongoDB Connection Error
- Ensure MongoDB service is running
- Check MONGO_URI in .env file
- Verify network connectivity (for Atlas)

### Port Already in Use
- Change PORT in .env
- Or kill existing process on port 3000

### Tests Failing
- Ensure MongoDB is running
- Check database connectivity
- Review test output for specific errors

### Password Comparison Issues
- Ensure bcryptjs is installed
- Password comparison uses bcryptjs.compareSync()
- Passwords must be hashed before comparison

## Performance Considerations

1. **Database Indexing**
   - `board` and `bumped_on` indexed for sorting
   - Enables efficient thread retrieval

2. **Query Optimization**
   - `.select('-field')` to exclude passwords
   - `.lean()` for read-only queries
   - `.limit(10)` for thread list pagination

3. **Response Format**
   - Only necessary fields returned
   - Sorted replies on client/server side
   - Efficient data structure

## Production Deployment

Before deploying to production:

1. Set `NODE_ENV=production`
2. Use strong delete passwords (enforce client-side)
3. Implement rate limiting
4. Add CORS restrictions for specific domains
5. Use HTTPS/TLS
6. Store MongoDB credentials securely
7. Regular database backups
8. Monitor error logs

## Files Created/Modified

1. **New Files:**
   - `models/Thread.js` - Mongoose schemas
   - `controllers/threadController.js` - Thread operations
   - `controllers/replyController.js` - Reply operations

2. **Modified Files:**
   - `server.js` - Added security middleware, MongoDB connection
   - `routes/api.js` - Implemented all endpoints
   - `package.json` - Added required dependencies
   - `tests/2_functional-tests.js` - Comprehensive tests

## Additional Notes

- The project uses MongoDB with Mongoose for data persistence
- All passwords are hashed using bcryptjs with salt rounds of 10
- Input validation is performed on all POST requests
- The API follows RESTful conventions
- All timestamps use UTC (ISO 8601 format)
- Deleted replies show text "[deleted]" but retain their _id for thread structure integrity
