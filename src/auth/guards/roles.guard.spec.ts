import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  const contextFor = (role: string) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    }) as unknown as ExecutionContext;

  afterEach(() => jest.restoreAllMocks());

  it('autorise tout utilisateur lorsqu\'aucun rôle n\'est requis', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextFor('STUDENT'))).toBe(true);
  });

  it('autorise un utilisateur ayant le rôle requis', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['TEACHER']);
    expect(guard.canActivate(contextFor('TEACHER'))).toBe(true);
  });

  it('refuse un utilisateur n\'ayant pas le rôle requis', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['TEACHER']);
    expect(guard.canActivate(contextFor('STUDENT'))).toBe(false);
  });
});
