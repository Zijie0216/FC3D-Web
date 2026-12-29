/* Shared formatting for complete, ordered digit-game numbers only. */
const directFormat=(()=>{
 function lines(codes){const rows=[];for(let i=0;i<codes.length;i+=5)rows.push(codes.slice(i,i+5).join(" "));return rows.join("\n")}
 function panel(codes){if(!codes.length)return "";return '<div class="direct-copy-panel"><button class="ghost" type="button" data-direct-copy="'+codes.join(" ")+'">复制'+codes.length+'组直选</button><span class="hint" role="status"></span><textarea class="direct-copy-text" hidden readonly aria-label="全部直选号码">'+lines(codes)+'</textarea></div>'}
 async function handle(e){const b=e.target.closest?.("button[data-direct-copy]");if(!b)return;const box=b.parentElement,field=box.querySelector("textarea"),msg=box.querySelector("[role=status]");if(!field||!msg)return;try{await navigator.clipboard.writeText(field.value);msg.textContent="已复制全部号码。"}catch{field.hidden=false;field.focus();field.select();msg.textContent="请长按复制。"}}
 if(typeof document!=="undefined")document.addEventListener("click",handle);
 return {lines,panel,handle};
})();
if(typeof module!=="undefined")module.exports=directFormat;
