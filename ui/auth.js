const loginForm = document.getElementById("loginForm");

if (loginForm) {

loginForm.addEventListener("submit", e => {

e.preventDefault();

localStorage.setItem("token", "mock-jwt");

window.location.href = "app.html";

});

}

const registerForm = document.getElementById("registerForm");

if (registerForm) {

registerForm.addEventListener("submit", e => {

e.preventDefault();

alert("Account created");

window.location.href = "login.html";

});

}

/* AUTH GUARD */

if (window.location.pathname.includes("app.html")) {

const token = localStorage.getItem("token");

if (!token) {

window.location.href = "login.html";

}

}

/* PASSWORD TOGGLE */

const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("passwordInput");

if (togglePassword) {

togglePassword.addEventListener("click", () => {

const type = passwordInput.getAttribute("type");

passwordInput.setAttribute(
"type",
type === "password" ? "text" : "password"
);

});

}

/* THEME SYSTEM */

const themeToggle = document.getElementById("themeToggle");

function applyTheme(theme) {

document.body.classList.remove("dark-mode");

if (theme === "dark") {

document.body.classList.add("dark-mode");

}

localStorage.setItem("theme", theme);

}

const savedTheme = localStorage.getItem("theme") || "light";

applyTheme(savedTheme);

if (themeToggle) {

themeToggle.addEventListener("click", () => {

const current = document.body.classList.contains("dark-mode");

applyTheme(current ? "light" : "dark");

});

}