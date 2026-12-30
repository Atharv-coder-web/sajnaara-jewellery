(function(global){
"use strict";
const S=global.Sajnaara||{};
function init(){
 const U=S.utils,grid=document.getElementById("clearanceGrid");
 if(!U||!grid)return;
 function render(){
  const now=Date.now();
  const offers=(S.products||[]).filter(p=>p.clearanceEnabled&&p.clearancePrice>0&&p.clearancePrice<p.price&&p.clearanceStartsAt&&Date.parse(p.clearanceStartsAt)<=now&&p.clearanceEndsAt&&Date.parse(p.clearanceEndsAt)>now&&U.isProductVisible(p));
  if(!offers.length){grid.innerHTML='<div class="clearance-empty"><h2>No active offers right now</h2><p>New limited-time specials will appear here when available.</p><a class="btn btn-outline" href="shop.html">Explore the collection</a></div>';return;}
  grid.innerHTML=offers.map(p=>{
   const discount=Math.round((1-p.clearancePrice/p.price)*100);
   const image=p.images&&p.images[0]?p.images[0]:U.placeholderImage(p.category,p.tone);
   const msg="Hello KANGNAARA, I am interested in the Clearance Corner offer: "+p.name+" ("+p.sku+") at ₹"+p.clearancePrice+". Please confirm availability.";
   return '<article class="clearance-card"><div class="clearance-media">'+U.imgHtml(image,p.name,image,{lazy:true})+'<span class="clearance-tag">CLEARANCE · '+discount+'% OFF</span></div><div class="clearance-card-body"><p class="clearance-category">'+U.esc(U.categoryName(p.category)||p.category)+'</p><h2>'+U.esc(p.name)+'</h2><div class="clearance-prices"><strong>₹'+p.clearancePrice.toLocaleString("en-IN")+'</strong><del>₹'+p.price.toLocaleString("en-IN")+'</del></div><p class="clearance-countdown" data-expiry="'+U.esc(p.clearanceEndsAt)+'"></p><a class="btn btn-primary" href="#" data-wa-link data-wa-message="'+U.esc(msg)+'">Enquire on WhatsApp</a></div></article>';
  }).join("");
  updateCountdowns();
 }
 function updateCountdowns(){
  grid.querySelectorAll("[data-expiry]").forEach(el=>{
   const ms=Date.parse(el.dataset.expiry)-Date.now();
   if(ms<=0){el.textContent="Offer ended";return;}
   const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000);
   el.textContent="Offer ends in "+(d?d+"d ":"")+h+"h "+m+"m";
  });
 }
 render();
 global.setInterval(updateCountdowns,60000);
}
Promise.resolve(S.productsReady).then(init);
})(window);