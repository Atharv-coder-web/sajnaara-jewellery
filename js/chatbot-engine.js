/* SAJNAARA JEWELLERY: dependency-free catalogue shopping assistant. */
(function(global){
  "use strict";
  const S=global.Sajnaara=global.Sajnaara||{};
  const K=S.chatbotKnowledge;
  if(!K) return;
  const norm=v=>String(v==null?"":v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[०-९]/g,d=>"0123456789"["०१२३४५६७८९".indexOf(d)]).replace(/₹|rs\.?|rupees?|inr|रुपये|रुपए|रूपये|रु/gi," ").replace(/[^\p{L}\p{N}]+/gu," ").replace(/\s+/g," ").trim();
  const has=(text,words)=>words.some(w=>text.includes(norm(w)));
  const price=v=>Number(v)||0;
  const format=n=>S.utils?S.utils.formatPrice(n):"₹"+n;
  const text=(lang,key,vars)=>{let s=(K.texts[lang]&&K.texts[lang][key])||K.texts.en[key]||"";Object.keys(vars||{}).forEach(k=>s=s.replace(new RegExp("\\{"+k+"\\}","g"),vars[k]));return s;};
  function language(raw){return /[\u0900-\u097F]/.test(raw)?"hi":"en";}
  function category(q){return Object.keys(K.categories).find(id=>has(q,K.categories[id]))||"";}
  function topic(q){return Object.keys(K.topics).find(id=>has(q,K.topics[id]))||"";}
  function cue(q){return Object.keys(K.detail).find(id=>has(q,K.detail[id]))||"";}
  function priceFilter(raw){
    const q=norm(raw);
    let m=q.match(/(?:between|from)\s*(\d{2,6})\s*(?:and|to|-)\s*(\d{2,6})/);
    if(!m)m=q.match(/(\d{2,6})\s*(?:-|to)\s*(\d{2,6})/);
    if(m)return {min:Math.min(+m[1],+m[2]),max:Math.max(+m[1],+m[2])};
    m=q.match(/(?:under|below|upto|up to|within|less than|max(?:imum)?|ke andar|andar|tak|se kam|के अंदर|अंदर|तक|से कम|के नीचे|नीचे)\s*(\d{2,6})/);
    if(!m)m=q.match(/(\d{2,6})\s*(?:ke andar|andar|tak|se kam|or less|and below|के अंदर|अंदर|तक|से कम|के नीचे|नीचे)/);
    if(m)return {max:+m[1]};
    m=q.match(/(?:above|over|more than|at least|minimum|from|se upar|se zyada|से ऊपर|से ज्यादा|से अधिक|ऊपर)\s*(\d{2,6})/);
    if(!m)m=q.match(/(\d{2,6})\s*(?:se upar|se zyada|or more|से ऊपर|से ज्यादा|से अधिक)/);
    if(m)return {min:+m[1]};
    m=q.match(/(?:around|about|approx(?:imately)?|lagbhag|karib|लगभग|करीब|आसपास)\s*(\d{2,6})/);
    if(!m)m=q.match(/(\d{2,6})\s*(?:के आसपास|के करीब|लगभग)/);
    if(m)return {min:Math.round(+m[1]*.85),max:Math.round(+m[1]*1.15)};
    return null;
  }
  function occasion(q){return Object.keys(K.occasions).find(id=>has(q,K.occasions[id]))||"";}
  function style(q){return Object.keys(K.styles).find(id=>has(q,K.styles[id]))||"";}
  function sortMode(q){return Object.keys(K.sort).find(id=>has(q,K.sort[id]))||"";}
  function productText(p){return norm([p.name,p.category,p.description,p.details,p.material,p.colour,p.size].concat(p.tags||[]).join(" "));}
  function search(raw,products,previous){
    const q=norm(raw), cat=category(q)||((previous&&previous.category)||"");
    const budget=priceFilter(raw)||((previous&&previous.budget)||null);
    const occ=occasion(q)||((previous&&previous.occasion)||"");
    const sty=style(q)||((previous&&previous.style)||"");
    const mode=sortMode(q)||((previous&&previous.sort)||"");
    let list=(products||[]).filter(p=>p&&p.name&&price(p.price)>0);
    if(cat)list=list.filter(p=>p.category===cat);
    if(budget)list=list.filter(p=>(budget.min==null||price(p.price)>=budget.min)&&(budget.max==null||price(p.price)<=budget.max));
    if(occ)list=list.filter(p=>has(productText(p),K.occasions[occ]));
    if(sty){const expand={traditional:["temple","kundan","antique","jhumka","chandbali","polki"],modern:["minimal","dainty","delicate","slim","stackable","contemporary","rose gold"],statement:["bold","cocktail","cuff","kada","large"]};list=list.filter(p=>has(productText(p),K.styles[sty].concat(expand[sty]||[])));}
    if(mode==="sale")list=list.filter(p=>price(p.originalPrice)>price(p.price));
    if(mode==="best")list=list.filter(p=>/bestseller/i.test(p.badge||""));
    if(mode==="newest")list=list.slice().sort((a,b)=>String(b.dateAdded||"").localeCompare(String(a.dateAdded||"")));
    else if(mode==="cheap")list=list.slice().sort((a,b)=>price(a.price)-price(b.price));
    else if(mode==="premium")list=list.slice().sort((a,b)=>price(b.price)-price(a.price));
    else if(mode!=="best"&&mode!=="sale")list=list.slice().sort((a,b)=>price(a.price)-price(b.price));
    return {items:list,filter:{category:cat,budget:budget,occasion:occ,style:sty,sort:mode}};
  }
  function policyAnswer(id,lang){
    const p={
      shipping:"Every order is confirmed with you on WhatsApp before dispatch. The team confirms PIN-code serviceability, shipping charge, dispatch date and estimated delivery window for your address. There is no standard delivery time to assume.",
      returns:"If an order arrives damaged or differs from what was confirmed, contact the team on WhatsApp with order details and clear photos. Return or exchange eligibility, including change-of-mind requests, must be confirmed before ordering.",
      payment:"This website does not collect online payments. The order total and accepted payment method are confirmed on WhatsApp before the order is finalised.",
      care:"Put jewellery on after perfume, hairspray and make-up. Keep it away from water, sweat and chemicals. Wipe gently with a soft, dry cloth and store each piece separately in a dry pouch or box.",
      privacy:"The website has no customer accounts or order database. Cart and saved items are kept in your browser. If you choose Remember my details, those details are stored in that browser on your device. Information you send on WhatsApp is sent through WhatsApp.",
      contact:"Use the Contact page or the WhatsApp links on this website to reach Sajnaara Jewellery."
    };
    return p[id]||"";
  }
  function createEngine(){
    async function respond(raw,prev){
      const original=String(raw||"").trim(), q=norm(original), lang=language(original);
      if(!original)return Promise.resolve({text:text(lang,"empty"),parts:[],state:prev||{}});
      if(has(q,K.intents.greet))return Promise.resolve({text:text(lang,"greet"),parts:[],state:{}});
      if(has(q,K.intents.thanks))return Promise.resolve({text:text(lang,"thanks"),parts:[],state:prev||{}});
      if(has(q,K.intents.bye))return Promise.resolve({text:text(lang,"bye"),parts:[],state:{}});
      if(has(q,K.intents.identity))return Promise.resolve({text:text(lang,"identity"),parts:[],state:prev||{}});
      if(has(q,K.intents.help))return Promise.resolve({text:text(lang,"help"),parts:[],state:prev||{}});
      const policy=topic(q);
      if(policy==="order")return Promise.resolve({text:S.config.catalogueMode?text(lang,"preview")+"\nPlease use the Contact page or WhatsApp link for questions.":"Please add items to your cart and follow the checkout instructions on the website.",parts:[],state:prev||{}});
      if(policy==="brand")return Promise.resolve({text:S.config.brand.description,parts:[],state:prev||{}});
      if(policy){
        const key=policy==="returns"?"returns":policy==="delivery"?"shipping":policy==="payment"?"payment":policy==="care"?"care":policy==="privacy"?"privacy":policy==="contact"?"contact":policy==="claims"?"claims":"";
        if(key==="claims")return Promise.resolve({text:text(lang,"unconfirmed"),parts:[],state:prev||{}});
        if(key)return Promise.resolve({text:text(lang,"policy",{} )+"\n"+policyAnswer(key,lang),parts:[],state:prev||{}});
      }
      if(S.productsReady){
        const loaded=await Promise.race([S.productsReady.then(()=>true),new Promise(resolve=>global.setTimeout(()=>resolve(false),8000))]);
        if(!loaded)return {text:"The catalogue is taking longer than expected to load. Please try your search again shortly.",parts:[],state:prev||{}};
      }
      const products=S.products||[];
      const named=products.find(p=>p&&p.name&&q.includes(norm(p.name)));
      if(named&&cue(q)){
        const c=cue(q), value=c==="material"?named.material:c==="colour"?named.colour:c==="size"?named.size:c==="price"?format(named.price):c==="stock"?(S.config.catalogueMode?"Not confirmed while the site is in catalogue-preview mode.":named.inStock?"Listed as in stock":"Listed as sold out"):named.details||named.description;
        return Promise.resolve({text:value||text(lang,"detailMissing"),parts:[],state:prev||{}});
      }
      if(prev&&prev.lastItems&&has(q,K.follow.cheaper.concat(K.follow.costlier))){
        const old=(prev.lastItems||[]).map(id=>products.find(p=>p.id===id)).filter(Boolean);
        if(old.length){
          const boundary=old[old.length-1].price;
          const cheaper=has(q,K.follow.cheaper), filtered=products.filter(p=>(!prev.category||p.category===prev.category)&&(!prev.budget||(prev.budget.min==null||p.price>=prev.budget.min)&&(prev.budget.max==null||p.price<=prev.budget.max))&&(cheaper?p.price<boundary:p.price>boundary)).sort((a,b)=>cheaper?a.price-b.price:b.price-a.price).slice(0,4);
          if(filtered.length)return Promise.resolve({text:text(lang,"more"),parts:filtered,state:Object.assign({},prev,{lastItems:filtered.map(p=>p.id),offset:filtered.length})});
        }
      }
      const ordinal=(q.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th)\b/)||[])[1];
      const selectedIndex=ordinal?({first:0,"1st":0,second:1,"2nd":1,third:2,"3rd":2,fourth:3,"4th":3}[ordinal]):-1;
      if(prev&&prev.lastItems&&selectedIndex>=0&&prev.lastItems[selectedIndex]){
        const p=products.find(x=>x.id===prev.lastItems[selectedIndex]);
        if(p){
          const c=cue(q);
          const val=c==="material"?p.material:c==="colour"?p.colour:c==="size"?p.size:c==="price"?format(p.price):c==="stock"?(S.config.catalogueMode?"Not confirmed while the site is in catalogue-preview mode.":p.inStock?"Listed as in stock":"Listed as sold out"):p.details||p.description;
          return Promise.resolve({text:val||text(lang,"detailMissing"),parts:[],state:prev});
        }
      }
      if(prev&&prev.lastItems&&has(q,K.follow.more)){
        const remaining=products.filter(p=>prev.lastItems.includes(p.id));
        const start=Number(prev.offset)||4, next=remaining.slice(start,start+4);
        return Promise.resolve({text:next.length?text(lang,"more"):text(lang,"noMore"),parts:next,state:Object.assign({},prev,{offset:start+next.length})});
      }
      const c=category(q), b=priceFilter(original), o=occasion(q), st=style(q), sm=sortMode(q);
      const isProductSearch=!!(c||b||o||st||sm||/\b(show|find|looking|want|need|suggest|recommend|dikhao|chahiye)\b/.test(q));
      if(isProductSearch){
        const result=search(original,products,prev);
        const items=result.items.slice(0,4);
        const state={category:result.filter.category,budget:result.filter.budget,occasion:result.filter.occasion,style:result.filter.style,sort:result.filter.sort,lastItems:result.items.map(p=>p.id),offset:items.length};
        const intro=items.length?text(lang,"results",{n:items.length,piece:items.length===1?"piece":"pieces"}):text(lang,"noResults");
        return Promise.resolve({text:intro+(S.config.catalogueMode?"\n"+text(lang,"preview"):""),parts:items,state:state});
      }
      const selected=(prev&&prev.lastItems||[]).map(id=>products.find(p=>p.id===id)).filter(Boolean);
      if(selected.length&&cue(q)){
        const p=selected[0], c2=cue(q);
        const value=c2==="material"?p.material:c2==="colour"?p.colour:c2==="size"?p.size:c2==="price"?format(p.price):c2==="stock"?(S.config.catalogueMode?"Not confirmed in catalogue-preview mode.":p.inStock?"Listed as in stock":"Listed as sold out"):p.details||p.description;
        return Promise.resolve({text:value||text(lang,"detailMissing"),parts:[],state:prev});
      }
      return Promise.resolve({text:text(lang,"fallback"),parts:[],state:prev||{}});
    }
    return Object.freeze({respond:respond,welcome:lang=>text(lang||"en","welcome"),reset:()=>({})});
  }
  S.chatbotEngine=Object.freeze({create:createEngine});
})(window);