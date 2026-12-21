import { hashPassword, verifyPassword } from './password.js';

describe('senha', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const stored = await hashPassword('senha123');
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    await expect(verifyPassword('senha123', stored)).resolves.toBe(true);
    await expect(verifyPassword('senha124', stored)).resolves.toBe(false);
  });

  it('recusa hash em formato desconhecido', async () => {
    await expect(verifyPassword('x', 'bcrypt$abc')).resolves.toBe(false);
  });
});
