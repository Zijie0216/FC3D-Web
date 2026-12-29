/* Compact directory with independent grouped views. All legacy hashes remain valid. */
(()=>{
  const main=document.querySelector("main[data-current-view]");
  const nav=document.getElementById("view-nav"),title=document.getElementById("view-title"),back=document.getElementById("back-to-directory");
  const cards=Array.from(document.querySelectorAll(".directory-card[data-open]"));
  const primary=Array.from(document.querySelectorAll("#function-directory .directory-card[data-open]"));
  const panels=Array.from(document.querySelectorAll("main [data-view]"));
  const labels=new Map(cards.map(card=>[card.dataset.open,card.dataset.title]));
  const parents=new Map(cards.filter(card=>card.dataset.parentGroup).map(card=>[card.dataset.open,card.dataset.parentGroup]));
  const pageSize=9,prev=document.getElementById("directory-prev"),next=document.getElementById("directory-next"),pageLabel=document.getElementById("directory-page-label");
  const totalPages=Math.max(1,Math.ceil(primary.length/pageSize));let page=0;
  function setPage(n){page=Math.max(0,Math.min(totalPages-1,n));primary.forEach((c,i)=>{c.hidden=Math.floor(i/pageSize)!==page});prev.disabled=page===0;next.disabled=page===totalPages-1;pageLabel.textContent="第 "+(page+1)+" / "+totalPages+" 页"}
  prev.addEventListener("click",()=>setPage(page-1));next.addEventListener("click",()=>setPage(page+1));setPage(0);
  const normalize=id=>id==="home"||labels.has(id)?id:"home";
  function renderView(id,shouldScroll=true){
    id=normalize(id);
    const parent=parents.get(id);
    if(id!=="home"){const i=primary.findIndex(c=>c.dataset.open===(parent||id));if(i>=0)setPage(Math.floor(i/pageSize));}
    main.dataset.currentView=id;
    panels.forEach(panel=>{panel.hidden=!panel.dataset.view.split(/\s+/).includes(id)});
    nav.hidden=id==="home";title.textContent=labels.get(id)||"";
    back.textContent=parent?"‹ 返回分组":"‹ 返回目录";
    back.setAttribute("aria-label",parent?"返回"+labels.get(parent):"返回功能目录");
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
  back.addEventListener("click",()=>go(parents.get(main.dataset.currentView)||"home",true));
  window.addEventListener("hashchange",()=>renderView(location.hash.slice(1)));
  renderView(location.hash.slice(1),false);
})();
