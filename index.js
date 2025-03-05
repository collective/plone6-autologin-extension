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
    .then((response) => {
      if (response.ok) return response.json();
    })
    .then((data) => {
      const cookieDetails = {
        url: dev ? "http://localhost:3000/" : getServerName(apiPath),
        name: "auth_token",
        path: "/",
        value: data.token,
      };
      if (dev) {
        cookieDetails.domain = "localhost";
      }
      chrome.cookies.set(cookieDetails);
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
