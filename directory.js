/* Single-module navigation; expected views are restricted to the static menu. */
(()=>{
  const home=document.getElementById("function-directory");
  const main=document.querySelector("main[data-current-view]");
  const nav=document.getElementById("view-nav"),title=document.getElementById("view-title");
  const cards=Array.from(document.querySelectorAll(".directory-card[data-open]"));
  const panels=Array.from(document.querySelectorAll("main [data-view]"));
  const labels=new Map(cards.map(card=>[card.dataset.open,card.dataset.title]));
  const normalize=id=>id==="home"||labels.has(id)?id:"home";
  function renderView(id,shouldScroll=true){
    id=normalize(id);main.dataset.currentView=id;
    panels.forEach(panel=>{panel.hidden=!panel.dataset.view.split(/\s+/).includes(id)});
    nav.hidden=id==="home";title.textContent=labels.get(id)||"";
    document.title=id==="home"?"福彩3D走势分析":labels.get(id)+" · 福彩3D走势分析";
    if(shouldScroll){window.scrollTo({top:0,left:0,behavior:"auto"});}
  }
  function go(id,replace=false){
    id=normalize(id);const hash="#"+id;
    if(replace){history.replaceState(null,"",hash);renderView(id);}
    else if(location.hash!==hash){location.hash=hash;}
    else renderView(id);
  }
  cards.forEach(card=>card.addEventListener("click",()=>go(card.dataset.open)));
  document.getElementById("back-to-directory").addEventListener("click",()=>go("home",true));
  window.addEventListener("hashchange",()=>renderView(location.hash.slice(1)));
  renderView(location.hash.slice(1),false);
})();
