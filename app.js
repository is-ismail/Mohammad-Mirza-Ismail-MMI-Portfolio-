(() => {
 const data=window.PORTFOLIO_DATA||{projects:[]}, grid=document.querySelector("#projectGrid"), filters=[...document.querySelectorAll(".filter")];
 const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function render(filter="All"){
  const items=data.projects.filter(p=>filter==="All"||p.category===filter);
  grid.innerHTML=items.map(p=>`<article class="project-card"><div class="project-art art-${p.number}"><span>${p.number} / SELECTED PROJECT</span><b>${p.title.split(" ").map(escapeHTML).join("<br>")}</b><i>↗</i><div class="art-orbit"></div></div><div class="project-content"><div class="project-meta"><span>${escapeHTML(p.category)}</span><span>${escapeHTML(p.status)}</span></div><h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.description)}</p><div class="stack">${p.stack.map(x=>`<span>${escapeHTML(x)}</span>`).join("")}</div><a class="project-link" href="${escapeHTML(p.link)}" target="_blank" rel="noopener">Explore project <span>↗</span></a></div></article>`).join("");
 }
 filters.forEach(btn=>btn.addEventListener("click",()=>{filters.forEach(b=>b.classList.toggle("active",b===btn));render(btn.dataset.filter)})); render();
 const root=document.documentElement, toggle=document.querySelector("#themeToggle"); const saved=localStorage.getItem("portfolio-theme");if(saved)root.dataset.theme=saved;
 toggle.addEventListener("click",()=>{root.dataset.theme=root.dataset.theme==="light"?"dark":"light";localStorage.setItem("portfolio-theme",root.dataset.theme)});
 document.querySelector("#menuToggle").addEventListener("click",()=>document.querySelector("#nav").classList.toggle("open"));
 document.querySelectorAll("#nav a").forEach(a=>a.addEventListener("click",()=>document.querySelector("#nav").classList.remove("open")));
 document.querySelector("#contactForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget),subject=encodeURIComponent("Portfolio enquiry from "+f.get("name")),body=encodeURIComponent(`Name: ${f.get("name")}\nEmail: ${f.get("email")}\n\n${f.get("message")}`);location.href=`mailto:mdismail2006.s@gmail.com?subject=${subject}&body=${body}`;document.querySelector("#formStatus").textContent="Your email app should open with the message prepared."});
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("visible");observer.unobserve(e.target)}}),{threshold:.12});
 document.querySelectorAll(".section-heading,.about-lead,.about-detail,.project-card,.timeline article,.contact-panel").forEach(el=>observer.observe(el));
})();