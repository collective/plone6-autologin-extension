https://user-images.githubusercontent.com/486927/194367562-25904a77-b986-4cf1-93d9-c7491ca7d79e.mov

# Introduction

This is a browser (Chrome) extension for fast (re)login in a Plone 6 (Volto) site while in development. It's also handy in case that Plone kicked us out (ie. one day after last login passed) or in some strange cases that the HMR (Hot Module Reloading) provokes to loose the logged-in state.

## How it works

The extension logs in with the default credentials: `admin:admin`, and `admin:secret` for the acceptance (RobotFramework) testing server.

In an Aurora site, it sends them to the login form of the site that is open in the tab (`/login`, or `/fallback_login` if an add-on replaces the first). Aurora talks to its own backend and sets its own cookies, so this works for any host, backend and `COOKIE_SECRET`.

In a Volto site, it performs an API call to the site open in the tab (seamless mode `++api++` as backend) or if it fails, to the Plone site in the default location (`http://localhost:8080/Plone` also in seamless mode). If that fails too, it tries the acceptance testing server (used in the acceptance tests): `http://localhost:55001/plone`.

Just click on the extension button (Volto logo icon). If the request goes well, and you get authenticated, the page will reload and you'll be authenticated in it. If not, the button shows a red `!`, and its tooltip says why.

## Installation

1. Clone the repo in your machine.
2. Open your extensions settings in your browser.
3. Enable development mode
4. Add a new extension (`Load unpacked`) and point the browser to the location you've cloned the repo.
5. Add the extension button to your extension buttons pins
