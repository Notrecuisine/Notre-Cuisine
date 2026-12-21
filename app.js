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
let sharedShopping = load("nc_shared_shopping", []);
let sharedPlan = load("nc_shared_plan", {});
let scopes = load("nc_scopes", { plan: "personal", shop: "personal" });
let sharedReady = false;
let favoritesOnly = false;
let easyOnly = false;
let editing = null;
let photoData = "";

function save() {
  try {
    localStorage.setItem("nc_recipes", JSON.stringify(recipes));
    localStorage.setItem("nc_shopping", JSON.stringify(shopping));
    localStorage.setItem("nc_plan", JSON.stringify(plan));
    localStorage.setItem("nc_shared_shopping", JSON.stringify(sharedShopping));
    localStorage.setItem("nc_shared_plan", JSON.stringify(sharedPlan));
  } catch (error) {
    console.error("Sauvegarde locale impossible (stockage plein ?)", error);
  }
}

// ===================== LISTE DE COURSES : ANALYSE DES INGRÉDIENTS =====================
const UNIT_PATTERNS = [
  [/^(kg|kilos?)(?=\s|$|[.,])/i, "kg"],
  [/^(g|gr|grammes?)(?=\s|$|[.,])/i, "g"],
  [/^ml(?=\s|$|[.,])/i, "ml"],
  [/^cl(?=\s|$|[.,])/i, "cl"],
  [/^dl(?=\s|$|[.,])/i, "dl"],
  [/^(l|litres?)(?=\s|$|[.,])/i, "l"],
  [/^(c\.?\s*à\s*s(?:oupe)?\.?|cuill?[eè]res?\s+à\s+soupe|cs|càs)(?=\s|$|[.,])/i, "c. à soupe"],
  [/^(c\.?\s*à\s*c(?:afé)?\.?|cuill?[eè]res?\s+à\s+caf[eé]|cc|càc)(?=\s|$|[.,])/i, "c. à café"]
];
["boîte:bo[iî]tes?", "pot:pots?", "sachet:sachets?", "tranche:tranches?", "gousse:gousses?",
 "pincée:pinc[ée]es?", "botte:bottes?", "bouquet:bouquets?", "verre:verres?", "tasse:tasses?",
 "brique:briques?", "paquet:paquets?", "cube:cubes?", "feuille:feuilles?", "branche:branches?",
 "poignée:poign[ée]es?"].forEach(def => {
  const [name, pattern] = def.split(":");
  UNIT_PATTERNS.push([new RegExp("^(?:" + pattern + ")(?=\\s|$|[.,])", "i"), name]);
});

const UNIT_BASE = { kg: ["g", 1000], l: ["ml", 1000], cl: ["ml", 10], dl: ["ml", 100] };
const INVARIABLE_UNITS = new Set(["g", "kg", "ml", "cl", "dl", "l", "c. à soupe", "c. à café"]);

function parseQty(str) {
  const t = String(str).trim();
  const frac = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
  if (frac[t] !== undefined) return frac[t];
  let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (m) return +m[1] + m[2] / m[3];
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return m[1] / m[2];
  return parseFloat(t.replace(",", "."));
}

function normName(str) {
  return String(str)
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^(?:(?:les|le|la|du|des|de)\s+|[ld]['’])/, "")
    .split(/\s+/)
    .map(w => w.replace(/[sx]$/, ""))
    .join(" ")
    .trim();
}

// "250 g de semoule" -> { item: "semoule", qty: 250, unit: "g", key: "g|semoul" }
function parseIngredient(text) {
  const original = String(text).trim();
  let s = original.replace(/\s+/g, " ");
  let qty = null;
  let unit = "";
  const m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛])\s*/);

  if (m) {
    qty = parseQty(m[1]);
    s = s.slice(m[0].length);
    for (const [re, u] of UNIT_PATTERNS) {
      const mu = s.match(re);
      if (mu) {
        unit = u;
        s = s.slice(mu[0].length).replace(/^\s*(?:de l['’]|d['’]|(?:de la|du|des|de)\s+)/i, "");
        break;
      }
    }
  }

  const item = s.trim();
  if (!m || !item || !Number.isFinite(qty)) {
    return { item: original, qty: null, unit: "", key: "|" + normName(original) };
  }

  if (UNIT_BASE[unit]) {
    const [base, factor] = UNIT_BASE[unit];
    qty = qty * factor;
    unit = base;
  }
  qty = Math.round(qty * 1000) / 1000;
  return { item, qty, unit, key: unit + "|" + normName(item) };
}

function fmtNum(n) {
  return Number(n.toFixed(2)).toString().replace(".", ",");
}

function formatItem(x) {
  if (x.qty === null || x.qty === undefined) return x.item;
  let q = x.qty;
  let u = x.unit || "";
  if (u === "g" && q >= 1000) { q /= 1000; u = "kg"; }
  if (u === "ml" && q >= 1000) { q /= 1000; u = "l"; }
  if (!u) return fmtNum(q) + " " + x.item;
  const unitLabel = INVARIABLE_UNITS.has(u) || q <= 1 ? u : u + "s";
  const elide = /^[aeiouyàâäéèêëîïôöùûüh]/i.test(x.item) && !/^haricot/i.test(x.item);
  return fmtNum(q) + " " + unitLabel + (elide ? " d’" : " de ") + x.item;
}

function normalizeShopItem(x) {
  if (x && x.id && x.key !== undefined) return x;
  const p = parseIngredient((x && (x.name || x.item)) || "");
  return { id: crypto.randomUUID(), ...p, done: !!(x && x.done) };
}

shopping = shopping.map(normalizeShopItem);
sharedShopping = sharedShopping.map(normalizeShopItem);

function getShopList(scope) {
  return scope === "shared" ? sharedShopping : shopping;
}

function currentPlan() {
  return scopes.plan === "shared" ? sharedPlan : plan;
}

// Ajoute un ingrédient : additionne les quantités si la même ligne existe déjà et n'est pas cochée.
function addShoppingEntry(scope, parsed) {
  const list = getShopList(scope);
  let target = list.find(x => !x.done && x.key === parsed.key);

  if (target) {
    if (parsed.qty !== null) {
      target.qty = Math.round(((target.qty ?? 0) + parsed.qty) * 1000) / 1000;
    }
    if (parsed.item.length > target.item.length) target.item = parsed.item;
  } else {
    target = { id: crypto.randomUUID(), item: parsed.item, qty: parsed.qty, unit: parsed.unit, key: parsed.key, done: false };
    list.push(target);
  }

  if (scope === "shared") queueSync(() => pushSharedItem(target));
  return target;
}


// ===================== SYNCHRONISATION SUPABASE DES RECETTES =====================
let supabaseClient = null;
let currentUser = null;
let householdId = null;
let syncChain = Promise.resolve();
let refreshTimer = null;
let pendingWrites = 0;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = id => UUID_RE.test(String(id));

function checkSupabaseError(result, action, ignoreCodes = []) {
  if (result.error) {
    if (ignoreCodes.includes(result.error.code)) return null;
    console.error(action, result.error);
    throw result.error;
  }
  return result.data;
}

function showSyncError(error) {
  console.error("Erreur de synchronisation :", error);
  alert("La synchronisation avec Supabase a échoué. Vérifie ta connexion puis actualise la page. Détail : " + (error?.message || "erreur inconnue"));
}

// Toutes les opérations Supabase passent l'une après l'autre (pas de collisions).
function runExclusive(task) {
  const run = syncChain.then(task);
  syncChain = run.catch(() => {});
  return run;
}

// Liste des recettes que l'on sait déjà présentes sur Supabase.
// Sert à distinguer "recette jamais envoyée" de "recette supprimée depuis l'autre téléphone".
const loadSyncedIds = () => load("nc_synced_ids", []);
const saveSyncedIds = ids => localStorage.setItem("nc_synced_ids", JSON.stringify(ids));

async function initializeApp() {
  try {
    if (!window.notreCuisineReady || !window.notreCuisineSupabase) {
      throw new Error("Supabase n'est pas initialisé. Vérifie l'ordre des scripts dans index.html.");
    }

    await window.notreCuisineReady;
    supabaseClient = window.notreCuisineSupabase;

    const sessionResult = await supabaseClient.auth.getSession();
    checkSupabaseError(sessionResult, "Lecture de la session");
    currentUser = sessionResult.data.session?.user;

    if (!currentUser) {
      throw new Error("Aucun utilisateur connecté.");
    }

    const membershipResult = await supabaseClient
      .from("household_members")
      .select("household_id")
      .eq("user_id", currentUser.id)
      .limit(1);
    const memberships = checkSupabaseError(membershipResult, "Lecture du foyer");

    if (!memberships || !memberships.length) {
      throw new Error("Aucun foyer associé à ce compte.");
    }

    householdId = memberships[0].household_id;
    console.info("Foyer utilisé :", householdId);

    await runExclusive(refreshAll);
    startLiveSync();
    render();
  } catch (error) {
    showSyncError(error);
    // L'application reste affichable avec les données locales en cas d'échec.
    render();
  }
}

// Envoie une photo locale dans Supabase Storage et retourne son URL publique.
// Si la photo est déjà une URL, on la conserve telle quelle.
async function uploadRecipePhoto(recipe) {
  if (!recipe.photo || !recipe.photo.startsWith("data:image/")) {
    return recipe.photo || "";
  }

  if (!supabaseClient || !householdId || !recipe.id) {
    throw new Error("Impossible d'envoyer la photo : Supabase n'est pas prêt.");
  }

  const response = await fetch(recipe.photo);
  const blob = await response.blob();
  const mimeType = blob.type || "image/jpeg";
  const extension = mimeType === "image/png" ? "png"
    : mimeType === "image/webp" ? "webp"
    : mimeType === "image/gif" ? "gif"
    : "jpg";
  const path = `${householdId}/${recipe.id}.${extension}`;

  const uploadResult = await supabaseClient.storage
    .from("recipe-photos")
    .upload(path, blob, {
      cacheControl: "0",
      contentType: mimeType,
      upsert: true
    });
  checkSupabaseError(uploadResult, "Envoi de la photo");

  const publicResult = supabaseClient.storage
    .from("recipe-photos")
    .getPublicUrl(path);

  // Le paramètre évite que le navigateur conserve l'ancienne image en cache
  // lorsqu'une photo est remplacée sur le même chemin.
  recipe.photo = `${publicResult.data.publicUrl}?v=${Date.now()}`;
  return recipe.photo;
}

async function fetchRemoteRecipes() {
  const remoteResult = await supabaseClient
    .from("recipes")
    .select("*")
    .eq("household_id", householdId)
    .order("created_at", { ascending: false });
  const rows = checkSupabaseError(remoteResult, "Lecture des recettes") || [];

  const ids = rows.map(row => row.id);
  let ingredients = [];
  let favorites = [];
  let notes = [];

  if (ids.length) {
    const [ingredientResult, favoriteResult, noteResult] = await Promise.all([
      supabaseClient.from("recipe_ingredients").select("*").in("recipe_id", ids).order("position"),
      supabaseClient.from("recipe_favorites").select("recipe_id").in("recipe_id", ids).eq("user_id", currentUser.id),
      supabaseClient.from("recipe_notes").select("recipe_id,note").in("recipe_id", ids).eq("user_id", currentUser.id).order("created_at")
    ]);

    ingredients = checkSupabaseError(ingredientResult, "Lecture des ingrédients") || [];
    favorites = checkSupabaseError(favoriteResult, "Lecture des favoris") || [];
    notes = checkSupabaseError(noteResult, "Lecture des notes") || [];
  }

  return rows.map(row => ({
    id: row.id,
    name: row.name || "",
    category: row.category || "Plat",
    servings: row.servings || 1,
    prep: row.prep_minutes || 0,
    cook: row.cook_minutes || 0,
    difficulty: row.difficulty || 3,
    ingredients: ingredients.filter(item => item.recipe_id === row.id).map(item => item.ingredient_name),
    steps: row.description || "",
    favorite: favorites.some(item => item.recipe_id === row.id),
    notes: notes.filter(item => item.recipe_id === row.id).map(item => item.note),
    url: row.source_url || "",
    photo: row.photo_url || ""
  }));
}

function isSampleRecipe(r) {
  return !isUuid(r.id) && starter.some(s => s.id === r.id && s.name === r.name);
}

// Fusionne local et Supabase : envoie ce qui n'a jamais été envoyé, puis recharge tout.
// Retourne true si la liste affichée a changé.
async function refreshRecipes() {
  let remote = await fetchRemoteRecipes();
  if (pendingWrites > 0) return false; // une écriture est en cours : on ne risque pas de l'écraser
  const remoteIds = new Set(remote.map(r => r.id));
  const known = new Set(loadSyncedIds());

  const toPush = recipes.filter(r =>
    !remoteIds.has(r.id) &&   // absente de Supabase
    !known.has(r.id) &&       // et jamais synchronisée (sinon : supprimée depuis l'autre téléphone)
    !isSampleRecipe(r)        // les recettes d'exemple ne sont pas envoyées
  );

  if (toPush.length) {
    for (const r of toPush) {
      if (!isUuid(r.id)) {
        // Ancien identifiant non valide pour Supabase : on en génère un et on met à jour le planning.
        const oldId = r.id;
        r.id = crypto.randomUUID();
        Object.keys(plan).forEach(d => { if (plan[d] === oldId) plan[d] = r.id; });
      }
    }
    save();
    for (const r of toPush) await pushNewRecipe(r);
    remote = await fetchRemoteRecipes();
  }

  // La photo distante est prioritaire. Si une ancienne photo est encore
  // stockée en base64 sur cet appareil, on la migre vers Supabase Storage.
  const localPhotos = new Map(recipes.map(r => [r.id, r.photo]));
  const next = remote.map(r => ({
    ...r,
    photo: r.photo || localPhotos.get(r.id) || ""
  }));

  for (const recipe of next) {
    if (recipe.photo && recipe.photo.startsWith("data:image/")) {
      try {
        const photoUrl = await uploadRecipePhoto(recipe);
        const photoUpdate = await supabaseClient.from("recipes")
          .update({ photo_url: photoUrl, updated_at: new Date().toISOString() })
          .eq("id", recipe.id)
          .eq("household_id", householdId)
          .select("id");
        const updatedRows = checkSupabaseError(photoUpdate, "Enregistrement de la photo");
        if (!updatedRows || !updatedRows.length) {
          throw new Error("La photo a été envoyée, mais son URL n'a pas pu être enregistrée dans la recette.");
        }
      } catch (error) {
        console.warn("Migration de la photo impossible pour :", recipe.name, error);
        // On conserve la photo locale : elle ne sera pas perdue si l'envoi échoue.
      }
    }
  }

  const changed = JSON.stringify(next) !== JSON.stringify(recipes);
  recipes = next;
  saveSyncedIds(next.map(r => r.id));
  save();
  return changed;
}

async function pushNewRecipe(recipe) {
  await syncRecipeToSupabase(recipe, true);

  if (recipe.favorite) {
    const fav = await supabaseClient.from("recipe_favorites").insert({
      recipe_id: recipe.id,
      user_id: currentUser.id
    });
    checkSupabaseError(fav, "Migration des favoris", ["23505"]);
  }

  if (recipe.notes?.length) {
    const noteRows = recipe.notes.map(note => ({
      recipe_id: recipe.id,
      user_id: currentUser.id,
      note,
      rating: null
    }));
    const noteInsert = await supabaseClient.from("recipe_notes").insert(noteRows);
    checkSupabaseError(noteInsert, "Migration des notes");
  }
}

async function syncRecipeToSupabase(recipe, isNew) {
  if (!supabaseClient || !currentUser || !householdId) return;

  // Si la photo est encore en base64, on l'envoie d'abord dans Storage.
  // Si c'est déjà une URL publique, la fonction la conserve.
  const photoUrl = await uploadRecipePhoto(recipe);

  const payload = {
    name: recipe.name,
    photo_url: photoUrl || null,
    category: recipe.category,
    description: recipe.steps || "",
    prep_minutes: Number(recipe.prep) || 0,
    cook_minutes: Number(recipe.cook) || 0,
    servings: Number(recipe.servings) || 1,
    difficulty: Number(recipe.difficulty) || 3,
    source_url: recipe.url || null,
    updated_at: new Date().toISOString()
  };

  let inserted = false;
  if (isNew) {
    const result = await supabaseClient.from("recipes").insert({
      ...payload,
      id: recipe.id,
      household_id: householdId,
      created_by: currentUser.id
    });
    if (result.error?.code === "23505") {
      inserted = false; // existe déjà : on bascule sur une mise à jour
    } else {
      checkSupabaseError(result, "Enregistrement de la recette");
      inserted = true;
    }
  }

  if (!inserted) {
    const result = await supabaseClient.from("recipes").update(payload)
      .eq("id", recipe.id).eq("household_id", householdId).select("id");
    const rows = checkSupabaseError(result, "Mise à jour de la recette");
    if (!rows || !rows.length) {
      throw new Error("Modification refusée ou recette introuvable (vérifie les règles RLS de la table recipes).");
    }
  }

  const deleteIngredients = await supabaseClient.from("recipe_ingredients")
    .delete().eq("recipe_id", recipe.id);
  checkSupabaseError(deleteIngredients, "Mise à jour des ingrédients");

  if (recipe.ingredients?.length) {
    const ingredientRows = recipe.ingredients.map((name, position) => ({
      recipe_id: recipe.id,
      ingredient_name: name,
      position
    }));
    const insertIngredients = await supabaseClient.from("recipe_ingredients").insert(ingredientRows);
    checkSupabaseError(insertIngredients, "Enregistrement des ingrédients");
  }

  // La version locale garde désormais l'URL, et non le gros contenu base64.
  save();
}

async function syncFavoriteToSupabase(recipe) {
  if (!supabaseClient || !currentUser) return;
  if (recipe.favorite) {
    const result = await supabaseClient.from("recipe_favorites").insert({
      recipe_id: recipe.id,
      user_id: currentUser.id
    });
    checkSupabaseError(result, "Enregistrement du favori", ["23505"]);
  } else {
    const result = await supabaseClient.from("recipe_favorites").delete()
      .eq("recipe_id", recipe.id).eq("user_id", currentUser.id);
    checkSupabaseError(result, "Suppression du favori");
  }
}

async function addNoteToSupabase(recipe, note) {
  if (!supabaseClient || !currentUser) return;
  const result = await supabaseClient.from("recipe_notes").insert({
    recipe_id: recipe.id,
    user_id: currentUser.id,
    note,
    rating: null
  });
  checkSupabaseError(result, "Enregistrement de la note");
}

async function deleteRecipeFromSupabase(recipeId) {
  if (!supabaseClient) return;
  const result = await supabaseClient.from("recipes").delete()
    .eq("id", recipeId).eq("household_id", householdId);
  checkSupabaseError(result, "Suppression de la recette");
}

// ---------- Planning et liste de courses COMMUNS ----------
async function refreshAll() {
  const recipesChanged = await refreshRecipes();
  const sharedChanged = await refreshShared();
  return recipesChanged || sharedChanged;
}

async function refreshShared() {
  if (pendingWrites > 0) return false;
  let shopRows;
  let planRows;
  try {
    const [shopResult, planResult] = await Promise.all([
      supabaseClient.from("shared_shopping_items").select("*").eq("household_id", householdId).order("created_at"),
      supabaseClient.from("shared_meal_plan").select("*").eq("household_id", householdId)
    ]);
    shopRows = checkSupabaseError(shopResult, "Lecture de la liste commune") || [];
    planRows = checkSupabaseError(planResult, "Lecture du planning commun") || [];
  } catch (error) {
    console.warn("Listes communes indisponibles :", error);
    return false;
  }
  if (pendingWrites > 0) return false;

  sharedReady = true;
  const nextShopping = shopRows.map(r => ({
    id: r.id,
    key: r.key,
    item: r.item,
    qty: r.qty === null || r.qty === undefined ? null : Number(r.qty),
    unit: r.unit || "",
    done: !!r.done
  }));
  const nextPlan = {};
  planRows.forEach(r => { if (r.recipe_id) nextPlan[r.day] = r.recipe_id; });

  const changed = JSON.stringify(nextShopping) !== JSON.stringify(sharedShopping)
    || JSON.stringify(nextPlan) !== JSON.stringify(sharedPlan);
  sharedShopping = nextShopping;
  sharedPlan = nextPlan;
  save();
  return changed;
}

async function pushSharedItem(x) {
  if (!supabaseClient || !householdId) return;
  const result = await supabaseClient.from("shared_shopping_items").upsert({
    id: x.id,
    household_id: householdId,
    key: x.key,
    item: x.item,
    qty: x.qty,
    unit: x.unit || null,
    done: !!x.done
  });
  checkSupabaseError(result, "Enregistrement de la liste commune");
}

async function deleteSharedItems(ids) {
  if (!supabaseClient || !householdId) return;
  const result = await supabaseClient.from("shared_shopping_items").delete()
    .in("id", ids).eq("household_id", householdId);
  checkSupabaseError(result, "Suppression dans la liste commune");
}

async function clearSharedShopping() {
  if (!supabaseClient || !householdId) return;
  const result = await supabaseClient.from("shared_shopping_items").delete().eq("household_id", householdId);
  checkSupabaseError(result, "Vidage de la liste commune");
}

async function pushSharedPlanDay(day, recipeId) {
  if (!supabaseClient || !householdId) return;
  let result;
  if (recipeId) {
    result = await supabaseClient.from("shared_meal_plan").upsert(
      { household_id: householdId, day, recipe_id: recipeId, updated_at: new Date().toISOString() },
      { onConflict: "household_id,day" }
    );
  } else {
    result = await supabaseClient.from("shared_meal_plan").delete()
      .eq("household_id", householdId).eq("day", day);
  }
  checkSupabaseError(result, "Enregistrement du planning commun");
}

async function clearSharedPlan() {
  if (!supabaseClient || !householdId) return;
  const result = await supabaseClient.from("shared_meal_plan").delete().eq("household_id", householdId);
  checkSupabaseError(result, "Vidage du planning commun");
}

// Pour lancer une opération d'écriture sans collision avec une actualisation.
function queueSync(task) {
  pendingWrites++;
  return runExclusive(task).catch(showSyncError).finally(() => { pendingWrites--; });
}

// ---------- Actualisation automatique entre les deux téléphones ----------
function scheduleRefresh(delay = 500) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(backgroundRefresh, delay);
}

async function backgroundRefresh() {
  if (!supabaseClient || !householdId) return;
  if (document.hidden) return;
  if (document.querySelector("dialog[open]")) return; // ne pas perturber une saisie en cours
  try {
    const changed = await runExclusive(refreshAll);
    if (changed) render();
  } catch (error) {
    console.error("Actualisation impossible :", error);
  }
}

function startLiveSync() {
  // Au retour sur l'appli, au retour du réseau, puis toutes les 30 secondes.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) scheduleRefresh(200); });
  window.addEventListener("online", () => scheduleRefresh(200));
  setInterval(backgroundRefresh, 30000);

  // Temps réel (nécessite que Realtime soit activé sur les tables ; sinon l'actualisation ci-dessus suffit).
  try {
    supabaseClient
      .channel("recettes-" + householdId)
      .on("postgres_changes", { event: "*", schema: "public", table: "recipes" }, () => scheduleRefresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "recipe_ingredients" }, () => scheduleRefresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "recipe_favorites" }, () => scheduleRefresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "shared_shopping_items" }, () => scheduleRefresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "shared_meal_plan" }, () => scheduleRefresh())
      .subscribe();
  } catch (error) {
    console.warn("Temps réel indisponible :", error);
  }
}
// =================== FIN SYNCHRONISATION SUPABASE DES RECETTES ===================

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

const SCOPE_LABELS = {
  plan: { personal: "Mon planning", shared: "Planning commun" },
  shop: { personal: "Ma liste", shared: "Liste commune" }
};

function setScope(kind, scope) {
  if (scope === "shared" && !sharedReady) {
    alert("La partie commune n'est pas disponible pour le moment (hors ligne, ou tables Supabase pas encore créées).");
    return;
  }
  scopes[kind] = scope;
  localStorage.setItem("nc_scopes", JSON.stringify(scopes));
  render();
}

function renderScopeSwitches() {
  if (!document.getElementById("scopeStyle")) {
    const style = document.createElement("style");
    style.id = "scopeStyle";
    style.textContent = ".scopeswitch{display:flex;gap:6px;margin:0 0 12px}"
      + ".scopeswitch button{flex:1;padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer}"
      + ".scopeswitch button.active{background:var(--accent,#2f7d5b);border-color:var(--accent,#2f7d5b);color:#fff}";
    document.head.appendChild(style);
  }

  ["plan", "shop"].forEach(kind => {
    let sw = document.getElementById(kind + "Scope");
    if (!sw) {
      const anchor = kind === "plan" ? $("#weekPlan") : $("#shoppingForm");
      sw = document.createElement("div");
      sw.id = kind + "Scope";
      sw.className = "scopeswitch";
      sw.innerHTML = ["personal", "shared"].map(sc =>
        `<button type="button" data-scope="${sc}">${SCOPE_LABELS[kind][sc]}</button>`).join("");
      sw.onclick = e => {
        const btn = e.target.closest("[data-scope]");
        if (btn) setScope(kind, btn.dataset.scope);
      };
      anchor.insertAdjacentElement("beforebegin", sw);
    }
    sw.querySelectorAll("button").forEach(btn => btn.classList.toggle("active", btn.dataset.scope === scopes[kind]));
  });
}

function renderPlan() {
  const p = currentPlan();
  $("#weekPlan").innerHTML = days.map(d => `
    <div class="planrow">
      <b>${d}</b>
      <select data-day="${d}">
        <option value="">Choisir une recette…</option>
        ${recipes.map(r => `
          <option value="${esc(r.id)}" ${p[d] === r.id ? "selected" : ""}>
            ${esc(r.name)}
          </option>
        `).join("")}
      </select>
      <button class="textbutton" data-planadd="${d}">+ Courses</button>
    </div>
  `).join("");
}

function renderShopping() {
  // Les lignes cochées descendent en fin de liste.
  const sorted = [...getShopList(scopes.shop)].sort((a, b) => Number(a.done) - Number(b.done));
  const emptyText = scopes.shop === "shared" ? "La liste commune est vide pour le moment." : "Ta liste est vide pour le moment.";

  $("#shoppingList").innerHTML = sorted.map(x => `
    <div class="shoprow ${x.done ? "done" : ""}">
      <input type="checkbox" data-shop="${esc(x.id)}" ${x.done ? "checked" : ""} style="width:auto">
      <span>${esc(formatItem(x))}</span>
      <button data-delshop="${esc(x.id)}">Supprimer</button>
    </div>
  `).join("") || `<p class="muted">${emptyText}</p>`;

  renderScopeSwitches();
}

function addIngredients(r, scope = scopes.shop) {
  r.ingredients.forEach(text => addShoppingEntry(scope, parseIngredient(text)));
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

      ${r.photo ? `<img class="detailhero" src="${r.photo}" alt="" style="display:block;width:100%;height:auto;max-height:170px;object-fit:cover;border-radius:12px;margin:8px 0">` : ""}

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
        <button class="primary" id="detailShopping">Ajouter aux courses (${scopes.shop === "shared" ? "liste commune" : "ma liste"})</button>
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
      queueSync(() => deleteRecipeFromSupabase(r.id));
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
      queueSync(() => addNoteToSupabase(r, v));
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
    rd.onload = () => {
      // Réduit la photo (800 px max) pour alléger le stockage et l'affichage.
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        photoData = canvas.toDataURL("image/jpeg", 0.8);
      };
      img.onerror = () => { photoData = rd.result; };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  }
};

// Enregistrer une recette
$("#recipeForm").onsubmit = e => {
  e.preventDefault();

  let previous = editing ? recipes.find(x => x.id === editing) : null;

  let r = {
    id: editing || crypto.randomUUID(),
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
  queueSync(() => syncRecipeToSupabase(r, !previous));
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
      queueSync(() => syncFavoriteToSupabase(r));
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

// Planning (personnel ou commun)
$("#weekPlan").onchange = e => {
  const day = e.target.dataset.day;
  if (!day) return;
  const value = e.target.value;

  if (scopes.plan === "shared") {
    if (value) sharedPlan[day] = value; else delete sharedPlan[day];
    save();
    queueSync(() => pushSharedPlanDay(day, value));
  } else {
    plan[day] = value;
    save();
  }
};

$("#weekPlan").onclick = e => {
  let b = e.target.closest("[data-planadd]");

  if (b) {
    let r = recipes.find(x => x.id === currentPlan()[b.dataset.planadd]);
    if (r) addIngredients(r, scopes.plan);
  }
};

$("#clearPlan").onclick = () => {
  if (scopes.plan === "shared") {
    if (!confirm("Vider le planning commun pour vous deux ?")) return;
    sharedPlan = {};
    save();
    queueSync(clearSharedPlan);
  } else {
    plan = {};
    save();
  }
  renderPlan();
};

// Liste de courses (personnelle ou commune)
$("#shoppingForm").onsubmit = e => {
  e.preventDefault();

  let v = $("#shoppingInput").value.trim();

  if (v) {
    addShoppingEntry(scopes.shop, parseIngredient(v));
    $("#shoppingInput").value = "";
    save();
    renderShopping();
  }
};

$("#shoppingList").onclick = e => {
  let d = e.target.closest("[data-delshop]");

  if (d) {
    const list = getShopList(scopes.shop);
    const i = list.findIndex(x => x.id === d.dataset.delshop);

    if (i >= 0) {
      const [removed] = list.splice(i, 1);
      save();
      if (scopes.shop === "shared") queueSync(() => deleteSharedItems([removed.id]));
      renderShopping();
    }
  }
};

$("#shoppingList").onchange = e => {
  if (e.target.dataset.shop !== undefined) {
    const x = getShopList(scopes.shop).find(i => i.id === e.target.dataset.shop);

    if (x) {
      x.done = e.target.checked;
      save();
      if (scopes.shop === "shared") queueSync(() => pushSharedItem(x));
      renderShopping();
    }
  }
};

$("#clearShopping").onclick = () => {
  if (scopes.shop === "shared") {
    if (!confirm("Vider la liste commune pour vous deux ?")) return;
    sharedShopping = [];
    save();
    queueSync(clearSharedShopping);
  } else {
    shopping = [];
    save();
  }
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
      shopping = (d.shopping || []).map(normalizeShopItem);
      plan = d.plan || {};

      save();
      render();

      alert("Sauvegarde importée.");
      scheduleRefresh(200); // envoie à Supabase les recettes importées qui n'y sont pas encore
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
initializeApp();
