document.addEventListener("DOMContentLoaded", () => {
  const next = new URLSearchParams(location.search).get("next");
  const already = Auth.current();
  if (already) {
    Auth.go(Auth.homeFor(already, next), true);
    return;
  }

  const form = document.getElementById("register-form");
  const FIELDS = ["nama", "email", "password", "password2"];

  function show(errors) {
    FIELDS.forEach((f) => {
      const msg = errors[f] || "";
      document.getElementById(f + "-error").textContent = msg;
      if (msg) form.elements[f].setAttribute("aria-invalid", "true");
      else form.elements[f].removeAttribute("aria-invalid");
    });
    const first = FIELDS.find((f) => errors[f]);
    if (first) form.elements[first].focus();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = {
      nama: form.elements.nama.value,
      email: form.elements.email.value,
      password: form.elements.password.value,
      password2: form.elements.password2.value,
    };
    const res = Auth.register(data);
    const errors = res.ok ? {} : { ...res.errors };
    if (form.elements.password2.value !== form.elements.password.value)
      errors.password2 = "Konfirmasi kata sandi tidak sama.";
    if (res.ok && errors.password) {
      /* akun sudah terbuat oleh register(); batalkan karena konfirmasi salah */
      DB.remove("users", res.user.id);
    }
    show(errors);
    if (Object.keys(errors).length) return;
    const login = Auth.login(data.email, data.password);
    Auth.go(Auth.homeFor(login.user, next));
  });
});
