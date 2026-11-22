
(() => {
  const SUPABASE_URL = "https://vnlcptjotucryhdvycxj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_UIP3s3R-BeBoPf_wmm99qw_jGdJ0nOb";

  function startAuth() {
    const sharedView = document.getElementById("sharedView");
    if (!sharedView || !window.supabase) return;

    const client = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    const panel = document.createElement("div");
    panel.className = "card";
    panel.innerHTML = `
      <h3>Connexion à votre espace</h3>
      <p id="authStatus" class="muted">Connectez-vous à Notre Cuisine.</p>
      <form id="authForm" style="display:grid;gap:10px">
        <label>Adresse e-mail
          <input id="authEmail" type="email" autocomplete="email" required>
        </label>
        <label>Mot de passe
          <input id="authPassword" type="password" autocomplete="current-password" required>
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="primary" type="submit">Se connecter</button>
          <button class="secondary" id="authLogout" type="button" hidden>Se déconnecter</button>
        </div>
      </form>
    `;

    const notice = sharedView.querySelector(".notice");
    if (notice) sharedView.insertBefore(panel, notice);
    else sharedView.prepend(panel);

    const $id = id => document.getElementById(id);
    const status = $id("authStatus");
    const form = $id("authForm");
    const logout = $id("authLogout");
    const email = $id("authEmail");
    const password = $id("authPassword");

    function displaySession(session) {
      if (session?.user) {
        status.textContent = "Connecté : " + session.user.email;
        email.closest("label").hidden = true;
        password.closest("label").hidden = true;
        form.querySelector('[type="submit"]').hidden = true;
        logout.hidden = false;
      } else {
        status.textContent = "Vous n'êtes pas connecté.";
        email.closest("label").hidden = false;
        password.closest("label").hidden = false;
        form.querySelector('[type="submit"]').hidden = false;
        logout.hidden = true;
      }
    }

    form.addEventListener("submit", async event => {
      event.preventDefault();
      status.textContent = "Connexion en cours…";

      const { data, error } = await client.auth.signInWithPassword({
        email: email.value.trim(),
        password: password.value
      });

      if (error) {
        status.textContent = "Erreur : " + error.message;
      } else {
        displaySession(data.session);
      }
    });

    logout.addEventListener("click", async () => {
      const { error } = await client.auth.signOut();
      if (error) {
        status.textContent = "Erreur : " + error.message;
      } else {
        password.value = "";
        displaySession(null);
      }
    });

    client.auth.getSession().then(({ data, error }) => {
      if (error) status.textContent = error.message;
      else displaySession(data.session);
    });

    client.auth.onAuthStateChange((_event, session) => {
      displaySession(session);
    });

    window.notreCuisineSupabase = client;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAuth);
  } else {
    startAuth();
  }
})();
