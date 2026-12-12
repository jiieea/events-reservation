document.addEventListener("DOMContentLoaded", () => {
  const next = new URLSearchParams(location.search).get("next");
  const already = Auth.current();
  if (already) {
    Auth.go(Auth.homeFor(already, next), true);
    return;
  }

  const form = document.getElementById("login-form");
  const box = document.getElementById("form-error");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    box.hidden = true;
    const email = form.elements.email.value,
      password = form.elements.password.value;
    ["email", "password"].forEach((f) => {
      form.elements[f].removeAttribute("aria-invalid");
    });
    if (!email.trim() || !password) {
      box.textContent = "Email dan kata sandi wajib diisi.";
      box.hidden = false;
      (email.trim()
        ? form.elements.password
        : form.elements.email
      ).setAttribute("aria-invalid", "true");
      return;
    }
    const res = Auth.login(email, password);
    if (!res.ok) {
      box.textContent = res.error;
      box.hidden = false;
      form.elements.password.value = "";
      form.elements.password.focus();
      return;
    }
    Auth.go(Auth.homeFor(res.user, next));
  });
});
