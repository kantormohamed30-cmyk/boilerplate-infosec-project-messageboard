# Quick Start Guide

## Installation & Setup

```bash
# 1. Install dependencies
npm install

# 2. Create .env file
cat > .env << EOF
PORT=3000
MONGO_URI=mongodb://localhost:27017/messageboard
NODE_ENV=development
EOF

# 3. Ensure MongoDB is running
# Local: mongod
# Or update MONGO_URI for MongoDB Atlas

# 4. Start server
npm start

# 5. Run tests (in another terminal)
npm test
```

## API Endpoints Summary

```
THREADS:
POST   /api/threads/:board              Create thread
GET    /api/threads/:board              Get threads
DELETE /api/threads/:board              Delete thread
PUT    /api/threads/:board              Report thread

REPLIES:
POST   /api/replies/:board              Create reply
GET    /api/replies/:board?thread_id=   Get replies
DELETE /api/replies/:board              Delete reply
PUT    /api/replies/:board              Report reply
```

## File Structure

```
. (root)
├── server.js                 ← Main Express app
├── routes/api.js             ← Route definitions
├── models/Thread.js          ← Data schemas
├── controllers/
│   ├── threadController.js   ← Thread logic
│   └── replyController.js    ← Reply logic
├── tests/
│   └── 2_functional-tests.js ← Test suite
├── package.json              ← Dependencies
└── IMPLEMENTATION.md         ← Full documentation
```

## Key Features

✅ Password hashing with bcryptjs  
✅ Input validation  
✅ Sensitive fields hidden from responses  
✅ 40+ comprehensive tests  
✅ Security headers with Helmet  
✅ MongoDB with Mongoose ODM  
✅ Express REST API  
✅ Clean modular architecture  

## Testing

```bash
# Run all tests
npm test

# View test results
npm test -- --reporter json
```

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| MongoDB connection error | Ensure MongoDB service is running or configure MONGO_URI for Atlas |
| Port 3000 in use | Change PORT in .env or: `lsof -ti:3000 \| xargs kill -9` |
| Tests fail | Clear database: `use messageboard; db.threads.deleteMany({})` |
| Password mismatch | Ensure bcryptjs is installed: `npm install bcryptjs` |

## Architecture Highlights

- **Modular Design**: Separate controllers for business logic
- **Validation**: Input validation on all endpoints
- **Security**: Bcrypt hashing, field exclusion, Helmet middleware
- **Testing**: Full Mocha/Chai test coverage
- **Async/Await**: Modern error handling
- **Database**: MongoDB with Mongoose schemas and validation

Ready to deploy! 🚀
