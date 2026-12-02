// API base URL. When the page is opened from the Express server (port 5000) or a deployed URL, it uses the same origin.
// When opened with a different local dev server (e.g. VS Code Live Server :5500) it talks to http://localhost:5000.
const API_BASE_URL = (location.port && location.port !== "5000" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ? "http://localhost:5000" : "";
