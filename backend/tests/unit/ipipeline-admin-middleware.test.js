/**
 * Unit Tests: middleware/ipipelineAdmin.middleware.js
 */
describe('Middleware: ipipelineAdmin', () => {
  let mw, mockRes, next;

  beforeEach(() => {
    jest.resetModules();
    jest.doMock('../../models/AuditLog', () => ({ create: jest.fn().mockResolvedValue({}) }));
    mw = require('../../middleware/ipipelineAdmin.middleware');
    mockRes = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
  });

  const run = (user, impersonatorId = null) => {
    const req = { user, impersonatorId, method: 'GET', originalUrl: '/api/ipipeline/admin', get: () => 'jest' };
    mw.requireIpipelineAdmin(req, mockRes, next);
  };

  test('allows an admin', () => {
    run({ _id: '1', role: 'admin', email: 'admin@rhpoffice.com' });
    expect(next).toHaveBeenCalled();
  });

  test('denies agents', () => {
    run({ _id: '3', role: 'agent', email: 'admin@rhpoffice.com' });
    expect(next).not.toHaveBeenCalled();
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });

  test('denies impersonated sessions', () => {
    run({ _id: '1', role: 'admin', email: 'admin@rhpoffice.com' }, 'someone');
    expect(next).not.toHaveBeenCalled();
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });

  test('denies when no user', () => {
    run(undefined);
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });
});
