import { buildAllowedOrigins, isOriginAllowed, parseExplicitOrigins } from '../src/app';

describe('CORS Security Configuration', () => {
  it('harus mengizinkan request tanpa origin (seperti curl/mobile/server-to-server)', () => {
    expect(isOriginAllowed(undefined)).toBe(true);
    expect(isOriginAllowed('')).toBe(true);
  });

  it('harus mengizinkan origin localhost yang terdaftar', () => {
    expect(isOriginAllowed('http://localhost:5173')).toBe(true);
    expect(isOriginAllowed('http://localhost:3000')).toBe(true);
  });

  it('harus mengizinkan origin frontend Production dan Preview resmi tugas-rpl-lost-found', () => {
    expect(isOriginAllowed('https://tugas-rpl-lost-found.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app/')).toBe(true);
  });

  it('harus menolak domain yang tidak terbukti resmi maupun subdomain campusfind-*.vercel.app asing', () => {
    expect(isOriginAllowed('https://campusfind-web.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://campusfind.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://campusfind-evil.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://campusfind-preview-branch.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://campusfind-api-one.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://other-project.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://attacker-campusfind.vercel.app')).toBe(false);
  });

  it('harus menolak origin pihak ketiga yang tidak terdaftar', () => {
    expect(isOriginAllowed('https://malicious-site.com')).toBe(false);
    expect(isOriginAllowed('http://evil-attacker.org')).toBe(false);
    expect(isOriginAllowed('https://tugas-rpl-lost-found.vercel.app.attacker.com')).toBe(false);
  });

  it('harus mengabaikan wildcard (*) atau URL tidak valid pada CLIENT_URL/FRONTEND_URL dan tetap menolak origin asing', () => {
    expect(parseExplicitOrigins('*', 'https://*.vercel.app', 'not-a-url', 'ftp://example.com')).toEqual([]);

    const originsWithWildcardEnv = buildAllowedOrigins({
      CLIENT_URL: '*',
      FRONTEND_URL: 'https://*.vercel.app',
    } as NodeJS.ProcessEnv);

    expect(originsWithWildcardEnv).not.toContain('*');
    expect(isOriginAllowed('https://malicious-site.com', originsWithWildcardEnv)).toBe(false);
    expect(isOriginAllowed('https://other-project.vercel.app', originsWithWildcardEnv)).toBe(false);
    expect(
      isOriginAllowed('https://tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app', originsWithWildcardEnv)
    ).toBe(true);
  });
});
