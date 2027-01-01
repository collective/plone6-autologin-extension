const AURORA_COOKIE_SECRET = "default"; // Set this to the same secret used by the server (React Router createCookie).
const AURORA_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

chrome.action.onClicked.addListener((tab) => {
  login({
    tab,
    apiPath: `${getServerName(tab.url)}/api`,
    dev: false,
    user: "admin",
    password: "admin",
  }).catch((error) => {
    login({
      tab,
      apiPath: `${getServerName(tab.url)}`,
      dev: false,
      user: "admin",
      password: "admin",
    }).catch((error) => {
      login({
        tab,
        apiPath: "http://localhost:8080/Plone",
        dev: true,
        user: "admin",
        password: "admin",
      }).catch((error) => {
        login({
          tab,
          apiPath: "http://localhost:55001/plone",
          dev: true,
          user: "admin",
          password: "secret",
        });
      });
    });
  });
});

function login({ tab, apiPath, dev, user, password }) {
  return fetch(`${apiPath}/++api++/@login`, {
    cache: "no-cache",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    method: "POST",
    body: JSON.stringify({ login: user, password }),
  })
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `Login failed (${response.status} ${response.statusText}) ${body}`
        );
      }
      return response.json();
    })
    .then(async (data) => {
      console.log(data);
      if (!data?.token) {
        throw new Error("Login response missing token");
      }

      const url = dev ? "http://localhost:3000/" : getServerName(apiPath);
      const domain = dev ? "localhost" : undefined;

      const authTokenCookie = {
        url,
        name: "auth_token",
        path: "/",
        value: data.token,
        domain,
      };

      // The cookies of a login in Aurora: its version decides which ones it
      // reads, and it ignores the others.
      const session = crypto.randomUUID();
      const auroraCookies = {
        aurora_auth: { token: data.token, session },
        aurora_auth_session: session,
        // The only cookie, before Aurora renamed it
        auth_seven: data.token,
      };

      await Promise.all([
        setCookie(authTokenCookie),
        ...Object.entries(auroraCookies).map(async ([name, value]) =>
          setCookie({
            url,
            name,
            path: "/",
            value: await buildAuroraCookieValue(value, AURORA_COOKIE_SECRET),
            httpOnly: true,
            secure: !dev,
            sameSite: "lax",
            expirationDate:
              Math.floor(Date.now() / 1000) + AURORA_COOKIE_MAX_AGE,
            domain,
          })
        ),
      ]);
      chrome.tabs.reload(tab.id);
    });
}

function getHostName(url) {
  const parsedURL = new URL(url);
  return parsedURL.hostname;
}

function getServerName(url) {
  const parsedURL = new URL(url);
  return parsedURL.origin;
}

function encodeCookieData(value) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(value))));
}

async function signCookieValue(value, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value)
  );
  const signatureBytes = Array.from(new Uint8Array(signature));
  const signatureBase64 = btoa(String.fromCharCode(...signatureBytes)).replace(
    /=+$/,
    ""
  );
  return `${value}.${signatureBase64}`;
}

async function buildAuroraCookieValue(value, secret) {
  const encoded = encodeCookieData(value);
  if (!secret) return encoded;
  return signCookieValue(encoded, secret);
}

function setCookie(details) {
  return new Promise((resolve, reject) => {
    chrome.cookies.set(details, (cookie) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(error);
      } else {
        resolve(cookie);
      }
    });
  });
}
