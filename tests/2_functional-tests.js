/*
*
*
*       FILL IN EACH FUNCTIONAL TEST BELOW COMPLETELY
*       -----[Keep the tests in the same order!]-----
*       (if additional are added, keep them at the very end)
*
*/

'use strict';

const chaiHttp = require('chai-http');
const chai = require('chai');
const assert = chai.assert;
const server = require('../server');
const Thread = require('../models/Thread');

chai.use(chaiHttp);

let testThreadId = '';
let testReplyId = '';
const testPassword = 'testPassword123';
const wrongPassword = 'wrongPassword';

suite('Functional Tests', function () {
  this.timeout(5000);

  // Clean up database before tests
  suiteSetup(async function() {
    try {
      await Thread.deleteMany({});
      console.log('Database cleaned');
    } catch (err) {
      console.error('Error cleaning database:', err);
    }
  });

  // ----[THREAD TESTS]----

  suite('API ROUTING FOR /api/threads/:board', function () {
    
    suite('POST', function () {
      test('should create a new thread', function (done) {
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Test thread',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, '_id');
            assert.property(res.body, 'text');
            assert.property(res.body, 'created_on');
            assert.property(res.body, 'bumped_on');
            assert.property(res.body, 'replies');
            assert.isArray(res.body.replies);
            assert.equal(res.body.text, 'Test thread');
            assert.notProperty(res.body, 'delete_password');
            assert.notProperty(res.body, 'reported');
            testThreadId = res.body._id;
            done();
          });
      });

      test('should create another thread for viewing test', function (done) {
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Second test thread',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, '_id');
            done();
          });
      });

      test('should handle missing text field', function (done) {
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });

      test('should handle missing delete_password field', function (done) {
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Test thread'
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });
    });

    suite('GET', function () {
      test('should return array of 10 most recent threads with limited replies', function (done) {
        chai
          .request(server)
          .get('/api/threads/general')
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.isArray(res.body);
            assert.isAtMost(res.body.length, 10);
            if (res.body.length > 0) {
              const thread = res.body[0];
              assert.property(thread, '_id');
              assert.property(thread, 'text');
              assert.property(thread, 'created_on');
              assert.property(thread, 'bumped_on');
              assert.property(thread, 'replies');
              assert.isArray(thread.replies);
              assert.notProperty(thread, 'delete_password');
              assert.notProperty(thread, 'reported');
              
              // Check that replies don't have passwords
              thread.replies.forEach(reply => {
                assert.notProperty(reply, 'delete_password');
                assert.notProperty(reply, 'reported');
              });
            }
            done();
          });
      });

      test('should return threads sorted by bumped_on in descending order', function (done) {
        chai
          .request(server)
          .get('/api/threads/general')
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.isArray(res.body);
            
            for (let i = 0; i < res.body.length - 1; i++) {
              const current = new Date(res.body[i].bumped_on).getTime();
              const next = new Date(res.body[i + 1].bumped_on).getTime();
              assert.isAtLeast(current, next, 'Threads should be sorted by bumped_on');
            }
            done();
          });
      });

      test('should limit replies to 3 per thread', function (done) {
        chai
          .request(server)
          .get('/api/threads/general')
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.isArray(res.body);
            
            res.body.forEach(thread => {
              assert.isAtMost(thread.replies.length, 3, 'Each thread should have max 3 replies');
            });
            done();
          });
      });
    });

    suite('DELETE', function () {
      test('should delete a thread with correct password', function (done) {
        chai
          .request(server)
          .delete('/api/threads/general')
          .send({
            thread_id: testThreadId,
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'success');
            assert.equal(res.body.success, 'Thread deleted');
            done();
          });
      });

      test('should not delete a thread with incorrect password', function (done) {
        // Create a new thread first
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Thread to test wrong password',
            delete_password: testPassword
          })
          .end(function (err, res) {
            const threadId = res.body._id;
            
            chai
              .request(server)
              .delete('/api/threads/general')
              .send({
                thread_id: threadId,
                delete_password: wrongPassword
              })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                assert.property(res.body, 'error');
                done();
              });
          });
      });

      test('should return error if thread not found', function (done) {
        chai
          .request(server)
          .delete('/api/threads/general')
          .send({
            thread_id: '000000000000000000000000',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });

      test('should return error if missing thread_id or delete_password', function (done) {
        chai
          .request(server)
          .delete('/api/threads/general')
          .send({
            thread_id: testThreadId
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });
    });

    suite('PUT', function () {
      test('should report a thread', function (done) {
        // Create a new thread to report
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Thread to report',
            delete_password: testPassword
          })
          .end(function (err, res) {
            const threadId = res.body._id;
            
            chai
              .request(server)
              .put('/api/threads/general')
              .send({
                thread_id: threadId
              })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                assert.property(res.body, 'success');
                assert.equal(res.body.success, 'Thread reported');
                done();
              });
          });
      });

      test('should return error if thread not found when reporting', function (done) {
        chai
          .request(server)
          .put('/api/threads/general')
          .send({
            thread_id: '000000000000000000000000'
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });

      test('should return error if missing thread_id when reporting', function (done) {
        chai
          .request(server)
          .put('/api/threads/general')
          .send({})
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });
    });
  });

  // ----[REPLY TESTS]----

  suite('API ROUTING FOR /api/replies/:board', function () {
    
    suite('POST', function () {
      test('should create a reply to a thread', function (done) {
        // First create a thread
        chai
          .request(server)
          .post('/api/threads/general')
          .send({
            text: 'Thread for replies',
            delete_password: testPassword
          })
          .end(function (err, res) {
            const threadId = res.body._id;
            testThreadId = threadId;
            
            chai
              .request(server)
              .post('/api/replies/general')
              .send({
                thread_id: threadId,
                text: 'This is a reply',
                delete_password: testPassword
              })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                assert.property(res.body, '_id');
                assert.property(res.body, 'text');
                assert.property(res.body, 'created_on');
                assert.equal(res.body.text, 'This is a reply');
                assert.notProperty(res.body, 'delete_password');
                testReplyId = res.body._id;
                done();
              });
          });
      });

      test('should handle missing text field in reply', function (done) {
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            thread_id: testThreadId,
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });

      test('should handle missing delete_password field in reply', function (done) {
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            thread_id: testThreadId,
            text: 'Reply without password'
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });

      test('should handle missing thread_id in reply', function (done) {
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            text: 'Reply without thread_id',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });

      test('should return error if thread not found for reply', function (done) {
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            thread_id: '000000000000000000000000',
            text: 'Reply to non-existent thread',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });
    });

    suite('GET', function () {
      test('should return a thread with all its replies', function (done) {
        chai
          .request(server)
          .get('/api/replies/general')
          .query({ thread_id: testThreadId })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, '_id');
            assert.property(res.body, 'text');
            assert.property(res.body, 'created_on');
            assert.property(res.body, 'bumped_on');
            assert.property(res.body, 'replies');
            assert.isArray(res.body.replies);
            assert.notProperty(res.body, 'delete_password');
            assert.notProperty(res.body, 'reported');
            
            res.body.replies.forEach(reply => {
              assert.notProperty(reply, 'delete_password');
              assert.notProperty(reply, 'reported');
            });
            done();
          });
      });

      test('should return error if missing thread_id in GET', function (done) {
        chai
          .request(server)
          .get('/api/replies/general')
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });

      test('should return error if thread not found in GET', function (done) {
        chai
          .request(server)
          .get('/api/replies/general')
          .query({ thread_id: '000000000000000000000000' })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });
    });

    suite('DELETE', function () {
      test('should delete a reply with correct password', function (done) {
        chai
          .request(server)
          .delete('/api/replies/general')
          .send({
            thread_id: testThreadId,
            reply_id: testReplyId,
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'success');
            assert.equal(res.body.success, 'Reply deleted');
            
            // Verify reply text is replaced with [deleted]
            chai
              .request(server)
              .get('/api/replies/general')
              .query({ thread_id: testThreadId })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                const deletedReply = res.body.replies.find(r => r._id === testReplyId);
                if (deletedReply) {
                  assert.equal(deletedReply.text, '[deleted]');
                }
                done();
              });
          });
      });

      test('should not delete a reply with incorrect password', function (done) {
        // Create another reply first
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            thread_id: testThreadId,
            text: 'Another reply to test wrong password',
            delete_password: testPassword
          })
          .end(function (err, res) {
            const replyId = res.body._id;
            
            chai
              .request(server)
              .delete('/api/replies/general')
              .send({
                thread_id: testThreadId,
                reply_id: replyId,
                delete_password: wrongPassword
              })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                assert.property(res.body, 'error');
                done();
              });
          });
      });

      test('should return error if reply not found', function (done) {
        chai
          .request(server)
          .delete('/api/replies/general')
          .send({
            thread_id: testThreadId,
            reply_id: '000000000000000000000000',
            delete_password: testPassword
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });

      test('should return error if missing required fields in DELETE', function (done) {
        chai
          .request(server)
          .delete('/api/replies/general')
          .send({
            thread_id: testThreadId,
            reply_id: testReplyId
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });
    });

    suite('PUT', function () {
      test('should report a reply', function (done) {
        // Create a reply to report
        chai
          .request(server)
          .post('/api/replies/general')
          .send({
            thread_id: testThreadId,
            text: 'Reply to report',
            delete_password: testPassword
          })
          .end(function (err, res) {
            const replyId = res.body._id;
            
            chai
              .request(server)
              .put('/api/replies/general')
              .send({
                thread_id: testThreadId,
                reply_id: replyId
              })
              .end(function (err, res) {
                assert.equal(res.status, 200);
                assert.property(res.body, 'success');
                assert.equal(res.body.success, 'Reply reported');
                done();
              });
          });
      });

      test('should return error if reply not found when reporting', function (done) {
        chai
          .request(server)
          .put('/api/replies/general')
          .send({
            thread_id: testThreadId,
            reply_id: '000000000000000000000000'
          })
          .end(function (err, res) {
            assert.equal(res.status, 200);
            assert.property(res.body, 'error');
            done();
          });
      });

      test('should return error if missing required fields in PUT', function (done) {
        chai
          .request(server)
          .put('/api/replies/general')
          .send({
            thread_id: testThreadId
          })
          .end(function (err, res) {
            assert.equal(res.status, 400);
            done();
          });
      });
    });
  });
});
