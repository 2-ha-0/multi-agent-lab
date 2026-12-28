export const MOCK_SITE_CODE = "MOCK";
export const MOCK_SESSION_COOKIE = "mock_site_session";
export const MOCK_USERNAME = "demo";
export const MOCK_PASSWORD = "demo-mock";
export const MOCK_LOGIN_PATH = "/mock/login";
export const MOCK_BROKEN_LOGIN_PATH = "/mock/login-broken";
export const MOCK_RENEWED_LOGIN_PATH = "/mock/login-renewed";

export type MockLocatorMode = "stable" | "broken";

export type MockLoginLocators = {
  usernameId: string;
  passwordId: string;
  submitId: string;
};

export function getLoginLocators(mode: MockLocatorMode): MockLoginLocators {
  if (mode === "broken") {
    return {
      usernameId: "user-id",
      passwordId: "passwd",
      submitId: "sign-in-btn",
    };
  }

  return {
    usernameId: "username",
    passwordId: "password",
    submitId: "login-button",
  };
}

export function resolveMockLoginPath(value: string): string {
  if (value === MOCK_BROKEN_LOGIN_PATH || value === MOCK_RENEWED_LOGIN_PATH) {
    return value;
  }

  return MOCK_LOGIN_PATH;
}

export function firstSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
