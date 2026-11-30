
const $ = s => document.querySelector(s);

const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const starter = [
  {
    id: "demo1",
    name: "Couscous aux légumes",
    category: "Plat",
    servings: 4,
    prep: 20,
    cook: 35,
    difficulty: 2,
    ingredients: ["250 g de semoule", "2 carottes", "2 courgettes", "1 boîte de pois chiches", "1 oignon"],
    steps: "Émincer l’oignon et couper les légumes.\nFaire cuire les légumes dans un bouillon épicé.\nPréparer la semoule et servir avec les légumes.",
    favorite: true,
    notes: [],
    url: "",
    photo: ""
  },
  {
    id: "demo2",
    name: "Salade de semoule fraîche",
    category: "Entrée",
    servings: 4,
    prep: 20,
    cook: 0,
    difficulty: 1,
    ingredients: ["200 g de semoule", "2 tomates", "1 concombre", "1 citron", "Menthe fraîche"],
    steps: "Réhydrater la semoule.\nCouper les légumes en petits dés.\nMélanger avec le citron et la menthe, puis réserver au frais.",
    favorite: false,
    notes: [],
    url: "",
    photo: ""
  },
  {
    id: "demo3",
    name: "Fondant au chocolat",
    category: "Dessert",
    servings: 6,
    prep: 15,
    cook: 12,
    difficulty: 2,
    ingredients: ["200 g de chocolat noir", "100 g de beurre", "3 œufs", "80 g de sucre", "50 g de farine"],
    steps: "Faire fondre le chocolat et le beurre.\nFouetter les œufs avec le sucre, ajouter la farine puis le chocolat.\nCuire 12 minutes à 180 °C.",
    favorite: true,
    notes: [],
    url: "",
    photo: ""
  }
];

function load(k, fallback) {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
}

let recipes = load("nc_recipes", starter);
let shopping = load("nc_shopping", []);
let plan = load("nc_plan", {});
let favoritesOnly = false;
let easyOnly = false;
let editing = null;
let photoData = "";

function save() {
  localStorage.setItem("nc_recipes", JSON.stringify(recipes));
  localStorage.setItem("nc_shopping", JSON.stringify(shopping));
  localStorage.setItem("nc_plan", JSON.stringify(plan));
}

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function stars(n) {
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function render() {
  $("#recipeCount").textContent = recipes.length;
  $("#favoriteCount").textContent = recipes.filter(r => r.favorite).length;
  $("#easyCount").textContent = recipes.filter(r => r.difficulty === 1).length;

  const q = $("#search").value.trim().toLocaleLowerCase("fr");
  const cat = $("#categoryFilter").value;
  const diff = $("#difficultyFilter").value;

  const list = recipes.filter(r =>
    (!q || (r.name + " " + r.ingredients.join(" ")).toLocaleLowerCase("fr").includes(q)) &&
    (!cat || r.category === cat) &&
    (!diff || r.difficulty === +diff) &&
    (!favoritesOnly || r.favorite) &&
    (!easyOnly || r.difficulty === 1)
  );

  $("#resultCount").textContent = list.length + " résultat(s)";

  $("#recipeGrid").innerHTML = list.map(r => `
    <article class="recipe" data-id="${esc(r.id)}">
      <img src="${r.photo || "https://images.unsplash.com/photo-1547592180-85f173990554?w=700&auto=format&fit=crop"}" alt="">
      <div class="recipebody">
        <h3>${esc(r.name)}</h3>
        <div class="meta">${esc(r.category)} · ${r.prep + r.cook} min · ${r.servings} pers.</div>
        <div class="recipefoot">
          <span class="stars" title="Facilité ${r.difficulty}/5">${stars(r.difficulty)}</span>
          <button class="heart" data-fav="${esc(r.id)}" aria-label="Favori">${r.favorite ? "♥" : "♡"}</button>
        </div>
      </div>
    </article>
  `).join("");

  $("#empty").classList.toggle("hidden", list.length > 0);
  $("#recipeGrid").classList.toggle("hidden", list.length === 0);

  $("#easyOnly").classList.toggle("active", easyOnly);
  $("#favoritesOnly").classList.toggle("active", favoritesOnly);

  renderPlan();
  renderShopping();
}

function openRecipe(r = null) {
  editing = r?.id || null;
  photoData = r?.photo || "";

  $("#dialogTitle").textContent = r ? "Modifier la recette" : "Ajouter une recette";
  $("#rName").value = r?.name || "";
  $("#rCategory").value = r?.category || "Plat";
  $("#rServings").value = r?.servings || 4;
  $("#rPrep").value = r?.prep ?? 15;
  $("#rCook").value = r?.cook ?? 25;
  $("#rDifficulty").value = r?.difficulty || 3;
  $("#rIngredients").value = (r?.ingredients || []).join("\n");
  $("#rSteps").value = r?.steps || "";
  $("#rUrl").value = r?.url || "";
  $("#rPhoto").value = "";

  $("#recipeDialog").showModal();
}

function renderPlan() {
  $("#weekPlan").innerHTML = days.map(d => `
    <div class="planrow">
      <b>${d}</b>
      <select data-day="${d}">
        <option value="">Choisir une recette…</option>
        ${recipes.map(r => `
          <option value="${esc(r.id)}" ${plan[d] === r.id ? "selected" : ""}>
            ${esc(r.name)}
          </option>
        `).join("")}
      </select>
      <button class="textbutton" data-planadd="${d}">+ Courses</button>
    </div>
  `).join("");
}

function renderShopping() {
  $("#shoppingList").innerHTML = shopping.map((x, i) => `
    <div class="shoprow ${x.done ? "done" : ""}">
      <input type="checkbox" data-shop="${i}" ${x.done ? "checked" : ""} style="width:auto">
      <span>${esc(x.name)}</span>
      <button data-delshop="${i}">Supprimer</button>
    </div>
  `).join("") || '<p class="muted">Ta liste est vide pour le moment.</p>';
}

function addIngredients(r) {
  r.ingredients.forEach(name => {
    if (!shopping.some(x => x.name.toLowerCase() === name.toLowerCase())) {
      shopping.push({ name, done: false });
    }
  });

  save();
  render();
}

function showDetail(r) {
  $("#detailContent").innerHTML = `
    <div class="detailcontent">
      <div class="dialoghead">
        <div class="eyebrow">${esc(r.category.toUpperCase())}</div>
        <button class="close" id="detailClose">×</button>
      </div>

      <h2>${esc(r.name)}</h2>
      <div class="meta">${r.prep} min préparation · ${r.cook} min cuisson · ${r.servings} personnes</div>
      <p class="stars">${stars(r.difficulty)} <span class="meta">Facilité ${r.difficulty}/5</span></p>

      ${r.photo ? `<img class="detailhero" src="${r.photo}" alt="">` : ""}

      <h3>Ingrédients</h3>
      <p class="muted">
        Quantités pour
        <input id="scaleServings" type="number" min="1" value="${r.servings}" style="width:48px;border:1px solid var(--line);border-radius:6px;padding:3px">
        personnes
      </p>

      <ul id="scaledIngredients">
        ${r.ingredients.map(x => `<li>${esc(x)}</li>`).join("")}
      </ul>

      <h3>Préparation</h3>
      <ol>
        ${(r.steps || "Étapes à compléter.").split("\n").map(x => `<li>${esc(x)}</li>`).join("")}
      </ol>

      ${r.url ? `<p><a href="${esc(r.url)}" target="_blank" rel="noopener">Voir la recette d’origine ↗</a></p>` : ""}

      <h3>Notes personnelles</h3>
      <div id="notes">
        ${(r.notes || []).map(n => `<p class="muted">“${esc(n)}”</p>`).join("")}
      </div>

      <form id="noteForm" class="inlineform">
        <input id="noteInput" placeholder="Ajouter un commentaire…">
        <button class="secondary">Noter</button>
      </form>

      <div class="detailactions">
        <button class="primary" id="detailShopping">Ajouter les ingrédients aux courses</button>
        <button class="secondary" id="editRecipe">Modifier</button>
        <button class="secondary" id="deleteRecipe">Supprimer</button>
      </div>
    </div>
  `;

  $("#detailDialog").showModal();

  $("#detailClose").onclick = () => $("#detailDialog").close();

  $("#scaleServings").onchange = e => {
    let n = Math.max(1, +e.target.value || 1);
    let factor = n / r.servings;

    $("#scaledIngredients").innerHTML = r.ingredients
      .map(x => `<li>${esc(scaleText(x, factor))}</li>`)
      .join("");
  };

  $("#detailShopping").onclick = () => {
    addIngredients(r);
    $("#detailDialog").close();
  };

  $("#editRecipe").onclick = () => {
    $("#detailDialog").close();
    openRecipe(r);
  };

  $("#deleteRecipe").onclick = () => {
    if (confirm("Supprimer cette recette ?")) {
      recipes = recipes.filter(x => x.id !== r.id);
      save();
      $("#detailDialog").close();
      render();
    }
  };

  $("#noteForm").onsubmit = e => {
    e.preventDefault();
    let v = $("#noteInput").value.trim();

    if (v) {
      r.notes = r.notes || [];
      r.notes.push(v);
      save();
      showDetail(r);
    }
  };
}

function scaleText(s, f) {
  return s.replace(/^(\d+(?:[.,]\d+)?)/, m => {
    let n = parseFloat(m.replace(",", ".")) * f;
    return Number(n.toFixed(2)).toString().replace(".", ",");
  });
}

// Ajouter une recette
$("#addTop").onclick = () => openRecipe();

$("#closeDialog").onclick = $("#cancelDialog").onclick = () => {
  $("#recipeDialog").close();
};

// Gestion de la photo
$("#rPhoto").onchange = e => {
  let f = e.target.files[0];

  if (f) {
    let rd = new FileReader();
    rd.onload = () => photoData = rd.result;
    rd.readAsDataURL(f);
  }
};

// Enregistrer une recette
$("#recipeForm").onsubmit = e => {
  e.preventDefault();

  let previous = editing ? recipes.find(x => x.id === editing) : null;

  let r = {
    id: editing || "r" + Date.now(),
    name: $("#rName").value.trim(),
    category: $("#rCategory").value,
    servings: +$("#rServings").value,
    prep: +$("#rPrep").value,
    cook: +$("#rCook").value,
    difficulty: +$("#rDifficulty").value,
    ingredients: $("#rIngredients").value.split("\n").map(x => x.trim()).filter(Boolean),
    steps: $("#rSteps").value.trim(),
    url: $("#rUrl").value.trim(),
    photo: photoData,
    favorite: previous ? previous.favorite : false,
    notes: previous ? (previous.notes || []) : []
  };

  if (editing) {
    recipes = recipes.map(x => x.id === editing ? r : x);
  } else {
    recipes.unshift(r);
  }

  save();
  $("#recipeDialog").close();
  render();
};

// Recherche et filtres
$("#search").oninput = render;
$("#categoryFilter").onchange = render;
$("#difficultyFilter").onchange = render;

$("#easyOnly").onclick = () => {
  easyOnly = !easyOnly;
  render();
};

$("#favoritesOnly").onclick = () => {
  favoritesOnly = !favoritesOnly;
  render();
};

$("#clearFilters").onclick = () => {
  $("#search").value = "";
  $("#categoryFilter").value = "";
  $("#difficultyFilter").value = "";
  easyOnly = false;
  favoritesOnly = false;
  render();
};

// Clic sur les recettes et les favoris
$("#recipeGrid").onclick = e => {
  let fav = e.target.closest("[data-fav]");

  if (fav) {
    let r = recipes.find(x => x.id === fav.dataset.fav);

    if (r) {
      r.favorite = !r.favorite;
      save();
      render();
    }

    return;
  }

  let card = e.target.closest("[data-id]");

  if (card) {
    let r = recipes.find(x => x.id === card.dataset.id);
    if (r) showDetail(r);
  }
};

// NAVIGATION ENTRE LES QUATRE ONGLETS
document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.tab;

    document.querySelectorAll(".tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    document.querySelectorAll(".view").forEach(view => {
      view.classList.toggle("hidden", view.id !== target + "View");
    });
  });
});

// Planning
$("#weekPlan").onchange = e => {
  if (e.target.dataset.day) {
    plan[e.target.dataset.day] = e.target.value;
    save();
  }
};

$("#weekPlan").onclick = e => {
  let b = e.target.closest("[data-planadd]");

  if (b) {
    let r = recipes.find(x => x.id === plan[b.dataset.planadd]);
    if (r) addIngredients(r);
  }
};

$("#clearPlan").onclick = () => {
  plan = {};
  save();
  renderPlan();
};

// Liste de courses
$("#shoppingForm").onsubmit = e => {
  e.preventDefault();

  let v = $("#shoppingInput").value.trim();

  if (v) {
    shopping.push({ name: v, done: false });
    $("#shoppingInput").value = "";
    save();
    renderShopping();
  }
};

$("#shoppingList").onclick = e => {
  let d = e.target.closest("[data-delshop]");

  if (d) {
    shopping.splice(+d.dataset.delshop, 1);
    save();
    renderShopping();
  }
};

$("#shoppingList").onchange = e => {
  if (e.target.dataset.shop !== undefined) {
    shopping[+e.target.dataset.shop].done = e.target.checked;
    save();
    renderShopping();
  }
};

$("#clearShopping").onclick = () => {
  shopping = [];
  save();
  renderShopping();
};

// Export des données
$("#exportData").onclick = () => {
  let blob = new Blob(
    [JSON.stringify({ recipes, shopping, plan }, null, 2)],
    { type: "application/json" }
  );

  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "notre-cuisine-sauvegarde.json";
  a.click();

  URL.revokeObjectURL(a.href);
};

// Import des données
$("#importData").onchange = e => {
  let f = e.target.files[0];
  if (!f) return;

  let rd = new FileReader();

  rd.onload = () => {
    try {
      let d = JSON.parse(rd.result);

      if (!Array.isArray(d.recipes)) throw Error();

      recipes = d.recipes;
      shopping = d.shopping || [];
      plan = d.plan || {};

      save();
      render();

      alert("Sauvegarde importée.");
    } catch {
      alert("Fichier de sauvegarde invalide.");
    }
  };

  rd.readAsText(f);
};

// Service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Affichage initial
render();
