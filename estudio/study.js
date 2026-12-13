const current = document.querySelector("nav [aria-current]");
if (current && innerWidth <= 800)
	current.parentElement.scrollLeft = current.offsetLeft - 30;
const chart = document.querySelector("#compare");
if (chart) {
	const palette = {
		W: "#ffefca",
		U: "#8ecdfa",
		B: "#ccb7d6",
		R: "#ffa488",
		G: "#99d7ad",
	};
	const fmt = (n, d = 2) => n.toFixed(d).replace(".", ",");
	const data = JSON.parse(document.getElementById("series").textContent);
	chart.innerHTML =
		'<div class="chartSelect"><button type="button">Mesa mixta</button><button type="button">7 adaptativos</button></div><div class="chartrow labels"><span>Pareja</span><span>6,50 – 6,80</span><span>Nota</span><span>≥36</span></div><div class="bars" aria-live="polite"></div><p class="context"></p>';
	const btns = [...chart.querySelectorAll("button")];
	function draw(i) {
		btns.forEach((b, k) => {
			b.setAttribute("aria-pressed", String(i === k));
		});
		chart.querySelector(".bars").innerHTML = data[i]
			.map(
				([g, k, v, f]) =>
					`<div class="chartrow"><span class="name"><span>${[...k].map((c) => `<i style="background:${palette[c]}"></i>`).join(" ")}</span><b>${g}</b></span><div class="track"><span style="width:${Math.max(0, Math.min(100, ((v - 6.5) / 0.3) * 100))}%"></span></div><span>${fmt(v)}</span><span>${fmt(f * 100, 1)} %</span></div>`,
			)
			.join("");
		chart.querySelector(".context").textContent =
			`${i ? "1.536 mesas por pareja con rivales adaptativos." : "9.216 mesas por pareja con perfiles mixtos."} Barras desde 6,50 para mostrar las diferencias. Orden por nota sin redondear.`;
	}
	btns.forEach((b, i) => {
		b.onclick = () => draw(i);
	});
	draw(0);
}
