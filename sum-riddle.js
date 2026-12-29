/* Exact arithmetic enumeration and transparent word clues; no prediction engine. */
function calculateSumNumbers(sum,span=null){
 if(!Number.isInteger(sum)||sum<0||sum>27||span!==null&&(!Number.isInteger(span)||span<0||span>9))return [];
 const out=[];
 for(let i=0;i<1000;i++){const n=String(i).padStart(3,"0"),ds=n.split("").map(Number);if(ds.reduce((a,b)=>a+b,0)===sum&&(span===null||Math.max(...ds)-Math.min(...ds)===span))out.push(n)}
 return out;
}
const riddleCnDigits={"零":0,"〇":0,"一":1,"壹":1,"幺":1,"二":2,"两":2,"贰":2,"三":3,"叁":3,"四":4,"肆":4,"五":5,"伍":5,"六":6,"陆":6,"七":7,"柒":7,"八":8,"捌":8,"九":9,"玖":9};
const riddleHomophones={"洞":"0（数字口令的‘洞’，也可能只表示洞穴）","拐":"7（数字口令，也可能指拐弯）","勾":"9（数字口令，也可能指弯钩）","溜":"6（近音联想）","酒":"9（近音联想）","久":"9（近音联想）","发":"8（民间谐音联想）"};
const riddleStrokes={"松":8,"青":8,"仙":5,"洞":9,"山":3,"水":4,"火":4,"木":4,"日":4,"月":4,"田":5,"门":3,"口":3,"王":4,"人":2,"大":3,"小":3,"天":4,"地":6,"手":4,"中":4,"上":3,"下":3,"雨":8,"风":4,"石":5,"心":4};
const cnNum="[零〇一壹幺二两贰三叁四肆五伍六陆七柒八捌九玖]";
function decodeRiddleNumeral(s){
 if(/^\d+$/.test(s))return Number(s);
 if(s==="双十")return 20;
 if(s==="十")return 10;
 if(s.includes("十")){const [a,b]=s.split("十");const n=(a?riddleCnDigits[a]:1)*10+(b?riddleCnDigits[b]:0);return Number.isInteger(n)?n:null}
 return Object.hasOwn(riddleCnDigits,s)?riddleCnDigits[s]:null;
}
function analyzeRiddleLine(line){
 const normalized=line.normalize("NFKC");
 const tokenRx=new RegExp("双十|"+cnNum+"?十"+cnNum+"?|[0-9]+|"+cnNum,"g");
 const explicit=[];
 for(const m of normalized.matchAll(tokenRx)){const n=decodeRiddleNumeral(m[0]);if(Number.isSafeInteger(n))explicit.push({raw:m[0],n});}
 const indirect=[...new Set([...normalized])].filter(c=>Object.hasOwn(riddleHomophones,c)).map(c=>c+" → "+riddleHomophones[c]);
 const strokes=[...new Set([...normalized])].filter(c=>Object.hasOwn(riddleStrokes,c)).map(c=>c+" "+riddleStrokes[c]+"画");
 return {line:normalized,explicit,indirect,strokes,negated:/无|不|除|排|杀|忌|避/.test(normalized),parity:[...new Set(normalized.match(/奇数|偶数|单双|单数|双数|奇偶|大小/g)||[])]};
}
function analyzeRiddle(text,kind){
 const lines=text.split(/[，。；！？、,;!?\n]+/).map(s=>s.trim()).filter(Boolean).slice(0,20).map(analyzeRiddleLine);
 const explicit=[...new Set(lines.flatMap(l=>l.explicit.filter(x=>x.n>=0&&x.n<=9).map(x=>x.n)))];
 const sumHints=kind==="sum"?[...new Set(lines.filter(l=>!l.negated).flatMap(l=>l.explicit.filter(x=>x.n>=0&&x.n<=27).map(x=>x.n)))]:[];
 return {lines,explicit,sumHints};
}
let sumNumbers=[];
function renderSumNumbers(){
 const input=document.getElementById("sum-value"),sel=document.getElementById("sum-span"),meta=document.getElementById("sum-result-meta"),grid=document.getElementById("sum-number-grid"),copy=document.getElementById("sum-copy");
 if(!input||!sel||!meta||!grid)return;
 grid.replaceChildren();sumNumbers=[];copy.disabled=true;document.getElementById("sum-copy-status").textContent="";
 const value=input.value.trim();
 if(!/^\d{1,2}$/.test(value)||Number(value)>27){meta.textContent="请输入0–27之间的整数和值。";return}
 const s=Number(value),span=sel.value===""?null:Number(sel.value);
 sumNumbers=calculateSumNumbers(s,span);copy.disabled=!sumNumbers.length;
 meta.textContent="和值 "+s+(span===null?" · 不限跨度":" · 跨度 "+span)+" · 共 "+sumNumbers.length+" 组直选号码";
 for(const n of sumNumbers){const el=document.createElement("span");el.className="calc-number";el.textContent=n;grid.append(el)}
 if(!sumNumbers.length)grid.textContent="没有同时满足这两个条件的号码。";
}
function renderRiddle(){
 const root=document.getElementById("riddle-result");if(!root)return;
 root.replaceChildren();
 const entries=[["字谜解读",document.getElementById("riddle-text").value.trim(),"riddle"],["和值谜解读",document.getElementById("sum-riddle-text").value.trim(),"sum"]];
 function add(parent,tag,text,cls){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;parent.append(e);return e}
 let count=0;
 for(const [label,text,kind] of entries){
  if(!text)continue;count++;
  const result=analyzeRiddle(text,kind),block=add(root,"div","","riddle-block");
  add(block,"h3",label);
  add(block,"p",result.explicit.length?"直接出现的单个数字："+result.explicit.join("、"):"未发现直接写出的0–9数字。","hint");
  for(const x of result.lines){const row=add(block,"div","","riddle-clue");add(row,"b",x.line);
   add(row,"p","明数："+(x.explicit.length?x.explicit.map(y=>y.raw+" → "+y.n).join("；"):"无"),"hint");
   if(x.indirect.length)add(row,"p","谐音/数字口令联想："+x.indirect.join("；"),"hint");
   if(x.strokes.length)add(row,"p","简体字笔画观察："+x.strokes.join("、")+"（不等于开奖号）","hint");
   if(x.parity.length)add(row,"p","其他词义线索："+x.parity.join("、"),"hint");
   if(x.negated)add(row,"p","含否定或排除字样，不能直接把这些数字视作候选。","hint");
   if(!x.explicit.length&&!x.indirect.length&&!x.strokes.length&&!x.parity.length)add(row,"p","未识别到固定规则线索，需结合原文人工判断。","hint");
  }
  if(kind==="sum"){
   add(block,"p",result.sumHints.length?"原文中0–27的数字表达："+result.sumHints.join("、")+"（不代表真实和值，可用于数学条件演示）":"未识别到明确0–27数值，不能据此确定和值。","hint");
   for(const s of result.sumHints){const b=add(block,"button","计算和值 "+s+" 的所有号码","ghost");b.type="button";b.addEventListener("click",()=>{document.getElementById("sum-value").value=String(s);document.getElementById("sum-span").value="";renderSumNumbers();location.hash="#structure"})}
  }
 }
 if(!count)add(root,"p","请输入字谜或和值谜。","hint");
 else add(root,"p","以上为历史文化、文字和数字联想，不具备已证实的开奖预测能力。","hint");
}
if(typeof document!=="undefined"){
 document.getElementById("sum-run")?.addEventListener("click",renderSumNumbers);
 document.getElementById("sum-value")?.addEventListener("input",renderSumNumbers);
 document.getElementById("sum-span")?.addEventListener("change",renderSumNumbers);
 document.getElementById("sum-copy")?.addEventListener("click",async()=>{const msg=document.getElementById("sum-copy-status"),value=directFormat.lines(sumNumbers);if(!value)return;try{await navigator.clipboard.writeText(value);msg.textContent="已复制 "+sumNumbers.length+" 组号码。"}catch{const field=document.createElement("textarea");field.value=value;field.readOnly=true;msg.replaceChildren(field);field.select();msg.append("请长按复制。")}});
 document.getElementById("riddle-run")?.addEventListener("click",renderRiddle);
 document.getElementById("riddle-clear")?.addEventListener("click",()=>{document.getElementById("riddle-text").value="";document.getElementById("sum-riddle-text").value="";renderRiddle()});
}
if(typeof module!=="undefined")module.exports={calculateSumNumbers,analyzeRiddle,decodeRiddleNumeral};
