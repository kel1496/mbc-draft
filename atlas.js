const $ = (s) => document.querySelector(s),
	$$ = (s) => [...document.querySelectorAll(s)];
const glyphs = {
	search: "M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
	x: "M6 6l12 12M6 18 18 6",
	back: "m14 5-7 7 7 7",
	next: "m10 5 7 7-7 7",
	star: "m12 2.5 3 6.1 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1z",
	sliders:
		"M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
	sort: "M5 4v16m-3-3 3 3 3-3m3-12h11m-11 6h8m-8 6h4",
	cards: "M6 3h12v17H6zM5 7 1 9l4 10m14-12 4 2-4 10M12 8l2 3-2 3-2-3z",
	crown: "M4 17 2 6l6 5 4-8 4 8 6-5-2 11zM5 21h14",
	book: "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
	euro: "M19 6a8 8 0 1 0 0 12M3 10h13M3 14h12",
	chart: "M4 3v18h17M9 16v-6m5 6V4m5 12V8",
	out: "M8 16 21 3m-9 0h9v9m-3 3v6H3V6h6",
	flip: "M3 11a9 9 0 0 1 16-5l2 2m0-5v5h-5m5 5a9 9 0 0 1-16 5l-2-2m0 5v-5h5",
};
const svg = (n) =>
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[n]}"/></svg>`;
for (const i of $$("i[data-icon]")) i.innerHTML = svg(i.dataset.icon);
const esc = (v) =>
	String(v ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
const href = (v) => (/^https:\/\//.test(v) ? esc(v) : "");
const plain = (v) =>
	String(v ?? "")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/['’.,-]/g, "")
		.trim();
const amount = new Intl.NumberFormat("es-ES", {
	style: "currency",
	currency: "EUR",
});
const cash = (n) => (Number.isFinite(n) ? amount.format(n) : "—");
const grade = (n) =>
	Number.isFinite(n) ? n.toFixed(1).replace(".", ",") : "—";
const rank = (n) =>
	n >= 9 ? "topscore" : n >= 8 ? "high" : n >= 5 ? "base" : "";
const colors = {
	W: "Blanco",
	U: "Azul",
	B: "Negro",
	R: "Rojo",
	G: "Verde",
	C: "Incoloro",
	M: "Multicolor",
};
const slots = {
	...colors,
	new: "Comandante nuevo",
	reprint: "Comandante reimpreso",
	future: "Future Sight",
	playtest: "Playtest",
	acorn: "Acorn",
	wildcard: "Reimpresión libre",
};
const rarity = {
	common: "Común",
	uncommon: "Infrecuente",
	rare: "Rara",
	mythic: "Mítica",
	special: "Especial",
	bonus: "Extra",
};
const types = {
	Creature: "Criatura",
	Artifact: "Artefacto",
	Instant: "Instantáneo",
	Sorcery: "Conjuro",
	Enchantment: "Encantamiento",
	Land: "Tierra",
	Planeswalker: "Planeswalker",
	Battle: "Batalla",
	Equipment: "Equipo",
	Legendary: "Legendaria",
	Aura: "Aura",
};
const query = $("#query"),
	list = $("#list"),
	preview = $("#preview"),
	form = $("#choices"),
	sort = $("#sort"),
	detail = $("#detail"),
	mobile = matchMedia("(max-width:900px)");
const selected = new Set();
let saved = new Set();
try {
	saved = new Set(JSON.parse(localStorage.getItem("mbc-saved") || "[]"));
} catch {
	/* almacenamiento bloqueado */
}
let cards = [],
	rows = [],
	byId = new Map(),
	prices = {},
	ratings = {},
	filters = {},
	active = null,
	mode = "all",
	page = 0,
	automatic = true,
	hasScores = false,
	hasPrices = false,
	priceDate = "",
	timer,
	face = 0;
const score = (c) => ratings[c.id] ?? {};
const market = (c) => prices[c.id] ?? {};
const moneyMode = () => !hasScores || mode === "prices";
function quote(c, key = sort.value) {
	const p = market(c);
	if (key === "normal") return { value: p.trend, source: "" };
	if (key === "low") return { value: p.low, source: "" };
	if (key === "foil" || (c.finishes?.length === 1 && c.finishes[0] === "foil"))
		return { value: p.foil, source: "F" };
	if (p.trend != null) return { value: p.trend, source: "" };
	if (p.foil != null) return { value: p.foil, source: "F" };
	return { value: null, source: "" };
}
const priceHTML = (c) => {
	const { value, source } = quote(c);
	return `<span class="eur">${value != null && source ? "<small>F </small>" : ""}${cash(value)}</span>`;
};
const pip = (k) => `<span class="pip ${k}" title="${colors[k]}">${k}</span>`;
const ids = (c) =>
	`<span class="idset">${(c.color_identity.length ? Object.keys(colors).filter((x) => c.color_identity.includes(x)) : ["C"]).map(pip).join("")}</span>`;
$("#colors").innerHTML = Object.entries(colors)
	.map(
		([k, title]) =>
			`<button type="button" data-color="${k}" aria-label="${title}" aria-pressed="false" title="${title}">${pip(k)}</button>`,
	)
	.join("");
function addOptions(key, entries) {
	const field = form.elements[key],
		old = field.value;
	field.length = 1;
	for (const [k, v] of entries) field.add(new Option(v, k));
	field.value = old;
}
function unique(items) {
	return [...new Set(items)]
		.sort((a, b) => a.localeCompare(b, "es"))
		.map((v) => [v, v]);
}
addOptions("type", Object.entries(types));
addOptions(
	"mv",
	Array.from({ length: 9 }, (_, i) => [i, i === 8 ? "8 o más" : i]),
);
function filterSetup() {
	addOptions(
		"role",
		unique(Object.values(ratings).flatMap((r) => r.roles || [])),
	);
	addOptions(
		"archetype",
		unique(
			Object.values(ratings).flatMap((r) => Object.keys(r.archetypes || {})),
		),
	);
	addOptions(
		"slot",
		unique(cards.flatMap((c) => c.slots)).map(([k]) => [k, slots[k] || k]),
	);
	for (const k of ["role", "archetype", "grade"])
		form.elements[k].disabled = !hasScores;
	form.elements.min.disabled = !hasPrices;
	for (const opt of sort.options) {
		if (["price", "foil", "low", "normal"].includes(opt.value))
			opt.disabled = !hasPrices;
		if (["overall", "early", "commander"].includes(opt.value))
			opt.disabled = !hasScores;
	}
	if (automatic)
		sort.value = !moneyMode()
			? mode === "cmd"
				? "commander"
				: "overall"
			: hasPrices
				? "price"
				: "alpha";
}
function colorMatch(c) {
	if (!selected.size) return true;
	const id = c.color_identity;
	const check = (k) =>
		k === "C" ? id.length === 0 : k === "M" ? id.length > 1 : id.includes(k);
	const sel = [...selected],
		specific = sel.filter((k) => k !== "C" && k !== "M");
	if (filters.match === "all") return sel.every(check);
	if (filters.match === "legal")
		return (
			id.every((k) => selected.has(k)) || (selected.has("M") && id.length > 1)
		);
	if (filters.match === "exact")
		return (
			sel.every(check) &&
			(specific.length ? id.length === specific.length : true)
		);
	return sel.some(check);
}
function fits(c) {
	const f = filters,
		s = score(c);
	return (
		(mode !== "cmd" || c.commander) &&
		(mode !== "saved" || saved.has(c.id)) &&
		colorMatch(c) &&
		(!f.slot || c.slots.includes(f.slot)) &&
		(!f.type || c.type_line.includes(f.type)) &&
		(!f.role || s.roles?.includes(f.role)) &&
		(!f.archetype || s.archetypes?.[f.archetype] != null) &&
		(!f.partner || c.partner) &&
		(!f.rule || /rulebreaker/i.test(c.oracle_text)) &&
		(!f.mv || Math.min(c.cmc, 8) === Number(f.mv)) &&
		(!f.grade || s.overall >= Number(f.grade)) &&
		(!f.min || (quote(c).value ?? -1) >= Number(f.min))
	);
}
function metric(c) {
	const key = sort.value;
	if (key === "alpha") return 0;
	if (key === "cmc") return -c.cmc;
	if (key === "normal") return market(c).trend ?? -1;
	if (key === "low") return market(c).low ?? -1;
	if (key === "price" || key === "foil") return quote(c).value ?? -1;
	return score(c)[key] ?? -1;
}
function matches(c, term, parts) {
	if (!term || c.searchName === term) return 4;
	if (term.startsWith("#")) return c.number === term.slice(1) ? 4 : 0;
	if (c.searchName.startsWith(term)) return 3;
	if (parts.every((w) => c.searchName.includes(w))) return 2;
	return parts.every((w) => c.searchAll.includes(w)) ? 1 : 0;
}
function render(fromUser = true) {
	$("#moneyDate").hidden = !moneyMode() || !hasPrices;
	$("#moneyDate").textContent =
		`Cardmarket · ${priceDate} · El mínimo puede incluir foil.`;
	const term = plain(query.value),
		parts = term.split(/\s+/);
	$("#clear").hidden = !query.value;
	$("#savedCount").textContent = saved.size || "";
	for (const b of $$("[data-mode]"))
		b.setAttribute("aria-pressed", mode === b.dataset.mode);
	for (const b of $$("[data-color]"))
		b.setAttribute("aria-pressed", selected.has(b.dataset.color));
	const keys = Object.keys(filters).filter(
		(k) => filters[k] && !(k === "match" && filters[k] === "any"),
	);
	$("#filterCount").textContent = keys.length || "";
	$("#chips").hidden = !keys.length;
	$("#chips").innerHTML = keys
		.map((k) => {
			const field = form.elements[k];
			const label =
				field.type === "checkbox"
					? field.parentNode.textContent
					: (["grade", "mv"].includes(k)
							? k === "grade"
								? "Nota "
								: "Maná "
							: "") + field.selectedOptions[0].text;
			return `<button type="button" data-remove="${esc(k)}">${esc(label)}${svg("x")}</button>`;
		})
		.join("");
	$("#reset").hidden = !(term || selected.size || keys.length);
	rows = cards.filter((c) => {
		if (!fits(c)) return false;
		c.relevance = matches(c, term, parts);
		c.metric = metric(c);
		return c.relevance > 0;
	});
	rows.sort(
		(a, b) =>
			b.relevance - a.relevance ||
			b.metric - a.metric ||
			a.searchName.localeCompare(b.searchName),
	);
	$("#count").textContent =
		`${rows.length.toLocaleString("es-ES")} ${rows.length === 1 ? "carta" : "cartas"}`;
	const isCmd =
		(mode === "cmd" && sort.value !== "early") || sort.value === "commander";
	const heads = $$("[data-sort]");
	const specs = !moneyMode()
		? [
				["overall", "Draft"],
				isCmd ? ["commander", "Mando"] : ["early", "Pick"],
				sort.value === "foil"
					? ["foil", "Foil"]
					: sort.value === "low"
						? ["low", "Mínimo"]
						: sort.value === "normal"
							? ["normal", "Normal"]
							: ["price", "Precio"],
			]
		: [
				["normal", "Normal"],
				["foil", "Foil"],
				["low", "Mínimo"],
			];
	for (const [i, b] of heads.entries()) {
		const [key, title] = specs[i];
		b.dataset.sort = key;
		b.textContent = title;
		b.setAttribute("aria-pressed", key === sort.value);
		b.disabled = !hasPrices && ["price", "foil", "low", "normal"].includes(key);
	}
	$("#heads").classList.toggle("money", moneyMode());
	$("#zero").hidden = rows.length > 0;
	$("#zero p").textContent =
		mode === "saved" && !saved.size
			? "Marca una estrella para guardar una carta en este dispositivo."
			: "Ninguna carta coincide con estos filtros.";
	if (fromUser || !rows.includes(active)) active = rows[0];
	list.replaceChildren();
	page = 0;
	more();
	showCard(active);
	if (fromUser && $(".tools").getBoundingClientRect().top <= 1)
		window.scrollTo(0, Math.max(0, $(".library").offsetTop - 8));
}
function saveBtn(c) {
	return `<button type="button" class="icon save" data-save="${esc(c.id)}" aria-pressed="${saved.has(c.id)}" aria-label="Guardar ${esc(c.name)}">${svg("star")}</button>`;
}
function row(c) {
	const s = score(c),
		p = market(c),
		value =
			(mode === "cmd" && sort.value !== "early") || sort.value === "commander"
				? s.commander
				: s.early;
	const pic = c.image_uris?.art_crop || c.image_uris?.art;
	return `<div class="row${c === active ? " active" : ""}"><button type="button" class="rowmain${moneyMode() ? " money" : ""}" data-id="${esc(c.id)}">
 <span class="about"><span class="thumb">${pic ? `<img loading="lazy" decoding="async" alt="" src="${href(pic)}">` : ""}</span><span class="name"><strong>${esc(c.name)}</strong>
 <span class="sub">${ids(c)}${c.commander ? svg("crown") : ""}<span>${esc(s.roles?.[0] || c.type_line.split(" — ")[0].replace("Legendary ", ""))}</span></span></span></span>
 ${
		!moneyMode()
			? `<span class="mark ${rank(s.overall)}">${grade(s.overall)}</span><span class="mark ${rank(value)}">${grade(value)}</span>${priceHTML(c)}`
			: `<span class="eur">${cash(p.trend)}</span><span class="eur">${cash(p.foil)}</span><span class="eur">${cash(p.low)}</span>`
 }
 </button>${saveBtn(c)}</div>`;
}
function more() {
	list.insertAdjacentHTML(
		"beforeend",
		rows
			.slice(page, page + 40)
			.map(row)
			.join(""),
	);
	page += 40;
	$("#morebox").hidden = page >= rows.length;
}
function pair(label, value) {
	return `<div class="duo"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
}
function paragraph(label, value) {
	return value?.length
		? `<p><b>${label}</b> ${esc(Array.isArray(value) ? value.join(" · ") : value)}</p>`
		: "";
}
function external(url, label) {
	return href(url)
		? `<a href="${href(url)}" target="_blank" rel="noopener noreferrer">${label}${svg("out")}</a>`
		: "";
}
function stat(label, value) {
	return `<div>${label}<strong class="mark ${rank(value)}">${grade(value)}</strong></div>`;
}
let lookup;
function getLookup() {
	if (!lookup) {
		lookup = json("estudio/lookup.json").catch((error) => {
			lookup = null;
			throw error;
		});
	}
	return lookup;
}
function percent(x) {
	if (x === 0) return "0 %";
	if (x < 0.00001) return "<0,001 %";
	return `${(x * 100).toLocaleString("es-ES", { maximumFractionDigits: x < 0.001 ? 3 : 2 })} %`;
}
function accessView(c, data) {
	const [one, three, table, given, seen, taken] = data.access[c.id];
	const estimate = (k) => `${percent(k / data.n)} (${k})`;
	const n = data.n.toLocaleString("es-ES");
	return `<p><b>Aperturas estimadas por slot</b></p>
 ${pair("En un sobre", percent(one))}${pair("En mis tres sobres", percent(three))}${pair("En los 24 de la mesa", percent(table))}
 <p>Al menos una copia. El modelo supone sobres independientes. La colación real puede variar.</p>
 <p><b>Asiento adaptable en ${n} drafts simulados</b></p>
 ${pair("Me la pasan", estimate(given))}${pair("Puedo elegirla", estimate(seen))}${pair("La elijo", estimate(taken))}
 <p>«Me la pasan» solo cuenta sobres ajenos antes de la vuelta. «Puedo elegirla» también incluye las que abro. Cada cifra cuenta drafts con al menos un caso. Los eventos se solapan.</p>
 ${Math.min(given, seen, taken) < 30 ? '<p class="caution">Hay pocos casos en alguna estimación. Un cero observado no implica que sea imposible.</p>' : ""}`;
}
function partnerView(root, c, data) {
	const idx = data.cmd.indexOf(c.id);
	const choices = data.pairs
		.filter(([a, b]) => a === idx || b === idx)
		.map(([a, b, identity, power, p24, p3, kind, reviewed, plan]) => ({
			other: byId.get(data.cmd[a === idx ? b : a]),
			identity,
			power,
			p24,
			p3,
			kind,
			reviewed,
			plan,
			duplicate: a === b,
		}));
	if (!choices.length) {
		root.innerHTML =
			"<p>Este comandante va solo. No hay parejas compatibles en el catálogo de MBC.</p>";
		return;
	}
	const ambiguous = choices.some((p) => p.kind === 2);
	root.innerHTML = `<p>${choices[0].kind === 1 ? "Partner with solo admite la pareja indicada." : "Primero la nota de la pareja. En caso de empate, priorizamos la más probable en la mesa."}</p>
 <p>Las frecuencias estiman que las dos cartas aparezcan entre los 24 sobres de la mesa o en tus tres sobres. Otros jugadores pueden elegirlas.</p>
 ${ambiguous ? '<p class="caution">Las parejas marcadas Background usan el partner genérico de MBC en lugar de Choose a Background. Confirma la interpretación con la mesa o el juez.</p><label class="check"><input type="checkbox" class="strict">Excluir casos Background</label>' : ""}
 <label class="findpartner">Buscar pareja para ${esc(c.name)}<input type="search" autocomplete="off" placeholder="Nombre del otro comandante"></label>
 <div class="matches" aria-live="polite"></div><button type="button" class="morepairs">Ver más parejas</button>`;
	const box = root.querySelector(".matches"),
		field = root.querySelector("input[type=search]"),
		strict = root.querySelector(".strict"),
		next = root.querySelector(".morepairs");
	let limit = 3;
	function results() {
		const term = plain(field.value);
		const matches = choices.filter((x) =>
			term.split(/\s+/).every((w) => x.other.searchName.includes(w)),
		);
		const found = matches.filter((x) => !strict?.checked || x.kind !== 2);
		next.hidden = found.length <= limit;
		if (!found.length) {
			const known = cards.find((x) => x.searchName === term);
			const message = matches.length
				? "Solo hay parejas con Background para esta búsqueda."
				: known
					? `${esc(known.name)} no puede compartir la zona de mando con ${esc(c.name)} en este modelo.`
					: "Sin parejas con ese nombre. Prueba solo el nombre de pila.";
			box.innerHTML = `<p>${message}</p>`;
			return;
		}
		box.innerHTML = `<p>${found.length} ${found.length === 1 ? "pareja compatible" : "parejas compatibles"}</p>${found
			.slice(0, limit)
			.map(
				(x, i) => `
     <section class="candidate">
       <div class="duo"><strong>${esc(x.other.name)}${x.duplicate ? " ×2" : ""}</strong><b class="mark ${rank(x.power)}">${grade(x.power)} / 10</b></div>
       <div class="tags">${!i && !term ? '<span class="gold">Mejor nota</span>' : ""}<span>${esc(x.identity)}</span><span>${["Partner", "Partner with", "Background · consultar"][x.kind]}</span>${x.duplicate ? "<span>Dos copias físicas</span>" : ""}</div>
       <p>Mesa <b>${percent(x.p24)}</b> · Mis tres sobres <b>${percent(x.p3)}</b></p>
       <p>${esc(data.plans[x.plan])}</p>
       <small>${x.reviewed ? "Con revisión individual" : "Estimación por roles y curva"}</small>
     </section>`,
			)
			.join("")}`;
	}
	field.oninput = () => {
		limit = 3;
		results();
	};
	if (strict) strict.onchange = field.oninput;
	next.onclick = () => {
		limit += 8;
		results();
	};
	results();
}
function bindReports(c) {
	for (const panel of preview.querySelectorAll("[data-lookup]")) {
		const body = panel.querySelector("div");
		panel.ontoggle = async () => {
			if (!panel.open || body.dataset.ready) return;
			body.textContent = "Cargando…";
			try {
				const data = await getLookup();
				if (!panel.isConnected) return;
				if (panel.dataset.lookup === "access")
					body.innerHTML = accessView(c, data);
				else partnerView(body, c, data);
				body.dataset.ready = "true";
			} catch {
				body.textContent =
					"No se pudo cargar el estudio. Cierra y abre esta sección para reintentar.";
			}
		};
	}
}
function showCard(c) {
	active = c;
	face = 0;
	preview.hidden = !c || (mobile.matches && !detail.open);
	if (preview.hidden) {
		preview.replaceChildren();
		return;
	}
	const s = score(c),
		p = market(c),
		pic = c.image_uris?.normal,
		faces = c.card_faces?.filter((f) => f.image_uris?.normal) || [];
	const idx = rows.indexOf(c);
	$("#prev").disabled = idx <= 0;
	$("#next").disabled = idx < 0 || idx === rows.length - 1;
	preview.innerHTML = `<div class="hero">
 ${pic ? `<button class="cardpic" type="button" aria-label="Ampliar carta"><img src="${href(pic)}" alt="${esc(c.name)}"></button>` : ""}
 ${faces.length > 1 ? `<button class="icon flip" type="button" aria-label="Girar carta">${svg("flip")}</button>` : ""}
 </div>
 <div class="titlebar"><h2>${esc(c.name)}</h2>${saveBtn(c)}</div>
 <p class="meta">${esc(c.type_line)} ${esc(c.mana_cost)} ${c.power != null ? esc(`${c.power}/${c.toughness}`) : ""}</p>
 <div class="grades">
 ${s.overall != null ? stat("Draft", s.overall) + stat("Primer pick", s.early) + (c.commander ? stat("Mando", s.commander) : "") : ""}
 ${hasPrices ? `<div>${sort.value === "low" ? "Mínimo" : quote(c).source ? "Trend foil" : "Trend"}<strong class="cash">${cash(quote(c).value)}</strong></div>` : ""}
 </div>
 <div class="tags">${c.commander ? '<span class="gold">Comandante</span>' : ""}${c.partner ? '<span class="gold">Partner</span>' : ""}${(s.roles || []).map((r) => `<span>${esc(r)}</span>`).join("")}</div>
 ${s.why ? `<p class="why">${esc(s.why)}</p>` : ""}
 ${c.commander ? '<details data-lookup="partners"><summary>Parejas de comandantes</summary><div></div></details>' : ""}
 <details data-lookup="access"><summary>Probabilidad de verla y elegirla</summary><div></div></details>
 ${
		s.overall != null
			? `<details open><summary>Cuándo elegirla</summary>${paragraph("A favor", s.strength)}${paragraph("En contra", s.weakness)}${paragraph("Sube", s.up)}${paragraph("Baja", s.down)}<p>Tier ${esc(s.tier)} · Confianza ${esc(s.confidence)}</p></details>
 <details><summary>Sinergias y arquetipos</summary><p>Cruces por función e identidad. Revisa las condiciones antes de buscar una pareja. «+ color» requiere otro comandante o un emblema válido.</p>${paragraph("Afinidades estimadas", s.synergies)}${paragraph("Comandantes compatibles", s.commanders)}${Object.entries(
		s.archetypes || {},
 )
		.sort((a, b) => b[1] - a[1])
		.map(([k, v]) => pair(k, grade(v)))
		.join("")}</details>`
			: ""
 }
 <div class="links">${external(p.url, "Cardmarket")}${external(c.scryfall_uri, "Scryfall")}</div>
 <details open><summary>Cardmarket · ${esc(priceDate || "Sin datos")}</summary>
 ${pair("Tendencia normal", cash(p.trend))}${pair("Tendencia foil", cash(p.foil))}${pair("Media 7 días", cash(p.avg7))}${pair("Media foil 7 días", cash(p.foilAvg7))}${pair("Mínimo listado", cash(p.low))}${pair("Mínimo foil", cash(p.foilLow))}
 <p>El mínimo puede incluir foil. ${["plst", "mb2"].includes(c.set) ? "Este producto puede agrupar otras ediciones. " : ""}${p.cardmarket_id ? `Producto #${esc(p.cardmarket_id)}` : "Sin producto confirmado."}</p>${c.match === "crosswalk" ? `<p class="caution">El código original de Wizards (${esc(c.official_set)}) difiere de esta referencia. Comprueba imagen y sello antes de usar el precio.</p>` : ""}</details>
 <details open><summary>Texto y edición</summary>
 ${paragraph("Identidad", c.color_identity.map((k) => colors[k]).join(", ") || "Incolora")}${paragraph(
		"Slot",
		c.slots.map((k) => slots[k] || k),
 )}
 <p>${esc(c.oracle_text)}</p>
 <p>${esc(c.set.toUpperCase())} #${esc(c.collector_number)} · ${esc(rarity[c.rarity] || c.rarity)}${c.artist ? ` · ${esc(c.artist)}` : ""}</p></details>`;
	if (pic)
		$(".cardpic").onclick = () => {
			$("#zoom button").innerHTML = $(".cardpic").innerHTML;
			$("#zoom").showModal();
		};
	if (faces.length > 1)
		$(".flip").onclick = () => {
			face = (face + 1) % faces.length;
			$(".cardpic img").src = faces[face].image_uris.normal;
		};
	bindReports(c);
	$("#rail").scrollTop = detail.scrollTop = 0;
}
function openCard(c) {
	if (!c) return;
	if (mobile.matches && !detail.open) {
		$("#mount").append(preview);
		detail.showModal();
	}
	for (const el of $$(".row.active")) el.classList.remove("active");
	const n = rows.indexOf(c);
	if (n >= page) more();
	list.children[n]?.classList.add("active");
	showCard(c);
}
function changeMode(value) {
	mode = value;
	automatic = true;
	sort.value = moneyMode()
		? hasPrices
			? "price"
			: "alpha"
		: mode === "cmd"
			? "commander"
			: "overall";
	render();
}
function reset() {
	form.reset();
	query.value = "";
	selected.clear();
	filters = {};
	render();
}
function loadForm() {
	form.reset();
	for (const [k, v] of Object.entries(filters)) {
		if (form.elements[k].type === "checkbox") form.elements[k].checked = true;
		else form.elements[k].value = v;
	}
}
document.addEventListener("click", (e) => {
	const button = e.target.closest("button");
	if (!button) {
		if (
			e.target instanceof HTMLDialogElement &&
			e.target === document.elementFromPoint(e.clientX, e.clientY)
		) {
			const b = e.target.getBoundingClientRect();
			if (
				e.clientX < b.left ||
				e.clientX > b.right ||
				e.clientY < b.top ||
				e.clientY > b.bottom
			)
				e.target.close();
		}
		return;
	}
	const d = button.dataset;
	if (d.open) {
		if (d.open === "advanced") loadForm();
		document.getElementById(d.open).showModal();
	}
	if ("close" in d) button.closest("dialog").close();
	if (d.color) {
		if (selected.has(d.color)) selected.delete(d.color);
		else selected.add(d.color);
		render();
	}
	if (d.mode) changeMode(d.mode);
	if (d.id) openCard(byId.get(d.id));
	if (d.sort) {
		sort.value = d.sort;
		automatic = false;
		render();
	}
	if (d.remove) {
		delete filters[d.remove];
		loadForm();
		render();
	}
	if (d.save) {
		if (saved.has(d.save)) saved.delete(d.save);
		else saved.add(d.save);
		try {
			localStorage.setItem("mbc-saved", JSON.stringify([...saved]));
		} catch {
			$("#status").hidden = false;
			$("#status").textContent =
				"El navegador solo permite guardar cartas durante esta sesión.";
		}
		for (const b of $$("[data-save]"))
			if (b.dataset.save === d.save)
				b.setAttribute("aria-pressed", saved.has(d.save));
		$("#savedCount").textContent = saved.size || "";
		if (mode === "saved" && !detail.open) render(false);
	}
});
form.onsubmit = (e) => {
	e.preventDefault();
	filters = Object.fromEntries(new FormData(form));
	$("#advanced").close();
	render();
};
$("#advanced").onclose = loadForm;
$("#prev").onclick = () => openCard(rows[rows.indexOf(active) - 1]);
$("#next").onclick = () => openCard(rows[rows.indexOf(active) + 1]);
detail.onclose = () => {
	$("#rail").append(preview);
	if (mode === "saved") render(false);
	else showCard(active);
};
mobile.onchange = () => {
	if (detail.open) detail.close();
	else showCard(active);
};
$("#clear").onclick = () => {
	query.value = "";
	query.focus();
	render();
};
$("#restart").onclick = () => {
	mode = "all";
	reset();
};
$("#reset").onclick = reset;
$("#more").onclick = more;
sort.onchange = () => {
	automatic = false;
	if (
		mode === "prices" &&
		["overall", "early", "commander"].includes(sort.value)
	)
		mode = "all";
	render();
};
query.oninput = () => {
	clearTimeout(timer);
	timer = setTimeout(() => render(), 75);
};
query.onkeydown = (e) => {
	if (e.key === "Enter") {
		clearTimeout(timer);
		render();
		query.blur();
		openCard(rows[0]);
	} else if (e.key === "Escape") $("#clear").click();
};
document.addEventListener("keydown", (e) => {
	if (
		e.key === "/" &&
		!e.metaKey &&
		!e.ctrlKey &&
		!$("dialog[open]") &&
		e.target !== query
	) {
		e.preventDefault();
		query.focus();
		query.select();
	}
});
document.addEventListener(
	"error",
	(e) => {
		if (e.target.tagName === "IMG") {
			e.target.hidden = true;
			if (e.target.closest(".cardpic")) {
				e.target.closest(".hero").hidden = true;
			}
		}
	},
	true,
);
async function json(url) {
	const r = await fetch(url, { cache: "no-cache" });
	if (!r.ok) throw Error(r.status);
	return r.json();
}
async function start() {
	const priceLoad = json("prices.json").catch(() => null),
		ratingLoad = json("ratings.json").catch(() => null);
	fetch("estudio/index.html", { method: "HEAD" })
		.then((r) => ($("#report").hidden = !r.ok))
		.catch(() => {});
	try {
		cards = await json("cards.json");
		for (const c of cards) {
			c.searchName = plain(c.name);
			c.number = plain(c.collector_number);
			c.searchAll = plain(
				[
					c.name,
					c.official_name,
					c.type_line,
					c.oracle_text,
					c.mana_cost,
					c.number,
				].join(" "),
			);
		}
		byId = new Map(cards.map((c) => [c.id, c]));
	} catch {
		$("#count").textContent = "Sin catálogo";
		$("#status").hidden = false;
		$("#status").textContent =
			"No se han podido leer las cartas. Revisa la conexión y recarga la página.";
		return;
	}
	function update() {
		hasScores = Object.keys(ratings).length > 0;
		hasPrices = Object.keys(prices).length > 0;
		filterSetup();
		const nScore = cards.filter((c) =>
			Number.isFinite(score(c).overall),
		).length;
		const nPrice = cards.filter((c) => quote(c, "price").value != null).length;
		const nLow = cards.filter(
			(c) =>
				quote(c, "price").value != null ||
				market(c).low != null ||
				market(c).foilLow != null,
		).length;
		$("#status").textContent = [
			nScore < cards.length
				? nScore
					? `Notas disponibles para ${nScore} de ${cards.length} cartas.`
					: "Notas en preparación."
				: "",
			!hasPrices ? "Precios sin cargar." : "",
		].join(" ");
		$("#status").hidden = !$("#status").textContent.trim();
		$("[data-mode=prices]").hidden = !hasScores || !hasPrices;
		$("#coverage").innerHTML =
			`<p>${cards.length} impresiones · ${new Set(cards.map((c) => c.name)).size} nombres · ${nScore} valoraciones de draft.</p><p>${nPrice} con tendencia. ${nLow} con tendencia o mínimo. Las fichas de PLST y MB2 pueden agrupar impresiones de otros productos.</p><p>${esc(priceDate)} ${external("https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json", "Guía de precios")} · ${external("https://scryfall.com/", "Scryfall")}</p>`;
		render(!detail.open && automatic);
	}
	update();
	priceLoad.then((data) => {
		if (!data) return;
		prices = data.prices;
		priceDate = new Date(data.date).toLocaleDateString("es-ES", {
			timeZone: "Europe/Madrid",
			dateStyle: "medium",
		});
		update();
	});
	ratingLoad.then((data) => {
		if (!data) return;
		ratings = data;
		for (const c of cards)
			c.searchAll += ` ${plain([...(score(c).roles || []), ...Object.keys(score(c).archetypes || {})].join(" "))}`;
		update();
	});
}
start();
