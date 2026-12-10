import test from 'node:test';
import assert from 'node:assert/strict';
import { allowRoles } from '../middleware/roleMiddleware.js';

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('admin-only authorization permits admins', () => {
  const response = responseRecorder();
  let continued = false;
  allowRoles('admin')({ user: { role: 'admin' } }, response, () => { continued = true; });
  assert.equal(continued, true);
  assert.equal(response.statusCode, 200);
});

test('admin-only authorization rejects students and missing users', () => {
  for (const user of [{ role: 'student' }, undefined]) {
    const response = responseRecorder();
    let continued = false;
    allowRoles('admin')({ user }, response, () => { continued = true; });
    assert.equal(continued, false);
    assert.equal(response.statusCode, 403);
    assert.match(response.body.message, /permission/i);
  }
});
