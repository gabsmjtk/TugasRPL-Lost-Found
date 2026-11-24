import { isOriginAllowed } from '../src/app';

describe('CORS Security Configuration', () => {
  it('harus mengizinkan request tanpa origin (seperti curl/mobile/server-to-server)', () => {
    expect(isOriginAllowed(undefined)).toBe(true);
    expect(isOriginAllowed('')).toBe(true);
  });

  it('harus mengizinkan origin localhost yang terdaftar', () => {
    expect(isOriginAllowed('http://localhost:5173')).toBe(true);
    expect(isOriginAllowed('http://localhost:3000')).toBe(true);
  });

  it('harus mengizinkan origin subdomain Vercel milik project CampusFind (production & preview)', () => {
    expect(isOriginAllowed('https://campusfind.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://campusfind-web.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://campusfind-api-one.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://campusfind-web-git-p10-bugfix-ariel-f746.vercel.app')).toBe(true);
    expect(isOriginAllowed('https://campusfind-preview-branch.vercel.app/')).toBe(true);
  });

  it('harus menolak domain Vercel milik project lain', () => {
    expect(isOriginAllowed('https://other-project.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://my-unrelated-app.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://malicious.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://not-campusfind.vercel.app')).toBe(false);
    expect(isOriginAllowed('https://attacker-campusfind.vercel.app')).toBe(false);
  });

  it('harus menolak origin pihak ketiga yang tidak terdaftar', () => {
    expect(isOriginAllowed('https://malicious-site.com')).toBe(false);
    expect(isOriginAllowed('http://evil-attacker.org')).toBe(false);
    expect(isOriginAllowed('https://campusfind.vercel.app.attacker.com')).toBe(false);
  });
});
