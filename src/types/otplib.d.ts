declare module "otplib" {
  class TOTP {
    constructor(options?: { step?: number; window?: number | number[] });
    generateSecret(length?: number): string;
    keyuri(account: string, issuer: string, secret: string): string;
    generate(token: string): string;
    verify(options: { token: string; secret: string }): boolean;
  }

  class HOTP {
    constructor(options?: { step?: number });
    generateSecret(length?: number): string;
    generate(token: string, counter: number): string;
    verify(options: { token: string; secret: string; counter: number }): boolean;
  }

  const authenticator: TOTP;

  export { TOTP, HOTP, authenticator };
}
