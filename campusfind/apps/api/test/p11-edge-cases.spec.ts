import { AppError, UnauthorizedError, ForbiddenError, NotFoundError, BadRequestError } from '../src/utils/errors';
import { authenticate, optionalAuthenticate, requireAdmin } from '../src/middleware/auth.middleware';
import { errorHandler } from '../src/middleware/error.middleware';
import { verifyToken } from '../src/utils/jwt';

jest.mock('../src/utils/jwt', () => ({ verifyToken: jest.fn() }));

const responseMock = () => {
  const res: any = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe('P11 edge cases: application errors (20 cases)', () => {
  it.each([
    ['AppError', () => new AppError('custom'), 'custom', 400],
    ['UnauthorizedError', () => new UnauthorizedError(), 'Unauthorized', 401],
    ['ForbiddenError', () => new ForbiddenError(), 'Forbidden', 403],
    ['NotFoundError', () => new NotFoundError(), 'Not found', 404],
    ['BadRequestError', () => new BadRequestError(), 'Bad request', 400],
  ])('%s exposes its default message and HTTP status', (_name, factory, message, status) => {
    const error = (factory as () => Error & { statusCode: number })();
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(message);
    expect((error as any).statusCode).toBe(status);
  });

  it.each([
    [UnauthorizedError, 'login required', 401],
    [ForbiddenError, 'role denied', 403],
    [NotFoundError, 'record missing', 404],
    [BadRequestError, 'invalid input', 400],
    [AppError, 'custom conflict', 409],
  ])('supports custom messages and status for %p', (ErrorType: any, message, status) => {
    const error = ErrorType === AppError ? new ErrorType(message, status) : new ErrorType(message);
    expect(error.message).toBe(message);
    expect(error.statusCode).toBe(status);
  });

  it.each([
    [new UnauthorizedError(), 401],
    [new ForbiddenError(), 403],
    [new NotFoundError(), 404],
    [new BadRequestError(), 400],
    [new AppError('teapot', 418), 418],
  ])('preserves instanceof and status for subclass instances', (error, status) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(status);
  });
});

describe('P11 edge cases: authentication middleware (24 cases)', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    [undefined], [null], [''], ['Basic abc'], ['Bearer'], ['bearer token'],
  ])('rejects missing or malformed authorization header: %p', (authorization) => {
    const req: any = { headers: { authorization } };
    const res = responseMock();
    const next = jest.fn();
    authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ Message: 'Unauthorized' });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ['token-a', { Id: 'u1', Role: 'STUDENT' }],
    ['token-b', { Id: 'u2', Role: 'ADMIN' }],
    ['token-c', { Id: 'u3', Role: 'STUDENT', Email: 'a@b.test' }],
    ['token-d', { Id: 'u4', Role: 'ADMIN', Name: 'Admin' }],
    ['token-e', { Id: 'u5', Role: 'STUDENT', Name: 'Student' }],
  ])('accepts a valid bearer token and attaches its payload (%s)', (token, payload) => {
    (verifyToken as jest.Mock).mockReturnValue(payload);
    const req: any = { headers: { authorization: `Bearer ${token}` } };
    const res = responseMock();
    const next = jest.fn();
    authenticate(req, res, next);
    expect(req.user).toEqual(payload);
    expect(verifyToken).toHaveBeenCalledWith(token);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it.each(['expired', 'malformed', 'empty-payload', 'bad-signature', 'revoked'])(
    'returns 401 when token verification fails: %s',
    (token) => {
      (verifyToken as jest.Mock).mockImplementation(() => { throw new Error('invalid'); });
      const req: any = { headers: { authorization: `Bearer ${token}` } };
      const res = responseMock();
      const next = jest.fn();
      authenticate(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ Message: 'Invalid token' });
      expect(next).not.toHaveBeenCalled();
    }
  );

  it.each([
    [undefined, false], ['Basic abc', false], ['', false], ['Bearer valid', true], ['Bearer invalid', true],
  ])('optional auth continues for header %p', (authorization, hasBearer) => {
    (verifyToken as jest.Mock).mockImplementation((token: string) => {
      if (token === 'invalid') throw new Error('bad token');
      return { Id: 'u1', Role: 'STUDENT' };
    });
    const req: any = { headers: { authorization } };
    const next = jest.fn();
    optionalAuthenticate(req, responseMock(), next);
    expect(next).toHaveBeenCalledTimes(1);
    if (hasBearer && authorization === 'Bearer valid') expect(req.user.Id).toBe('u1');
    if (authorization === 'Bearer invalid') expect(req.user).toBeUndefined();
    if (!hasBearer) expect(verifyToken).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, false], [{ Role: 'STUDENT' }, false], [{ Role: 'MODERATOR' }, false], [{ Role: 'ADMIN' }, true],
  ])('enforces ADMIN role for %p', (user, allowed) => {
    const req: any = { user };
    const res = responseMock();
    const next = jest.fn();
    requireAdmin(req, res, next);
    if (allowed) {
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    } else {
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ Message: 'Forbidden: Admins only' });
      expect(next).not.toHaveBeenCalled();
    }
  });
});

describe('P11 edge cases: error handler (18 cases)', () => {
  const req: any = {};
  const next = jest.fn();

  it.each([
    [{ errors: [] }],
    [{ errors: [{ path: ['email'], message: 'invalid' }] }],
    [{ errors: [{ path: ['title'], message: 'required' }] }],
    [{ errors: [{ path: ['images', 0], message: 'invalid type' }] }],
    [{ errors: [{ path: ['size'], message: 'too big' }, { path: ['type'], message: 'unsupported' }] }],
  ])('maps Zod validation details to HTTP 400: %p', (details) => {
    const res = responseMock();
    const error: any = { name: 'ZodError', ...details };
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    errorHandler(error, req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ Message: 'Validation failed', Errors: details.errors });
    spy.mockRestore();
  });

  it('maps unsupported image type to HTTP 400', () => {
    const res = responseMock();
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const message = 'Invalid file type. Only JPEG, PNG, and WebP are allowed.';
    errorHandler(new Error(message), req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ Message: message });
    spy.mockRestore();
  });

  it.each([
    [400, 'Bad Request'], [401, 'Unauthorized'], [403, 'Forbidden'],
    [404, 'Not Found'], [409, 'Conflict'], [422, 'Unprocessable Entity'],
  ])('preserves application status %i', (statusCode, message) => {
    const res = responseMock();
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    errorHandler({ statusCode, message }, req, res, next);
    expect(res.status).toHaveBeenCalledWith(statusCode);
    expect(res.json).toHaveBeenCalledWith({ Message: message });
    spy.mockRestore();
  });

  it.each([
    ['database unavailable'], ['unexpected null'], ['timeout'], ['network failure'], ['unknown'], [''],
  ])('hides internal error details for generic failure: %p', (message) => {
    const res = responseMock();
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    errorHandler(new Error(message), req, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ Message: 'Internal server error' });
    spy.mockRestore();
  });
});
