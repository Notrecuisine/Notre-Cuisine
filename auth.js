
(() => {
  const SUPABASE_URL = "https://vnlcptjotucryhdvycxj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_UIP3s3R-BeBoPf_wmm99qw_jGdJ0nOb";

  if (!window.supabase) {
    console.error("La bibliothèque Supabase n'a pas été chargée.");
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  window.notreCuisineSupabase = client;
  window.notreCuisineSession = null;

  // Fonction d'affichage disponible dès l'initialisation
  let updateSessionDisplay = () => {};

  window.notreCuisineReady = client.auth.getSession().then(({ data, error }) => {
    if (error) throw error;

    window.notreCuisineSession = data.session;

    return {
      client,
      session: data.session
    };
  });

  function notifySession(session) {
    window.notreCuisineSession = session;
    updateSessionDisplay(session);

    window.dispatchEvent(new CustomEvent("notrecuisine:session", {
      detail: { session }
    }));
  }

  function startAuth() {
    const sharedView = document.getElementById("sharedView");
    if (!sharedView) return;

    const panel = document.createElement("div");
    panel.className = "card";

    panel.innerHTML = `
      <h3>Connexion à votre espace</h3>
      <p id="authStatus" class="muted">Vérification de la connexion…</p>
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

    const status = panel.querySelector("#authStatus");
    const form = panel.querySelector("#authForm");
    const logout = panel.querySelector("#authLogout");
    const email = panel.querySelector("#authEmail");
    const password = panel.querySelector("#authPassword");
    const submit = form.querySelector('[type="submit"]');

    updateSessionDisplay = session => {
      if (session?.user) {
        status.textContent = "Connecté : " + session.user.email;
        email.closest("label").hidden = true;
        password.closest("label").hidden = true;
        submit.hidden = true;
        logout.hidden = false;
      } else {
        status.textContent = "Vous n'êtes pas connecté.";
        email.closest("label").hidden = false;
        password.closest("label").hidden = false;
        submit.hidden = false;
        logout.hidden = true;
      }
    };

    form.addEventListener("submit", async event => {
      event.preventDefault();
      status.textContent = "Connexion en cours…";
      submit.disabled = true;

      const { data, error } = await client.auth.signInWithPassword({
        email: email.value.trim(),
        password: password.value
      });

      submit.disabled = false;

      if (error) {
        status.textContent = "Erreur : " + error.message;
      } else {
        password.value = "";
        notifySession(data.session);
      }
    });

    logout.addEventListener("click", async () => {
      status.textContent = "Déconnexion en cours…";

      const { error } = await client.auth.signOut();

      if (error) {
        status.textContent = "Erreur : " + error.message;
      } else {
        password.value = "";
        notifySession(null);
      }
    });

    window.notreCuisineReady
      .then(({ session }) => updateSessionDisplay(session))
      .catch(error => {
        status.textContent = "Erreur de connexion : " + error.message;
      });
  }

  client.auth.onAuthStateChange((_event, session) => {
    notifySession(session);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAuth);
  } else {
    startAuth();
  }
})();
