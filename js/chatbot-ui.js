/* SAJNAARA JEWELLERY: lightweight chat interface. No chat history is stored. */
(function(global){
  "use strict";
  const S=global.Sajnaara||{},doc=global.document;
  if(!S.chatbotEngine||!S.chatbotKnowledge||!S.utils)return;
  const K=S.chatbotKnowledge,U=S.utils,lang=()=>/[\u0900-\u097F]/.test((input&&input.value)||"")?"hi":"en";
  function mount(){
    if(doc.getElementById("sajnaara-chat-launcher"))return;
    const launcher=doc.createElement("button");
    launcher.id="sajnaara-chat-launcher";launcher.className="sj-chat-launcher";launcher.type="button";
    launcher.setAttribute("aria-label","Open SAJNAARA shopping assistant");launcher.innerHTML='<span aria-hidden="true">✦</span><span>Ask us</span>';
    const panel=doc.createElement("section");panel.className="sj-chat-panel";panel.id="sajnaara-chat-panel";panel.hidden=true;
    panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","false");panel.setAttribute("aria-labelledby","sj-chat-title");
    panel.innerHTML='<header class="sj-chat-head"><div><strong id="sj-chat-title">SAJNAARA Assistant</strong><small>Shopping help</small></div><button type="button" class="sj-chat-close" aria-label="Close assistant">×</button></header><div class="sj-chat-messages" id="sj-chat-messages" aria-live="polite"></div><div class="sj-chat-chips" id="sj-chat-chips"><button type="button" data-prompt="Show earrings">Earrings</button><button type="button" data-prompt="Show bangles">Bangles</button><button type="button" data-prompt="Show affordable jewellery">Affordable</button><button type="button" data-prompt="What is your return policy?">Returns</button></div><form class="sj-chat-form" id="sj-chat-form"><label class="sj-sr-only" for="sj-chat-input">Your message</label><input id="sj-chat-input" autocomplete="off" maxlength="300" placeholder="Ask about jewellery..." required><button type="submit" aria-label="Send message">Send</button></form><p class="sj-chat-foot">Automated assistant · Please don't share personal details</p>';
    doc.body.append(launcher,panel);
    const messages=panel.querySelector("#sj-chat-messages"),input=panel.querySelector("#sj-chat-input"),form=panel.querySelector("#sj-chat-form");
    const engine=S.chatbotEngine.create();let state={};
    function addMessage(content,who,parts){
      const bubble=doc.createElement("div");bubble.className="sj-chat-message sj-chat-"+who;
      const p=doc.createElement("p");p.textContent=content;bubble.appendChild(p);
      (parts||[]).forEach(product=>{
        const card=doc.createElement("article");card.className="sj-chat-product";
        if(Array.isArray(product.images)&&product.images[0]){
          const image=doc.createElement("img");image.className="sj-chat-product-image";image.src=product.images[0];image.alt=product.name;image.loading="lazy";card.appendChild(image);
        }
        const a=doc.createElement("a");a.href=U.productUrl(product.id);a.textContent=product.name;a.className="sj-chat-product-name";
        const price=doc.createElement("strong");price.textContent=U.formatPrice(product.price);
        const category=doc.createElement("small");category.textContent=U.categoryName(product.category);
        card.append(a,category,price);
        if(product.description){const d=doc.createElement("p");d.textContent=product.description;card.appendChild(d);}
        const link=doc.createElement("a");link.href=U.productUrl(product.id);link.textContent="View details";link.className="sj-chat-view";card.appendChild(link);
        bubble.appendChild(card);
      });
      messages.appendChild(bubble);messages.scrollTop=messages.scrollHeight;
    }
    function send(raw){
      const value=String(raw||"").trim();if(!value)return;
      addMessage(value,"user");input.value="";
      engine.respond(value,state).then(result=>{state=result.state||state;addMessage(result.text||"", "bot",result.parts||[]);});
    }
    function open(){panel.hidden=false;launcher.hidden=true;if(!messages.children.length)addMessage(engine.welcome("en"),"bot");input.focus();}
    function close(){panel.hidden=true;launcher.hidden=false;launcher.focus();}
    launcher.addEventListener("click",open);
    panel.querySelector(".sj-chat-close").addEventListener("click",close);
    form.addEventListener("submit",e=>{e.preventDefault();send(input.value);});
    panel.querySelectorAll("[data-prompt]").forEach(btn=>btn.addEventListener("click",()=>send(btn.getAttribute("data-prompt"))));
    doc.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden)close();});
    // A WhatsApp handoff is explicit and opens only after the customer taps it.
    const handoff=doc.createElement("button");handoff.type="button";handoff.className="sj-chat-whatsapp";handoff.textContent="Ask our team on WhatsApp";
    handoff.addEventListener("click",()=>{if(S.whatsapp)S.whatsapp.openChat(K.texts.en.whatsapp);});
    panel.insertBefore(handoff,panel.querySelector(".sj-chat-foot"));
    addMessage(engine.welcome("en"),"bot");
  }
  mount();
})(window);