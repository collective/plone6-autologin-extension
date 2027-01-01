// The backends to try for a Volto site, in this order.
const getVoltoBackends = (origin) => [
  { apiPath: `${origin}/api`, dev: false, user: "admin", password: "admin" },
  { apiPath: origin, dev: false, user: "admin", password: "admin" },
  {
    apiPath: "http://localhost:8080/Plone",
    dev: true,
    user: "admin",
    password: "admin",
  },
  {
    apiPath: "http://localhost:55001/plone",
    dev: true,
    user: "admin",
    password: "secret",
  },
];

// The users to try in the login form of an Aurora site, in this order.
const AURORA_USERS = [
  { username: "admin", password: "admin" },
  { username: "admin", password: "secret" }, // The acceptance test server
];

// An add-on can replace `/login`, and keep Aurora's own form in the other one.
const AURORA_LOGIN_PATHS = ["/login", "/fallback_login"];

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await clearFailure(tab);
    if (!(await loginToAurora(tab))) {
      await loginToVolto(tab);
    }
    await chrome.tabs.reload(tab.id);
  } catch (error) {
    console.error(error);
    await showFailure(tab, error.message);
  }
});

/**
 * Logs in with the login form of the Aurora site in the tab. Aurora asks its
 * own backend, and sets its own cookies.
 *
 * Returns false if the site in the tab is not an Aurora site.
 */
async function loginToAurora(tab) {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    world: "MAIN",
    func: submitAuroraLogin,
    args: [AURORA_LOGIN_PATHS, AURORA_USERS],
  });
  if (result?.error) {
    throw new Error(result.error);
  }
  return result?.isAurora === true;
}

// Runs in the page: it can't use anything from outside the function.
async function submitAuroraLogin(paths, users) {
  // Aurora is a React Router app, and Volto is not.
  if (!window.__reactRouterContext) return { isAurora: false };

  try {
    for (const path of paths) {
      for (const user of users) {
        const response = await fetch(path, {
          method: "POST",
          body: new URLSearchParams(user),
          redirect: "manual",
        });
        // Aurora redirects after a login, and shows the form again otherwise.
        if (response.type === "opaqueredirect") {
          // The form also redirects the users that are logged in already.
          const form = await fetch(path, { redirect: "manual" });
          return form.type === "opaqueredirect"
            ? { isAurora: true }
            : {
                error:
                  "The browser refused the cookies. Aurora in production needs HTTPS, or localhost",
              };
        }
        // Not the form that we know
        if (!response.ok) break;
      }
    }
    return { error: "Aurora refused the login of the default users" };
  } catch (error) {
    return { error: `The login request failed: ${error.message}` };
  }
}

async function loginToVolto(tab) {
  const errors = [];
  for (const backend of getVoltoBackends(new URL(tab.url).origin)) {
    try {
      return await loginToVoltoBackend(backend);
    } catch (error) {
      errors.push(`${backend.apiPath}: ${error.message}`);
    }
  }
  throw new Error(`No backend accepted the login\n${errors.join("\n")}`);
}

async function loginToVoltoBackend({ apiPath, dev, user, password }) {
  const response = await fetch(`${apiPath}/++api++/@login`, {
    cache: "no-cache",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    method: "POST",
    body: JSON.stringify({ login: user, password }),
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  const data = await response.json();
  if (!data?.token) {
    throw new Error("Login response missing token");
  }

  await chrome.cookies.set({
    url: dev ? "http://localhost:3000/" : new URL(apiPath).origin,
    name: "auth_token",
    path: "/",
    value: data.token,
    domain: dev ? "localhost" : undefined,
  });
}

async function showFailure(tab, message) {
  await chrome.action.setBadgeBackgroundColor({
    tabId: tab.id,
    color: "#c00000",
  });
  await chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
  await chrome.action.setTitle({
    tabId: tab.id,
    title: `Autologin failed. ${message}`,
  });
}

async function clearFailure(tab) {
  await chrome.action.setBadgeText({ tabId: tab.id, text: "" });
  await chrome.action.setTitle({
    tabId: tab.id,
    title: chrome.runtime.getManifest().name,
  });
}
