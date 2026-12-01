
(() => {
  const SUPABASE_URL = "https://vnlcptjotucryhdvycxj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_UIP3s3R-BeBoPf_wmm99qw_jGdJ0nOb";

  // Initialisation immédiate de Supabase
  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  window.notreCuisineSupabase = client;
  window.notreCuisineContext = {
    user: null,
    householdId: null
  };

  let resolveReady;

  window.notreCuisineReady = new Promise(resolve => {
    resolveReady = resolve;
  });

  async function loadContext(session) {
    const user = session?.user || null;

    if (!user) {
      window.notreCuisineContext = {
        user: null,
        householdId: null
      };
      return window.notreCuisineContext;
    }

    const { data, error } = await client
      .from("household_members")
      .select("household_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Erreur de récupération du foyer :", error);
      window.notreCuisineContext = {
        user,
        householdId: null,
        error: error.message
      };
    } else {
      window.notreCuisineContext = {
        user,
        householdId: data?.household_id || null
      };
    }

    return window.notreCuisineContext;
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

    const status = document.getElementById("authStatus");
    const form = document.getElementById("authForm");
    const logout = document.getElementById("authLogout");
    const email = document.getElementById("authEmail");
    const password = document.getElementById("authPassword");
    const submit = form.querySelector('[type="submit"]');

    function displaySession(session) {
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
    }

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
        return;
      }

      await loadContext(data.session);
      resolveReady(window.notreCuisineContext);
      displaySession(data.session);

      if (!window.notreCuisineContext.householdId) {
        status.textContent =
          "Connecté, mais aucun foyer n'a été trouvé pour ce compte.";
      }
    });

    logout.addEventListener("click", async () => {
      const { error } = await client.auth.signOut();

      if (error) {
        status.textContent = "Erreur : " + error.message;
      } else {
        password.value = "";
        window.notreCuisineContext = {
          user: null,
          householdId: null
        };
        displaySession(null);
      }
    });

    client.auth.onAuthStateChange((_event, session) => {
      displaySession(session);

      Promise.resolve().then(async () => {
        await loadContext(session);
      });
    });

    client.auth.getSession().then(async ({ data, error }) => {
      if (error) {
        status.textContent = "Erreur : " + error.message;
        resolveReady(window.notreCuisineContext);
        return;
      }

      await loadContext(data.session);
      displaySession(data.session);
      resolveReady(window.notreCuisineContext);

      if (data.session && !window.notreCuisineContext.householdId) {
        status.textContent =
          "Connecté, mais aucun foyer n'a été trouvé pour ce compte.";
      }
    });
  }

  startAuth();
})();
